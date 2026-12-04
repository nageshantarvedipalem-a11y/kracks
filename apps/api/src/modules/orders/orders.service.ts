import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { canTransition, customerMayCancel, deriveParentStatus } from "../../domain/state-machine";
import type { AuthUser } from "../../common/auth-user";
import { loadSettings } from "../../commerce/settings";
import { NotifyService } from "../../integrations/notify";
import { PrismaService } from "../../prisma/prisma.service";
import { PaymentsService } from "../payments/payments.service";

const orderInclude = {
  sellerOrders: {
    include: {
      items: { include: { review: true } },
      shipments: true,
      seller: true,
    },
  },
  payments: true,
  history: { orderBy: { createdAt: "asc" as const } },
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly notify: NotifyService,
  ) {}

  listForCustomer(customerId: string) {
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
      include: orderInclude,
    });
  }

  async getForCustomer(customerId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, customerId }, include: orderInclude });
    if (!order) throw new NotFoundException("Order was not found.");
    return order;
  }

  listForSeller(sellerId: string) {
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

  async getForSeller(sellerId: string, id: string) {
    const row = await this.prisma.sellerOrder.findFirst({
      where: { id, sellerId },
      include: { items: true, shipments: true, order: { include: { payments: true } }, earnings: true, seller: true },
    });
    if (!row) throw new NotFoundException("Order was not found.");
    return row;
  }

  async transition(
    user: AuthUser,
    sellerOrderId: string,
    to: string,
    extra: { reason?: string; courier?: string; trackingNumber?: string; restock?: boolean; admin?: boolean },
  ) {
    const sellerOrder = await this.loadSellerOrder(sellerOrderId);
    if (!extra.admin && sellerOrder.sellerId !== user.sellerId) throw new NotFoundException("Order was not found.");
    if (!extra.admin && user.sellerStatus === "BLOCKED") throw new ForbiddenException("This seller account is blocked.");
    if (to === "SHIPPED" && (!extra.courier || !extra.trackingNumber)) {
      throw new BadRequestException("Add a courier and tracking number before shipping.");
    }
    const allowed = canTransition(sellerOrder.status, to);
    if (!allowed) {
      throw new BadRequestException(`Cannot move this order from ${sellerOrder.status} to ${to}.`);
    }
    if (to === "CANCELLED" || to === "REJECTED_BY_SELLER" || to === "REFUNDED") {
      await this.settleClose(sellerOrder, user, to, extra.reason || to, extra.restock !== false);
      return this.loadSellerOrder(sellerOrderId);
    }

    const settings = await loadSettings(this.prisma);
    await this.prisma.$transaction(async (tx) => {
      await tx.sellerOrder.update({
        where: { id: sellerOrder.id },
        data: { status: to as never, deliveredAt: to === "DELIVERED" ? new Date() : undefined },
      });
      if (to === "SHIPPED") {
        await tx.shipment.create({
          data: { sellerOrderId: sellerOrder.id, courier: extra.courier!, trackingNumber: extra.trackingNumber! },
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
      if (to === "DELIVERED") await this.onDelivered(tx, sellerOrder, settings);
      await this.syncParent(tx, sellerOrder.orderId);
    });
    await this.notify.send(sellerOrder.order.customer.userId, "Order update", `${sellerOrder.order.number} is now ${to.replaceAll("_", " ").toLowerCase()}.`);
    return this.loadSellerOrder(sellerOrderId);
  }

  async cancelForCustomer(user: AuthUser, orderId: string, sellerOrderId?: string) {
    const order = await this.getForCustomer(user.customerId || "", orderId);
    const targets = order.sellerOrders.filter((row) => !sellerOrderId || row.id === sellerOrderId);
    if (!targets.length) throw new NotFoundException("Order was not found.");
    for (const target of targets) {
      if (!customerMayCancel(target.status)) throw new BadRequestException("This part of the order can no longer be cancelled.");
      const full = await this.loadSellerOrder(target.id);
      await this.settleClose(full, user, "CANCELLED", "Cancelled by customer", true);
    }
    return this.getForCustomer(user.customerId || "", orderId);
  }

  async requestReturn(user: AuthUser, orderId: string, sellerOrderId: string, reason: string) {
    const order = await this.getForCustomer(user.customerId || "", orderId);
    if (!order.sellerOrders.some((row) => row.id === sellerOrderId)) throw new NotFoundException("Order was not found.");
    const settings = await loadSettings(this.prisma);
    const sellerOrder = await this.loadSellerOrder(sellerOrderId);
    if (sellerOrder.status !== "DELIVERED" || !sellerOrder.deliveredAt) {
      throw new BadRequestException("Returns open only after delivery.");
    }
    const windowEnd = sellerOrder.deliveredAt.getTime() + settings.returnWindowDays * 86400000;
    if (Date.now() > windowEnd) throw new BadRequestException("The return window for this order has closed.");
    return this.transition(user, sellerOrderId, "RETURN_REQUESTED", { reason, admin: true });
  }

  async review(user: AuthUser, orderItemId: string, rating: number, body: string) {
    const item = await this.prisma.orderItem.findUnique({
      where: { id: orderItemId },
      include: { sellerOrder: { include: { order: true } }, review: true },
    });
    if (!item || item.sellerOrder.order.customerId !== user.customerId) throw new NotFoundException("That item was not found.");
    if (item.sellerOrder.status !== "DELIVERED") {
      throw new BadRequestException("You can review an item after it is delivered.");
    }
    if (item.review) throw new BadRequestException("You already reviewed this item.");
    const variant = await this.prisma.productVariant.findUniqueOrThrow({ where: { id: item.variantId } });
    return this.prisma.review.create({
      data: { orderItemId, customerId: user.customerId!, productId: variant.productId, rating, body },
    });
  }

  private async onDelivered(
    tx: Prisma.TransactionClient,
    sellerOrder: Awaited<ReturnType<OrdersService["loadSellerOrder"]>>,
    settings: { returnWindowDays: number; pointsPerHundredRupees: number; referralPoints: number; referralWelcomePoints: number; rewardsEnabled: number },
  ) {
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
      ] as const;
      for (const [customerId, points, memo] of grants) {
        if (points <= 0) continue;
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

  private async settleClose(
    sellerOrder: Awaited<ReturnType<OrdersService["loadSellerOrder"]>>,
    user: AuthUser,
    to: string,
    reason: string,
    restock: boolean,
  ) {
    if (["CANCELLED", "REJECTED_BY_SELLER", "REFUNDED"].includes(sellerOrder.status)) return;
    const payment = sellerOrder.order.payments[0];
    const gross = sellerOrder.items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity - item.discountPaise, 0);
    const rewardShare = sellerOrder.order.subtotalPaise
      ? Math.round((sellerOrder.order.rewardPaise * gross) / sellerOrder.order.subtotalPaise)
      : 0;
    const refundAmount = Math.max(0, gross + sellerOrder.deliveryPaise - rewardShare);
    const stockDeducted = payment ? ["CAPTURED", "PENDING_COD", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status) : false;
    const settings = await loadSettings(this.prisma);

    await this.prisma.$transaction(async (tx) => {
      for (const item of sellerOrder.items) {
        if (stockDeducted && restock) {
          await tx.$executeRaw`
            UPDATE "Inventory" SET "onHand" = "onHand" + ${item.quantity}, "updatedAt" = NOW()
            WHERE "variantId" = ${item.variantId}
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
        } else if (stockDeducted && !restock) {
          await tx.stockMovement.create({
            data: { variantId: item.variantId, type: "DAMAGE", onHandDelta: 0, reason, actorId: user.id },
          });
        } else {
          await tx.$executeRaw`
            UPDATE "Inventory"
            SET "reserved" = GREATEST("reserved" - ${item.quantity}, 0), "updatedAt" = NOW()
            WHERE "variantId" = ${item.variantId}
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
      await tx.sellerOrder.update({ where: { id: sellerOrder.id }, data: { status: to as never } });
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
          if (done) continue;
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
          if (done) continue;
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

  private async syncParent(tx: Prisma.TransactionClient, orderId: string) {
    const rows = await tx.sellerOrder.findMany({ where: { orderId } });
    const status = deriveParentStatus(rows.map((row) => row.status));
    await tx.order.update({ where: { id: orderId }, data: { status: status as never } });
  }

  private async loadSellerOrder(id: string) {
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
      if (!row) throw new NotFoundException("Order was not found.");
      return row;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (error instanceof Prisma.PrismaClientValidationError || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025")) {
        throw new NotFoundException("Order was not found.");
      }
      throw error;
    }
  }
}
