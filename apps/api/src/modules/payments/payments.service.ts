import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PaymentGateway } from "../../integrations/gateway";
import { NotifyService } from "../../integrations/notify";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGateway,
    private readonly notify: NotifyService,
  ) {}

  async verify(input: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    if (!this.gateway.verifySignature(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature)) {
      throw new BadRequestException("Payment signature did not match.");
    }
    return this.capture(input.razorpay_order_id, input.razorpay_payment_id);
  }

  async mockCapture(orderId: string, customerId: string) {
    if (this.gateway.live) throw new ForbiddenException("Mock payment is disabled when Razorpay keys are set.");
    const payment = await this.prisma.payment.findFirst({
      where: { orderId, order: { customerId } },
    });
    if (!payment?.gatewayOrderId) throw new NotFoundException("Payment was not found.");
    return this.capture(payment.gatewayOrderId, `pay_mock_${payment.id}`);
  }

  async webhook(raw: Buffer, signature: string | undefined, body: {
    id?: string;
    event?: string;
    payload?: { payment?: { entity?: { id: string; order_id: string } }; refund?: { entity?: { id: string } } };
  }) {
    if (!this.gateway.verifyWebhook(raw, signature)) throw new UnauthorizedException("Webhook signature did not match.");
    const eventId = body.id || `evt_${raw.length}_${body.event || "unknown"}`;
    try {
      await this.prisma.webhookEvent.create({
        data: { eventId, type: body.event || "unknown", payload: body as Prisma.InputJsonValue },
      });
    } catch {
      return { ok: true, duplicate: true };
    }
    const paymentEntity = body.payload?.payment?.entity;
    if ((body.event === "payment.captured" || body.event === "payment.authorized") && paymentEntity) {
      await this.capture(paymentEntity.order_id, paymentEntity.id);
    }
    if (body.event === "payment.failed" && paymentEntity) {
      await this.prisma.payment.updateMany({
        where: { gatewayOrderId: paymentEntity.order_id, status: "CREATED" },
        data: { status: "FAILED", gatewayPaymentId: paymentEntity.id },
      });
    }
    const refundEntity = body.payload?.refund?.entity;
    if (body.event === "refund.processed" && refundEntity) {
      await this.prisma.refund.updateMany({ where: { gatewayRefundId: refundEntity.id }, data: { status: "PROCESSED" } });
    }
    return { ok: true };
  }

  async capture(gatewayOrderId: string, gatewayPaymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { gatewayOrderId },
      include: {
        order: { include: { customer: true, sellerOrders: { include: { seller: true } } } },
      },
    });
    if (!payment) throw new NotFoundException("Payment was not found.");
    if (payment.status === "CAPTURED" || payment.status === "PARTIALLY_REFUNDED" || payment.status === "REFUNDED") {
      return { ok: true, already: true, orderId: payment.orderId, orderNumber: payment.order.number };
    }

    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: ["CREATED", "AUTHORIZED", "FAILED"] } },
        data: { status: "CAPTURED", gatewayPaymentId },
      });
      if (changed.count === 0) return;
      await tx.order.update({ where: { id: payment.orderId }, data: { status: "CONFIRMED" } });
      await tx.sellerOrder.updateMany({
        where: { orderId: payment.orderId, status: "PENDING_PAYMENT" },
        data: { status: "PLACED" },
      });
      const reservations = await tx.stockReservation.findMany({ where: { orderId: payment.orderId, status: "ACTIVE" } });
      for (const reservation of reservations) {
        const updated = await tx.$executeRaw`
          UPDATE "Inventory"
          SET "onHand" = "onHand" - ${reservation.quantity},
              "reserved" = "reserved" - ${reservation.quantity},
              "updatedAt" = NOW()
          WHERE "variantId" = ${reservation.variantId}
          AND "reserved" >= ${reservation.quantity}
          AND "onHand" >= ${reservation.quantity}
        `;
        if (Number(updated) !== 1) throw new BadRequestException("Reserved stock could not be confirmed.");
        await tx.stockMovement.create({
          data: {
            variantId: reservation.variantId,
            type: "SALE",
            onHandDelta: -reservation.quantity,
            reservedDelta: -reservation.quantity,
            reason: "Payment captured",
          },
        });
        await tx.stockReservation.update({ where: { id: reservation.id }, data: { status: "CONSUMED" } });
      }
      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          fromStatus: payment.order.status,
          toStatus: "CONFIRMED",
          reason: "Payment captured",
        },
      });
      await tx.ledgerEntry.create({
        data: {
          account: "gateway_clearing",
          direction: "DEBIT",
          amountPaise: payment.amountPaise,
          refType: "payment",
          refId: payment.id,
          memo: "Customer payment captured",
        },
      });
    });

    const customer = await this.prisma.customer.findUnique({ where: { id: payment.order.customerId } });
    if (customer) await this.notify.send(customer.userId, "Payment confirmed", `Order ${payment.order.number} is confirmed.`);
    for (const sellerOrder of payment.order.sellerOrders) {
      await this.notify.send(sellerOrder.seller.userId, "New order", `${payment.order.number} is ready to accept.`);
    }
    return { ok: true, already: false, orderId: payment.orderId, orderNumber: payment.order.number };
  }

  async refundPayment(input: { paymentId: string; amountPaise: number; reason: string; idempotencyKey: string }) {
    const existing = await this.prisma.refund.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return existing;
    const payment = await this.prisma.payment.findUnique({ where: { id: input.paymentId }, include: { refunds: true } });
    if (!payment) throw new NotFoundException("Payment was not found.");
    const already = payment.refunds.filter((refund) => refund.status !== "FAILED").reduce((sum, refund) => sum + refund.amountPaise, 0);
    if (already + input.amountPaise > payment.amountPaise) {
      throw new BadRequestException("Refund amount is higher than the amount collected.");
    }
    let gatewayRefundId: string | null = null;
    let status: "PENDING" | "PROCESSED" = "PENDING";
    if (payment.status === "CAPTURED" || payment.status === "PARTIALLY_REFUNDED") {
      if (payment.method === "ONLINE" && payment.gatewayPaymentId) {
        const result = await this.gateway.refund(payment.gatewayPaymentId, input.amountPaise);
        gatewayRefundId = result.id;
        status = "PROCESSED";
      }
    }
    const refund = await this.prisma.refund.create({
      data: {
        paymentId: payment.id,
        amountPaise: input.amountPaise,
        reason: input.reason,
        status,
        gatewayRefundId,
        idempotencyKey: input.idempotencyKey,
      },
    });
    const nextStatus = already + input.amountPaise >= payment.amountPaise ? "REFUNDED" : "PARTIALLY_REFUNDED";
    if (payment.status === "CAPTURED" || payment.status === "PARTIALLY_REFUNDED") {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: nextStatus } });
    }
    await this.prisma.ledgerEntry.create({
      data: {
        account: "refunds",
        direction: "DEBIT",
        amountPaise: input.amountPaise,
        refType: "refund",
        refId: refund.id,
        memo: input.reason,
      },
    });
    return refund;
  }
}
