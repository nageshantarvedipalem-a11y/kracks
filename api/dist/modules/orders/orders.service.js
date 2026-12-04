"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdersService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const state_machine_1 = require("../../domain/state-machine");
const settings_1 = require("../../commerce/settings");
const notify_1 = require("../../integrations/notify");
const prisma_service_1 = require("../../prisma/prisma.service");
const payments_service_1 = require("../payments/payments.service");
const orderInclude = {
    sellerOrders: {
        include: {
            items: { include: { review: true } },
            shipments: true,
            seller: true,
        },
    },
    payments: true,
    history: { orderBy: { createdAt: "asc" } },
};
let OrdersService = class OrdersService {
    prisma;
    payments;
    notify;
    constructor(prisma, payments, notify) {
        this.prisma = prisma;
        this.payments = payments;
        this.notify = notify;
    }
    listForCustomer(customerId) {
        return this.prisma.order.findMany({
            where: { customerId },
            orderBy: { createdAt: "desc" },
            include: orderInclude,
        });
    }
    async getForCustomer(customerId, orderId) {
        const order = await this.prisma.order.findFirst({ where: { id: orderId, customerId }, include: orderInclude });
        if (!order)
            throw new common_1.NotFoundException("Order was not found.");
        return order;
    }
    listForSeller(sellerId) {
        return this.prisma.sellerOrder.findMany({
            where: { sellerId },
            orderBy: { createdAt: "desc" },
            include: {
                items: true,
                shipments: true,
                earnings: true,
                order: { include: { customer: { include: { user: { select: { name: true } } } }, payments: { select: { status: true, method: true } } } },
            },
        });
    }
    async getForSeller(sellerId, id) {
        const row = await this.prisma.sellerOrder.findFirst({
            where: { id, sellerId },
            include: { items: true, shipments: true, order: { include: { payments: true } }, earnings: true, seller: true },
        });
        if (!row)
            throw new common_1.NotFoundException("Order was not found.");
        return row;
    }
    async transition(user, sellerOrderId, to, extra) {
        const sellerOrder = await this.loadSellerOrder(sellerOrderId);
        if (!extra.admin && sellerOrder.sellerId !== user.sellerId)
            throw new common_1.NotFoundException("Order was not found.");
        if (!extra.admin && user.sellerStatus === "BLOCKED")
            throw new common_1.ForbiddenException("This seller account is blocked.");
        if (to === "SHIPPED" && (!extra.courier || !extra.trackingNumber)) {
            throw new common_1.BadRequestException("Add a courier and tracking number before shipping.");
        }
        const allowed = (0, state_machine_1.canTransition)(sellerOrder.status, to);
        if (!allowed) {
            throw new common_1.BadRequestException(`Cannot move this order from ${sellerOrder.status} to ${to}.`);
        }
        if (to === "CANCELLED" || to === "REJECTED_BY_SELLER" || to === "REFUNDED") {
            await this.settleClose(sellerOrder, user, to, extra.reason || to, extra.restock !== false);
            return this.loadSellerOrder(sellerOrderId);
        }
        const settings = await (0, settings_1.loadSettings)(this.prisma);
        await this.prisma.$transaction(async (tx) => {
            await tx.sellerOrder.update({
                where: { id: sellerOrder.id },
                data: { status: to, deliveredAt: to === "DELIVERED" ? new Date() : undefined },
            });
            if (to === "SHIPPED") {
                await tx.shipment.create({
                    data: { sellerOrderId: sellerOrder.id, courier: extra.courier, trackingNumber: extra.trackingNumber },
                });
            }
            await tx.orderStatusHistory.create({
                data: {
                    orderId: sellerOrder.orderId,
                    sellerOrderId: sellerOrder.id,
                    fromStatus: sellerOrder.status,
                    toStatus: to,
                    actorId: user.id,
                    reason: extra.reason || "",
                },
            });
            if (to === "DELIVERED")
                await this.onDelivered(tx, sellerOrder, settings);
            await this.syncParent(tx, sellerOrder.orderId);
        });
        await this.notify.send(sellerOrder.order.customer.userId, "Order update", `${sellerOrder.order.number} is now ${to.replaceAll("_", " ").toLowerCase()}.`);
        return this.loadSellerOrder(sellerOrderId);
    }
    async cancelForCustomer(user, orderId, sellerOrderId) {
        const order = await this.getForCustomer(user.customerId || "", orderId);
        const targets = order.sellerOrders.filter((row) => !sellerOrderId || row.id === sellerOrderId);
        if (!targets.length)
            throw new common_1.NotFoundException("Order was not found.");
        for (const target of targets) {
            if (!(0, state_machine_1.customerMayCancel)(target.status))
                throw new common_1.BadRequestException("This part of the order can no longer be cancelled.");
            const full = await this.loadSellerOrder(target.id);
            await this.settleClose(full, user, "CANCELLED", "Cancelled by customer", true);
        }
        return this.getForCustomer(user.customerId || "", orderId);
    }
    async requestReturn(user, orderId, sellerOrderId, reason) {
        const order = await this.getForCustomer(user.customerId || "", orderId);
        if (!order.sellerOrders.some((row) => row.id === sellerOrderId))
            throw new common_1.NotFoundException("Order was not found.");
        const settings = await (0, settings_1.loadSettings)(this.prisma);
        const sellerOrder = await this.loadSellerOrder(sellerOrderId);
        if (sellerOrder.status !== "DELIVERED" || !sellerOrder.deliveredAt) {
            throw new common_1.BadRequestException("Returns open only after delivery.");
        }
        const windowEnd = sellerOrder.deliveredAt.getTime() + settings.returnWindowDays * 86400000;
        if (Date.now() > windowEnd)
            throw new common_1.BadRequestException("The return window for this order has closed.");
        return this.transition(user, sellerOrderId, "RETURN_REQUESTED", { reason, admin: true });
    }
    async review(user, orderItemId, rating, body) {
        const item = await this.prisma.orderItem.findUnique({
            where: { id: orderItemId },
            include: { sellerOrder: { include: { order: true } }, review: true },
        });
        if (!item || item.sellerOrder.order.customerId !== user.customerId)
            throw new common_1.NotFoundException("That item was not found.");
        if (item.sellerOrder.status !== "DELIVERED") {
            throw new common_1.BadRequestException("You can review an item after it is delivered.");
        }
        if (item.review)
            throw new common_1.BadRequestException("You already reviewed this item.");
        const variant = await this.prisma.productVariant.findUniqueOrThrow({ where: { id: item.variantId } });
        return this.prisma.review.create({
            data: { orderItemId, customerId: user.customerId, productId: variant.productId, rating, body },
        });
    }
    async onDelivered(tx, sellerOrder, settings) {
        const availableAt = new Date(Date.now() + settings.returnWindowDays * 86400000);
        for (const item of sellerOrder.items) {
            const gross = item.unitPricePaise * item.quantity - item.discountPaise;
            await tx.sellerEarning.create({
                data: {
                    sellerId: sellerOrder.sellerId,
                    sellerOrderId: sellerOrder.id,
                    orderItemId: item.id,
                    amountPaise: Math.max(0, gross - item.commissionAmountPaise),
                    availableAt,
                },
            });
            const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
            if (variant) {
                await tx.product.update({ where: { id: variant.productId }, data: { salesCount: { increment: item.quantity } } });
            }
        }
        const payment = sellerOrder.order.payments[0];
        if (payment?.method === "COD" && payment.status === "PENDING_COD") {
            await tx.payment.update({
                where: { id: payment.id },
                data: { status: "CAPTURED", gatewayPaymentId: `cod_${payment.id}` },
            });
            await tx.ledgerEntry.create({
                data: {
                    account: "cod_cash",
                    direction: "DEBIT",
                    amountPaise: payment.amountPaise,
                    refType: "payment",
                    refId: payment.id,
                    memo: "COD collected on delivery",
                },
            });
        }
        const points = Math.floor(sellerOrder.subtotalPaise / 10000) * settings.pointsPerHundredRupees;
        if (settings.rewardsEnabled > 0 && points > 0) {
            const memo = `delivery:${sellerOrder.id}`;
            const existing = await tx.rewardTransaction.findFirst({ where: { orderId: sellerOrder.orderId, type: "EARN", memo } });
            if (!existing) {
                const account = await tx.rewardAccount.upsert({
                    where: { customerId: sellerOrder.order.customerId },
                    create: { customerId: sellerOrder.order.customerId, balance: points },
                    update: { balance: { increment: points } },
                });
                await tx.rewardTransaction.create({
                    data: { accountId: account.id, type: "EARN", points, orderId: sellerOrder.orderId, memo },
                });
            }
        }
        const referral = settings.rewardsEnabled > 0
            ? await tx.referral.findUnique({ where: { referredId: sellerOrder.order.customerId } })
            : null;
        const welcomePoints = settings.referralWelcomePoints > 0 ? settings.referralWelcomePoints : settings.referralPoints;
        if (referral && !referral.rewarded && (settings.referralPoints > 0 || welcomePoints > 0)) {
            await tx.referral.update({ where: { id: referral.id }, data: { rewarded: true } });
            const grants = [
                [referral.referrerId, settings.referralPoints, `referral-referrer:${referral.id}`],
                [referral.referredId, welcomePoints, `referral-friend:${referral.id}`],
            ];
            for (const [customerId, points, memo] of grants) {
                if (points <= 0)
                    continue;
                const account = await tx.rewardAccount.upsert({
                    where: { customerId },
                    create: { customerId, balance: points },
                    update: { balance: { increment: points } },
                });
                await tx.rewardTransaction.create({
                    data: { accountId: account.id, type: "EARN", points, orderId: sellerOrder.orderId, memo },
                });
            }
        }
    }
    async settleClose(sellerOrder, user, to, reason, restock) {
        if (["CANCELLED", "REJECTED_BY_SELLER", "REFUNDED"].includes(sellerOrder.status))
            return;
        const payment = sellerOrder.order.payments[0];
        const gross = sellerOrder.items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity - item.discountPaise, 0);
        const rewardShare = sellerOrder.order.subtotalPaise
            ? Math.round((sellerOrder.order.rewardPaise * gross) / sellerOrder.order.subtotalPaise)
            : 0;
        const refundAmount = Math.max(0, gross + sellerOrder.deliveryPaise - rewardShare);
        const stockDeducted = payment ? ["CAPTURED", "PENDING_COD", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status) : false;
        const settings = await (0, settings_1.loadSettings)(this.prisma);
        await this.prisma.$transaction(async (tx) => {
            for (const item of sellerOrder.items) {
                if (stockDeducted && restock) {
                    await tx.$executeRaw `
            UPDATE Inventory SET onHand = onHand + ${item.quantity}, updatedAt = NOW()
            WHERE variantId = ${item.variantId}
          `;
                    await tx.stockMovement.create({
                        data: {
                            variantId: item.variantId,
                            type: to === "REFUNDED" ? "RETURN_RESTOCK" : "CANCEL_RESTORE",
                            onHandDelta: item.quantity,
                            reason,
                            actorId: user.id,
                        },
                    });
                }
                else if (stockDeducted && !restock) {
                    await tx.stockMovement.create({
                        data: { variantId: item.variantId, type: "DAMAGE", onHandDelta: 0, reason, actorId: user.id },
                    });
                }
                else {
                    await tx.$executeRaw `
            UPDATE Inventory
            SET reserved = GREATEST(reserved - ${item.quantity}, 0), updatedAt = NOW()
            WHERE variantId = ${item.variantId}
          `;
                    await tx.stockMovement.create({
                        data: {
                            variantId: item.variantId,
                            type: "RELEASE",
                            reservedDelta: -item.quantity,
                            onHandDelta: 0,
                            reason,
                            actorId: user.id,
                        },
                    });
                    await tx.stockReservation.updateMany({
                        where: { orderId: sellerOrder.orderId, variantId: item.variantId, status: "ACTIVE" },
                        data: { status: "RELEASED" },
                    });
                }
            }
            await tx.sellerEarning.updateMany({
                where: { sellerOrderId: sellerOrder.id, status: { in: ["PENDING", "AVAILABLE"] } },
                data: { status: "REVERSED" },
            });
            await tx.sellerOrder.update({ where: { id: sellerOrder.id }, data: { status: to } });
            await tx.orderStatusHistory.create({
                data: {
                    orderId: sellerOrder.orderId,
                    sellerOrderId: sellerOrder.id,
                    fromStatus: sellerOrder.status,
                    toStatus: to,
                    actorId: user.id,
                    reason,
                },
            });
            if (rewardShare > 0) {
                const points = Math.max(1, Math.round(rewardShare / settings.pointValuePaise));
                const account = await tx.rewardAccount.upsert({
                    where: { customerId: sellerOrder.order.customerId },
                    create: { customerId: sellerOrder.order.customerId, balance: points },
                    update: { balance: { increment: points } },
                });
                await tx.rewardTransaction.create({
                    data: { accountId: account.id, type: "REVERSE", points, orderId: sellerOrder.orderId, memo: reason },
                });
            }
            if (sellerOrder.status === "DELIVERED") {
                const earned = await tx.rewardTransaction.findMany({
                    where: { orderId: sellerOrder.orderId, type: "EARN", memo: `delivery:${sellerOrder.id}` },
                });
                for (const earn of earned) {
                    const marker = `clawback:${earn.id}`;
                    const done = await tx.rewardTransaction.findFirst({ where: { memo: marker } });
                    if (done)
                        continue;
                    const account = await tx.rewardAccount.findUnique({ where: { id: earn.accountId } });
                    const take = Math.min(account?.balance ?? 0, Math.max(0, earn.points));
                    if (take > 0 && account) {
                        await tx.rewardAccount.update({ where: { id: account.id }, data: { balance: { decrement: take } } });
                    }
                    await tx.rewardTransaction.create({
                        data: { accountId: earn.accountId, type: "REVERSE", points: -take, orderId: sellerOrder.orderId, memo: marker },
                    });
                }
                const referralEarns = await tx.rewardTransaction.findMany({
                    where: {
                        orderId: sellerOrder.orderId,
                        type: "EARN",
                        OR: [{ memo: "Referral reward" }, { memo: { startsWith: "referral-" } }],
                    },
                });
                for (const earn of referralEarns) {
                    const marker = `clawback:${earn.id}`;
                    const done = await tx.rewardTransaction.findFirst({ where: { memo: marker } });
                    if (done)
                        continue;
                    const account = await tx.rewardAccount.findUnique({ where: { id: earn.accountId } });
                    const take = Math.min(account?.balance ?? 0, Math.max(0, earn.points));
                    if (take > 0 && account) {
                        await tx.rewardAccount.update({ where: { id: account.id }, data: { balance: { decrement: take } } });
                    }
                    await tx.rewardTransaction.create({
                        data: { accountId: earn.accountId, type: "REVERSE", points: -take, orderId: sellerOrder.orderId, memo: marker },
                    });
                }
                if (referralEarns.length) {
                    await tx.referral.updateMany({ where: { referredId: sellerOrder.order.customerId, rewarded: true }, data: { rewarded: false } });
                }
            }
            if (reason.toUpperCase().includes("COD_REFUSED")) {
                const customer = await tx.customer.update({
                    where: { id: sellerOrder.order.customerId },
                    data: { codRefusals: { increment: 1 } },
                });
                if (customer.codRefusals >= 2) {
                    await tx.fraudFlag.create({ data: { customerId: customer.id, reason: "Repeated cash-on-delivery refusals" } });
                }
            }
            await this.syncParent(tx, sellerOrder.orderId);
            const remaining = await tx.sellerOrder.count({
                where: { orderId: sellerOrder.orderId, status: { notIn: ["CANCELLED", "REJECTED_BY_SELLER", "REFUNDED"] } },
            });
            if (remaining === 0) {
                await tx.couponRedemption.deleteMany({ where: { orderId: sellerOrder.orderId } });
                if (payment && payment.status === "CREATED") {
                    await tx.payment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } });
                }
            }
        });
        if (payment && refundAmount > 0 && ["CAPTURED", "PARTIALLY_REFUNDED", "PENDING_COD"].includes(payment.status)) {
            await this.payments.refundPayment({
                paymentId: payment.id,
                amountPaise: refundAmount,
                reason,
                idempotencyKey: `refund:${sellerOrder.id}:${to}`,
            });
        }
        await this.notify.send(sellerOrder.order.customer.userId, "Order updated", `${sellerOrder.order.number}: ${reason}`);
    }
    async syncParent(tx, orderId) {
        const rows = await tx.sellerOrder.findMany({ where: { orderId } });
        const status = (0, state_machine_1.deriveParentStatus)(rows.map((row) => row.status));
        await tx.order.update({ where: { id: orderId }, data: { status: status } });
    }
    async loadSellerOrder(id) {
        try {
            const row = await this.prisma.sellerOrder.findUnique({
                where: { id },
                include: {
                    items: true,
                    seller: true,
                    earnings: true,
                    shipments: true,
                    order: { include: { payments: true, customer: true, sellerOrders: true } },
                },
            });
            if (!row)
                throw new common_1.NotFoundException("Order was not found.");
            return row;
        }
        catch (error) {
            if (error instanceof common_1.NotFoundException)
                throw error;
            if (error instanceof client_1.Prisma.PrismaClientValidationError || (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === "P2025")) {
                throw new common_1.NotFoundException("Order was not found.");
            }
            throw error;
        }
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        payments_service_1.PaymentsService,
        notify_1.NotifyService])
], OrdersService);
//# sourceMappingURL=orders.service.js.map