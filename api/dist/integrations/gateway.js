"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var PaymentGateway_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentGateway = void 0;
const node_crypto_1 = require("node:crypto");
const common_1 = require("@nestjs/common");
let PaymentGateway = PaymentGateway_1 = class PaymentGateway {
    logger = new common_1.Logger(PaymentGateway_1.name);
    get live() {
        return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    }
    async createOrder(amountPaise, receipt) {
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
        const body = (await response.json());
        return { id: body.id, keyId: process.env.RAZORPAY_KEY_ID || null, mock: false };
    }
    verifySignature(orderId, paymentId, signature) {
        if (!this.live)
            return signature === "mock" && orderId.startsWith("order_mock_");
        const expected = (0, node_crypto_1.createHmac)("sha256", process.env.RAZORPAY_KEY_SECRET || "")
            .update(`${orderId}|${paymentId}`)
            .digest("hex");
        const left = Buffer.from(expected);
        const right = Buffer.from(signature);
        return left.length === right.length && (0, node_crypto_1.timingSafeEqual)(left, right);
    }
    verifyWebhook(rawBody, signature) {
        if (!this.live)
            return true;
        if (!signature)
            return false;
        const expected = (0, node_crypto_1.createHmac)("sha256", process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || "")
            .update(rawBody)
            .digest("hex");
        const left = Buffer.from(expected);
        const right = Buffer.from(signature);
        return left.length === right.length && (0, node_crypto_1.timingSafeEqual)(left, right);
    }
    async refund(paymentId, amountPaise) {
        if (!this.live || paymentId.startsWith("pay_mock_")) {
            return { id: `rfnd_mock_${paymentId}`, status: "processed" };
        }
        const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
        const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
            method: "POST",
            headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
            body: JSON.stringify({ amount: amountPaise }),
        });
        if (!response.ok)
            throw new Error("The payment provider rejected the refund.");
        return (await response.json());
    }
};
exports.PaymentGateway = PaymentGateway;
exports.PaymentGateway = PaymentGateway = PaymentGateway_1 = __decorate([
    (0, common_1.Injectable)()
], PaymentGateway);
//# sourceMappingURL=gateway.js.map