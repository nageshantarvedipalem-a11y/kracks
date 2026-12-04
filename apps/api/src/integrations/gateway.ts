import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";

export interface GatewayOrder {
  id: string;
  keyId: string | null;
  mock: boolean;
}

@Injectable()
export class PaymentGateway {
  private readonly logger = new Logger(PaymentGateway.name);

  get live() {
    return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  }

  async createOrder(amountPaise: number, receipt: string): Promise<GatewayOrder> {
    if (!this.live) {
      return { id: `order_mock_${receipt}`, keyId: null, mock: true };
    }
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
      body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt }),
    });
    if (!response.ok) {
      const text = await response.text();
      this.logger.error(`Razorpay order failed: ${text}`);
      throw new Error("The payment provider could not start this payment.");
    }
    const body = (await response.json()) as { id: string };
    return { id: body.id, keyId: process.env.RAZORPAY_KEY_ID || null, mock: false };
  }

  verifySignature(orderId: string, paymentId: string, signature: string) {
    if (!this.live) return signature === "mock" && orderId.startsWith("order_mock_");
    const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const left = Buffer.from(expected);
    const right = Buffer.from(signature);
    return left.length === right.length && timingSafeEqual(left, right);
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.live) return true;
    if (!signature) return false;
    const expected = createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || "")
      .update(rawBody)
      .digest("hex");
    const left = Buffer.from(expected);
    const right = Buffer.from(signature);
    return left.length === right.length && timingSafeEqual(left, right);
  }

  async refund(paymentId: string, amountPaise: number) {
    if (!this.live || paymentId.startsWith("pay_mock_")) {
      return { id: `rfnd_mock_${paymentId}`, status: "processed" };
    }
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
      method: "POST",
      headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
      body: JSON.stringify({ amount: amountPaise }),
    });
    if (!response.ok) throw new Error("The payment provider rejected the refund.");
    return (await response.json()) as { id: string; status: string };
  }
}
