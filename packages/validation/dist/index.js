"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyPaymentSchema = exports.payoutPaidSchema = exports.offlineSaleSchema = exports.messageSchema = exports.ticketSchema = exports.reviewSchema = exports.couponCreateSchema = exports.sellerDecisionSchema = exports.transitionSchema = exports.stockAdjustSchema = exports.createProductSchema = exports.checkoutSchema = exports.couponSchema = exports.cartQtySchema = exports.cartItemSchema = exports.addressSchema = exports.otpVerifySchema = exports.otpRequestSchema = exports.indianMobileSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
exports.registerSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(80),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8).max(72),
    phone: zod_1.z.string().regex(/^\d{10}$/).optional(),
    account: zod_1.z.enum(["CUSTOMER", "SELLER"]).default("CUSTOMER"),
    businessName: zod_1.z.string().min(2).max(120).optional(),
    referralCode: zod_1.z.string().max(32).optional(),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
exports.indianMobileSchema = zod_1.z.string().trim().transform((value, context) => {
    const digits = value.replace(/\D/g, "");
    const national = digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits.length === 11 && digits.startsWith("0")
            ? digits.slice(1)
            : digits;
    if (!/^[6-9]\d{9}$/.test(national)) {
        context.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number." });
        return zod_1.z.NEVER;
    }
    return national;
});
exports.otpRequestSchema = zod_1.z.object({
    phone: exports.indianMobileSchema,
});
exports.otpVerifySchema = zod_1.z.object({
    phone: exports.indianMobileSchema,
    code: zod_1.z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
    name: zod_1.z.string().trim().min(2).max(80).optional(),
});
exports.addressSchema = zod_1.z.object({
    label: zod_1.z.string().max(40).optional(),
    line1: zod_1.z.string().min(3).max(160),
    line2: zod_1.z.string().max(160).optional(),
    city: zod_1.z.string().min(2).max(80),
    state: zod_1.z.string().min(2).max(80),
    pincode: zod_1.z.string().regex(/^\d{6}$/),
    phone: zod_1.z.string().regex(/^\d{10}$/),
    isDefault: zod_1.z.boolean().optional(),
});
exports.cartItemSchema = zod_1.z.object({
    variantId: zod_1.z.string().min(1),
    quantity: zod_1.z.number().int().min(1).max(10),
});
exports.cartQtySchema = zod_1.z.object({
    quantity: zod_1.z.number().int().min(1).max(10),
});
exports.couponSchema = zod_1.z.object({
    code: zod_1.z.string().min(2).max(40),
});
exports.checkoutSchema = zod_1.z.object({
    addressId: zod_1.z.string().optional(),
    address: exports.addressSchema.optional(),
    paymentMethod: zod_1.z.enum(["ONLINE", "COD"]),
    rewardPoints: zod_1.z.number().int().min(0).optional(),
    note: zod_1.z.string().max(240).optional(),
});
exports.createProductSchema = zod_1.z.object({
    title: zod_1.z.string().min(3).max(160),
    description: zod_1.z.string().min(10).max(5000),
    categoryId: zod_1.z.string().min(1),
    brandName: zod_1.z.string().max(80).optional(),
    status: zod_1.z.enum(["DRAFT", "PENDING_REVIEW", "ACTIVE"]).optional(),
    imageUrl: zod_1.z.string().url().optional(),
    variants: zod_1.z
        .array(zod_1.z.object({
        label: zod_1.z.string().min(1).max(80),
        sku: zod_1.z.string().min(2).max(40),
        pricePaise: zod_1.z.number().int().positive(),
        mrpPaise: zod_1.z.number().int().positive(),
        stock: zod_1.z.number().int().min(0),
    }))
        .min(1),
});
exports.stockAdjustSchema = zod_1.z.object({
    variantId: zod_1.z.string().min(1),
    onHandDelta: zod_1.z.number().int(),
    reason: zod_1.z.string().min(2).max(200),
    type: zod_1.z.enum(["ADJUSTMENT", "RESTOCK", "DAMAGE"]).default("ADJUSTMENT"),
});
exports.transitionSchema = zod_1.z.object({
    to: zod_1.z.string().min(2),
    reason: zod_1.z.string().max(400).optional(),
    courier: zod_1.z.string().max(80).optional(),
    trackingNumber: zod_1.z.string().max(80).optional(),
});
exports.sellerDecisionSchema = zod_1.z.object({
    commissionRateBps: zod_1.z.number().int().min(0).max(5000).optional(),
    reason: zod_1.z.string().max(400).optional(),
});
exports.couponCreateSchema = zod_1.z.object({
    code: zod_1.z.string().min(3).max(40),
    type: zod_1.z.enum(["PERCENT", "FLAT"]),
    value: zod_1.z.number().int().positive(),
    minOrderPaise: zod_1.z.number().int().min(0).default(0),
    maxDiscountPaise: zod_1.z.number().int().positive().optional(),
    perUserLimit: zod_1.z.number().int().min(1).default(1),
    usageLimit: zod_1.z.number().int().positive().optional(),
    startsAt: zod_1.z.string(),
    endsAt: zod_1.z.string(),
});
exports.reviewSchema = zod_1.z.object({
    orderItemId: zod_1.z.string().min(1),
    rating: zod_1.z.number().int().min(1).max(5),
    body: zod_1.z.string().min(4).max(2000),
});
exports.ticketSchema = zod_1.z.object({
    subject: zod_1.z.string().min(3).max(160),
    body: zod_1.z.string().min(1).max(4000),
    orderId: zod_1.z.string().optional(),
});
exports.messageSchema = zod_1.z.object({
    body: zod_1.z.string().min(1).max(4000),
});
exports.offlineSaleSchema = zod_1.z.object({
    variantId: zod_1.z.string().min(1),
    quantity: zod_1.z.number().int().min(1).max(100),
    pricePaise: zod_1.z.number().int().positive(),
    note: zod_1.z.string().max(240).optional(),
});
exports.payoutPaidSchema = zod_1.z.object({
    reference: zod_1.z.string().min(2).max(80),
});
exports.verifyPaymentSchema = zod_1.z.object({
    razorpay_order_id: zod_1.z.string().min(1),
    razorpay_payment_id: zod_1.z.string().min(1),
    razorpay_signature: zod_1.z.string().min(1),
});
//# sourceMappingURL=index.js.map