import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  phone: z.string().regex(/^\d{10}$/).optional(),
  account: z.enum(["CUSTOMER", "SELLER"]).default("CUSTOMER"),
  businessName: z.string().min(2).max(120).optional(),
  referralCode: z.string().max(32).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const indianMobileSchema = z.string().trim().transform((value, context) => {
  const digits = value.replace(/\D/g, "");
  const national = digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith("0")
      ? digits.slice(1)
      : digits;
  if (!/^[6-9]\d{9}$/.test(national)) {
    context.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number." });
    return z.NEVER;
  }
  return national;
});

export const otpRequestSchema = z.object({
  phone: indianMobileSchema,
});

export const otpVerifySchema = z.object({
  phone: indianMobileSchema,
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
  name: z.string().trim().min(2).max(80).optional(),
});

export const addressSchema = z.object({
  label: z.string().max(40).optional(),
  line1: z.string().min(3).max(160),
  line2: z.string().max(160).optional(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  pincode: z.string().regex(/^\d{6}$/),
  phone: z.string().regex(/^\d{10}$/),
  isDefault: z.boolean().optional(),
});

export const cartItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(10),
});

export const cartQtySchema = z.object({
  quantity: z.number().int().min(1).max(10),
});

export const couponSchema = z.object({
  code: z.string().min(2).max(40),
});

export const checkoutSchema = z.object({
  addressId: z.string().optional(),
  address: addressSchema.optional(),
  paymentMethod: z.enum(["ONLINE", "COD"]),
  rewardPoints: z.number().int().min(0).optional(),
  note: z.string().max(240).optional(),
});

export const createProductSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(5000),
  categoryId: z.string().min(1),
  brandName: z.string().max(80).optional(),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "ACTIVE"]).optional(),
  imageUrl: z.string().url().optional(),
  variants: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        sku: z.string().min(2).max(40),
        pricePaise: z.number().int().positive(),
        mrpPaise: z.number().int().positive(),
        stock: z.number().int().min(0),
      }),
    )
    .min(1),
});

export const stockAdjustSchema = z.object({
  variantId: z.string().min(1),
  onHandDelta: z.number().int(),
  reason: z.string().min(2).max(200),
  type: z.enum(["ADJUSTMENT", "RESTOCK", "DAMAGE"]).default("ADJUSTMENT"),
});

export const transitionSchema = z.object({
  to: z.string().min(2),
  reason: z.string().max(400).optional(),
  courier: z.string().max(80).optional(),
  trackingNumber: z.string().max(80).optional(),
});

export const sellerDecisionSchema = z.object({
  commissionRateBps: z.number().int().min(0).max(5000).optional(),
  reason: z.string().max(400).optional(),
});

export const couponCreateSchema = z.object({
  code: z.string().min(3).max(40),
  type: z.enum(["PERCENT", "FLAT"]),
  value: z.number().int().positive(),
  minOrderPaise: z.number().int().min(0).default(0),
  maxDiscountPaise: z.number().int().positive().optional(),
  perUserLimit: z.number().int().min(1).default(1),
  usageLimit: z.number().int().positive().optional(),
  startsAt: z.string(),
  endsAt: z.string(),
});

export const reviewSchema = z.object({
  orderItemId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  body: z.string().min(4).max(2000),
});

export const ticketSchema = z.object({
  subject: z.string().min(3).max(160),
  body: z.string().min(1).max(4000),
  orderId: z.string().optional(),
});

export const messageSchema = z.object({
  body: z.string().min(1).max(4000),
});

export const offlineSaleSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  pricePaise: z.number().int().positive(),
  note: z.string().max(240).optional(),
});

export const payoutPaidSchema = z.object({
  reference: z.string().min(2).max(80),
});

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
