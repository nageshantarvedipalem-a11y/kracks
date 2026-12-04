import { z } from "zod";
export declare const registerSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    phone: z.ZodOptional<z.ZodString>;
    account: z.ZodDefault<z.ZodEnum<["CUSTOMER", "SELLER"]>>;
    businessName: z.ZodOptional<z.ZodString>;
    referralCode: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    email: string;
    password: string;
    account: "CUSTOMER" | "SELLER";
    phone?: string | undefined;
    businessName?: string | undefined;
    referralCode?: string | undefined;
}, {
    name: string;
    email: string;
    password: string;
    phone?: string | undefined;
    account?: "CUSTOMER" | "SELLER" | undefined;
    businessName?: string | undefined;
    referralCode?: string | undefined;
}>;
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export declare const indianMobileSchema: z.ZodEffects<z.ZodString, string, string>;
export declare const otpRequestSchema: z.ZodObject<{
    phone: z.ZodEffects<z.ZodString, string, string>;
}, "strip", z.ZodTypeAny, {
    phone: string;
}, {
    phone: string;
}>;
export declare const otpVerifySchema: z.ZodObject<{
    phone: z.ZodEffects<z.ZodString, string, string>;
    code: z.ZodString;
    name: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    phone: string;
    code: string;
    name?: string | undefined;
}, {
    phone: string;
    code: string;
    name?: string | undefined;
}>;
export declare const addressSchema: z.ZodObject<{
    label: z.ZodOptional<z.ZodString>;
    line1: z.ZodString;
    line2: z.ZodOptional<z.ZodString>;
    city: z.ZodString;
    state: z.ZodString;
    pincode: z.ZodString;
    phone: z.ZodString;
    isDefault: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    phone: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
    label?: string | undefined;
    line2?: string | undefined;
    isDefault?: boolean | undefined;
}, {
    phone: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
    label?: string | undefined;
    line2?: string | undefined;
    isDefault?: boolean | undefined;
}>;
export declare const cartItemSchema: z.ZodObject<{
    variantId: z.ZodString;
    quantity: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    variantId: string;
    quantity: number;
}, {
    variantId: string;
    quantity: number;
}>;
export declare const cartQtySchema: z.ZodObject<{
    quantity: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    quantity: number;
}, {
    quantity: number;
}>;
export declare const couponSchema: z.ZodObject<{
    code: z.ZodString;
}, "strip", z.ZodTypeAny, {
    code: string;
}, {
    code: string;
}>;
export declare const checkoutSchema: z.ZodObject<{
    addressId: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodObject<{
        label: z.ZodOptional<z.ZodString>;
        line1: z.ZodString;
        line2: z.ZodOptional<z.ZodString>;
        city: z.ZodString;
        state: z.ZodString;
        pincode: z.ZodString;
        phone: z.ZodString;
        isDefault: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        phone: string;
        line1: string;
        city: string;
        state: string;
        pincode: string;
        label?: string | undefined;
        line2?: string | undefined;
        isDefault?: boolean | undefined;
    }, {
        phone: string;
        line1: string;
        city: string;
        state: string;
        pincode: string;
        label?: string | undefined;
        line2?: string | undefined;
        isDefault?: boolean | undefined;
    }>>;
    paymentMethod: z.ZodEnum<["ONLINE", "COD"]>;
    rewardPoints: z.ZodOptional<z.ZodNumber>;
    note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    paymentMethod: "ONLINE" | "COD";
    addressId?: string | undefined;
    address?: {
        phone: string;
        line1: string;
        city: string;
        state: string;
        pincode: string;
        label?: string | undefined;
        line2?: string | undefined;
        isDefault?: boolean | undefined;
    } | undefined;
    rewardPoints?: number | undefined;
    note?: string | undefined;
}, {
    paymentMethod: "ONLINE" | "COD";
    addressId?: string | undefined;
    address?: {
        phone: string;
        line1: string;
        city: string;
        state: string;
        pincode: string;
        label?: string | undefined;
        line2?: string | undefined;
        isDefault?: boolean | undefined;
    } | undefined;
    rewardPoints?: number | undefined;
    note?: string | undefined;
}>;
export declare const createProductSchema: z.ZodObject<{
    title: z.ZodString;
    description: z.ZodString;
    categoryId: z.ZodString;
    brandName: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<["DRAFT", "PENDING_REVIEW", "ACTIVE"]>>;
    imageUrl: z.ZodOptional<z.ZodString>;
    variants: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        sku: z.ZodString;
        pricePaise: z.ZodNumber;
        mrpPaise: z.ZodNumber;
        stock: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        label: string;
        sku: string;
        pricePaise: number;
        mrpPaise: number;
        stock: number;
    }, {
        label: string;
        sku: string;
        pricePaise: number;
        mrpPaise: number;
        stock: number;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    title: string;
    description: string;
    categoryId: string;
    variants: {
        label: string;
        sku: string;
        pricePaise: number;
        mrpPaise: number;
        stock: number;
    }[];
    status?: "DRAFT" | "PENDING_REVIEW" | "ACTIVE" | undefined;
    brandName?: string | undefined;
    imageUrl?: string | undefined;
}, {
    title: string;
    description: string;
    categoryId: string;
    variants: {
        label: string;
        sku: string;
        pricePaise: number;
        mrpPaise: number;
        stock: number;
    }[];
    status?: "DRAFT" | "PENDING_REVIEW" | "ACTIVE" | undefined;
    brandName?: string | undefined;
    imageUrl?: string | undefined;
}>;
export declare const stockAdjustSchema: z.ZodObject<{
    variantId: z.ZodString;
    onHandDelta: z.ZodNumber;
    reason: z.ZodString;
    type: z.ZodDefault<z.ZodEnum<["ADJUSTMENT", "RESTOCK", "DAMAGE"]>>;
}, "strip", z.ZodTypeAny, {
    type: "ADJUSTMENT" | "RESTOCK" | "DAMAGE";
    variantId: string;
    onHandDelta: number;
    reason: string;
}, {
    variantId: string;
    onHandDelta: number;
    reason: string;
    type?: "ADJUSTMENT" | "RESTOCK" | "DAMAGE" | undefined;
}>;
export declare const transitionSchema: z.ZodObject<{
    to: z.ZodString;
    reason: z.ZodOptional<z.ZodString>;
    courier: z.ZodOptional<z.ZodString>;
    trackingNumber: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    to: string;
    reason?: string | undefined;
    courier?: string | undefined;
    trackingNumber?: string | undefined;
}, {
    to: string;
    reason?: string | undefined;
    courier?: string | undefined;
    trackingNumber?: string | undefined;
}>;
export declare const sellerDecisionSchema: z.ZodObject<{
    commissionRateBps: z.ZodOptional<z.ZodNumber>;
    reason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    reason?: string | undefined;
    commissionRateBps?: number | undefined;
}, {
    reason?: string | undefined;
    commissionRateBps?: number | undefined;
}>;
export declare const couponCreateSchema: z.ZodObject<{
    code: z.ZodString;
    type: z.ZodEnum<["PERCENT", "FLAT"]>;
    value: z.ZodNumber;
    minOrderPaise: z.ZodDefault<z.ZodNumber>;
    maxDiscountPaise: z.ZodOptional<z.ZodNumber>;
    perUserLimit: z.ZodDefault<z.ZodNumber>;
    usageLimit: z.ZodOptional<z.ZodNumber>;
    startsAt: z.ZodString;
    endsAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    value: number;
    code: string;
    type: "PERCENT" | "FLAT";
    minOrderPaise: number;
    perUserLimit: number;
    startsAt: string;
    endsAt: string;
    maxDiscountPaise?: number | undefined;
    usageLimit?: number | undefined;
}, {
    value: number;
    code: string;
    type: "PERCENT" | "FLAT";
    startsAt: string;
    endsAt: string;
    minOrderPaise?: number | undefined;
    maxDiscountPaise?: number | undefined;
    perUserLimit?: number | undefined;
    usageLimit?: number | undefined;
}>;
export declare const reviewSchema: z.ZodObject<{
    orderItemId: z.ZodString;
    rating: z.ZodNumber;
    body: z.ZodString;
}, "strip", z.ZodTypeAny, {
    orderItemId: string;
    rating: number;
    body: string;
}, {
    orderItemId: string;
    rating: number;
    body: string;
}>;
export declare const ticketSchema: z.ZodObject<{
    subject: z.ZodString;
    body: z.ZodString;
    orderId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    body: string;
    subject: string;
    orderId?: string | undefined;
}, {
    body: string;
    subject: string;
    orderId?: string | undefined;
}>;
export declare const messageSchema: z.ZodObject<{
    body: z.ZodString;
}, "strip", z.ZodTypeAny, {
    body: string;
}, {
    body: string;
}>;
export declare const offlineSaleSchema: z.ZodObject<{
    variantId: z.ZodString;
    quantity: z.ZodNumber;
    pricePaise: z.ZodNumber;
    note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    variantId: string;
    quantity: number;
    pricePaise: number;
    note?: string | undefined;
}, {
    variantId: string;
    quantity: number;
    pricePaise: number;
    note?: string | undefined;
}>;
export declare const payoutPaidSchema: z.ZodObject<{
    reference: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reference: string;
}, {
    reference: string;
}>;
export declare const verifyPaymentSchema: z.ZodObject<{
    razorpay_order_id: z.ZodString;
    razorpay_payment_id: z.ZodString;
    razorpay_signature: z.ZodString;
}, "strip", z.ZodTypeAny, {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}, {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
