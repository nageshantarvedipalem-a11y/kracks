import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { priceCart } from "../../domain/pricing";
import { loadCart, presentCart, toPriceLines } from "../../commerce/lines";
import { deliveryRuleFor, loadSettings } from "../../commerce/settings";
import type { AuthUser } from "../../common/auth-user";
import { NotifyService } from "../../integrations/notify";
import { PaymentGateway } from "../../integrations/gateway";
import { PrismaService } from "../../prisma/prisma.service";
import { CartService } from "../cart/cart.service";

interface CheckoutBody {
  addressId?: string;
  address?: {
    label?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
    isDefault?: boolean;
  };
  paymentMethod: "ONLINE" | "COD";
  rewardPoints?: number;
  note?: string;
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
    private readonly gateway: PaymentGateway,
    private readonly notify: NotifyService,
  ) {}

  async quote(user: AuthUser, body: CheckoutBody) {
    const prepared = await this.prepare(user, body);
    return {
      serviceable: prepared.serviceable,
      codAllowed: prepared.codAllowed,
      message: prepared.message,
      rewardBalance: prepared.rewardBalance,
      address: prepared.address,
      cart: presentCart(prepared.cart.id, prepared.cart.couponCode, prepared.priced),
    };
  }

  async place(user: AuthUser, body: CheckoutBody) {
    const prepared = await this.prepare(user, body);
    if (!prepared.serviceable) throw new BadRequestException(prepared.message || "We do not deliver to this pincode yet.");
    if (body.paymentMethod === "COD" && !prepared.codAllowed) {
      throw new BadRequestException("Cash on delivery is not available for this pincode.");
    }
    if (prepared.priced.payableLines.length === 0) {
      throw new BadRequestException("Your cart has no items that can be checked out.");
    }
    if (prepared.priced.couponMessage && prepared.cart.couponCode) {
      throw new BadRequestException(prepared.priced.couponMessage);
    }

    const cod = body.paymentMethod === "COD";
    const points = prepared.pointsUsed;
    const order = await this.prisma.$transaction(async (tx) => {
      for (const line of prepared.priced.payableLines) {
        const updated = cod
          ? await tx.$executeRaw`
              UPDATE "Inventory"
              SET "onHand" = "onHand" - ${line.quantity}, "updatedAt" = NOW()
              WHERE "variantId" = ${line.variantId}
              AND ("onHand" - "reserved") >= ${line.quantity}
            `
          : await tx.$executeRaw`
              UPDATE "Inventory"
              SET "reserved" = "reserved" + ${line.quantity}, "updatedAt" = NOW()
              WHERE "variantId" = ${line.variantId}
              AND ("onHand" - "reserved") >= ${line.quantity}
            `;
        if (Number(updated) !== 1) throw new ConflictException(`${line.title} just sold out. Your cart was not charged.`);
        await tx.stockMovement.create({
          data: {
            variantId: line.variantId,
            type: cod ? "SALE" : "RESERVE",
            onHandDelta: cod ? -line.quantity : 0,
            reservedDelta: cod ? 0 : line.quantity,
            reason: cod ? "COD order" : "Checkout reservation",
            actorId: user.id,
          },
        });
      }

      if (points > 0) {
        const redeemed = await tx.$executeRaw`
          UPDATE "RewardAccount"
          SET balance = balance - ${points}
          WHERE "customerId" = ${user.customerId}
          AND balance >= ${points}
        `;
        if (Number(redeemed) !== 1) throw new BadRequestException("Not enough reward points.");
      }

      const groups = new Map<string, typeof prepared.priced.payableLines>();
      for (const line of prepared.priced.payableLines) {
        groups.set(line.sellerId, [...(groups.get(line.sellerId) ?? []), line]);
      }

      const created = await tx.order.create({
        data: {
          number: `KR${Date.now().toString(36).toUpperCase()}`,
          customerId: user.customerId!,
          status: cod ? "CONFIRMED" : "PENDING_PAYMENT",
          paymentMethod: body.paymentMethod,
          addressSnapshot: prepared.address as Prisma.InputJsonValue,
          subtotalPaise: prepared.priced.subtotalPaise,
          discountPaise: prepared.priced.discountPaise,
          deliveryPaise: prepared.priced.deliveryPaise,
          taxPaise: prepared.priced.taxPaise,
          rewardPaise: prepared.priced.rewardPaise,
          grandTotalPaise: prepared.priced.grandTotalPaise,
          couponCode: prepared.priced.discountPaise > 0 ? prepared.cart.couponCode : null,
          note: body.note,
          sellerOrders: {
            create: [...groups.entries()].map(([sellerId, lines]) => {
              const delivery = prepared.priced.groups.find((group) => group.sellerId === sellerId)?.deliveryPaise ?? 0;
              return {
                sellerId,
                status: cod ? "PLACED" : "PENDING_PAYMENT",
                subtotalPaise: lines.reduce((sum, line) => sum + line.lineTotalPaise, 0),
                deliveryPaise: delivery,
                items: {
                  create: lines.map((line) => ({
                    variantId: line.variantId,
                    title: line.title,
                    sku: line.sku,
                    variantLabel: line.variantLabel,
                    quantity: line.quantity,
                    unitPricePaise: line.unitPricePaise,
                    mrpPaise: line.mrpPaise,
                    discountPaise: line.discountPaise,
                    taxPaise: line.taxPaise,
                    commissionRateBps: line.commissionRateBps,
                    commissionAmountPaise: line.commissionPaise,
                  })),
                },
              };
            }),
          },
          payments: {
            create: {
              method: body.paymentMethod,
              status: cod ? "PENDING_COD" : "CREATED",
              amountPaise: prepared.priced.grandTotalPaise,
              gateway: "RAZORPAY",
            },
          },
        },
        include: { payments: true, sellerOrders: { include: { seller: true } } },
      });

      if (points > 0) {
        const account = await tx.rewardAccount.findUniqueOrThrow({ where: { customerId: user.customerId! } });
        await tx.rewardTransaction.create({
          data: { accountId: account.id, type: "REDEEM", points: -points, orderId: created.id, memo: "Redeemed at checkout" },
        });
      }

      if (created.couponCode) {
        const coupon = await tx.coupon.findUniqueOrThrow({ where: { code: created.couponCode } });
        await tx.couponRedemption.create({
          data: {
            couponId: coupon.id,
            orderId: created.id,
            customerId: user.customerId!,
            amountPaise: created.discountPaise,
          },
        });
      }

      if (!cod) {
        const expiresAt = new Date(Date.now() + prepared.settings.reservationMinutes * 60 * 1000);
        await tx.stockReservation.createMany({
          data: prepared.priced.payableLines.map((line) => ({
            orderId: created.id,
            variantId: line.variantId,
            quantity: line.quantity,
            expiresAt,
          })),
        });
      }

      await tx.cartItem.deleteMany({
        where: { id: { in: prepared.priced.payableLines.map((line) => line.cartItemId) } },
      });
      await tx.outboxEvent.create({
        data: { type: "order.created", payload: { orderId: created.id } },
      });
      return created;
    });

    let gatewayOrderId: string | null = null;
    let keyId: string | null = null;
    let mock = false;
    if (!cod) {
      const gateway = await this.gateway.createOrder(order.grandTotalPaise, order.id);
      gatewayOrderId = gateway.id;
      keyId = gateway.keyId;
      mock = gateway.mock;
      await this.prisma.payment.update({
        where: { id: order.payments[0]!.id },
        data: { gatewayOrderId },
      });
    }

    await this.notify.send(user.id, "Order received", `Order ${order.number} is ${cod ? "confirmed" : "waiting for payment"}.`);
    if (cod) {
      for (const sellerOrder of order.sellerOrders) {
        await this.notify.send(sellerOrder.seller.userId, "New order", `${order.number} is ready to accept.`);
      }
    }

    return {
      orderId: order.id,
      orderNumber: order.number,
      grandTotalPaise: order.grandTotalPaise,
      paymentMethod: body.paymentMethod,
      mock,
      keyId,
      gatewayOrderId,
    };
  }

  private async prepare(user: AuthUser, body: CheckoutBody) {
    if (!user.customerId) throw new BadRequestException("A customer profile is required to check out.");
    const cart = await loadCart(this.prisma, { customerId: user.customerId });
    if (!cart || cart.items.every((item) => item.savedForLater)) {
      throw new BadRequestException("Your cart is empty.");
    }
    const address = await this.resolveAddress(user.customerId, body);
    const rule = await deliveryRuleFor(this.prisma, address.pincode);
    const settings = await loadSettings(this.prisma);
    const rewards = await this.prisma.rewardAccount.findUnique({ where: { customerId: user.customerId } });
    const balance = rewards?.balance ?? 0;
    const pointsUsed = settings.rewardsEnabled > 0 ? Math.min(body.rewardPoints ?? 0, balance) : 0;
    const lines = await toPriceLines(this.prisma, cart.items);
    const coupon = cart.couponCode ? await this.cartService.couponRule(cart.couponCode, user.customerId) : null;
    const priced = priceCart({
      lines,
      coupon,
      rewardPoints: pointsUsed,
      pointValuePaise: settings.pointValuePaise,
      rewardCapBps: settings.rewardCapBps,
      gstBps: settings.gstBps,
      deliveryChargePaise: rule?.chargePaise ?? 4900,
      freeDeliveryAbovePaise: rule?.freeAbovePaise ?? 49900,
    });
    return {
      cart,
      address,
      settings,
      priced,
      pointsUsed,
      rewardBalance: balance,
      serviceable: Boolean(rule?.serviceable),
      codAllowed: Boolean(rule?.codAllowed),
      message: rule?.serviceable ? null : "We do not deliver to this pincode yet.",
    };
  }

  private async resolveAddress(customerId: string, body: CheckoutBody) {
    if (body.addressId) {
      const address = await this.prisma.address.findFirst({ where: { id: body.addressId, customerId } });
      if (!address) throw new BadRequestException("Choose a saved address.");
      return address;
    }
    if (!body.address) throw new BadRequestException("Add a delivery address.");
    if (body.address.isDefault) {
      await this.prisma.address.updateMany({ where: { customerId }, data: { isDefault: false } });
    }
    return this.prisma.address.create({
      data: {
        customerId,
        label: body.address.label || "Home",
        line1: body.address.line1,
        line2: body.address.line2,
        city: body.address.city,
        state: body.address.state,
        pincode: body.address.pincode,
        phone: body.address.phone,
        isDefault: body.address.isDefault ?? true,
      },
    });
  }
}
