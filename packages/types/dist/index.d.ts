export declare const Roles: {
    readonly CUSTOMER: "CUSTOMER";
    readonly SELLER: "SELLER";
    readonly ADMIN_STAFF: "ADMIN_STAFF";
    readonly SUPER_ADMIN: "SUPER_ADMIN";
};
export type RoleName = (typeof Roles)[keyof typeof Roles];
export declare const ParentOrderStatus: {
    readonly PENDING_PAYMENT: "PENDING_PAYMENT";
    readonly CONFIRMED: "CONFIRMED";
    readonly PROCESSING: "PROCESSING";
    readonly PARTIALLY_SHIPPED: "PARTIALLY_SHIPPED";
    readonly SHIPPED: "SHIPPED";
    readonly DELIVERED: "DELIVERED";
    readonly RETURN_IN_PROGRESS: "RETURN_IN_PROGRESS";
    readonly COMPLETED: "COMPLETED";
    readonly CANCELLED: "CANCELLED";
    readonly EXPIRED: "EXPIRED";
};
export type ParentOrderStatus = (typeof ParentOrderStatus)[keyof typeof ParentOrderStatus];
export declare const SellerOrderStatus: {
    readonly PENDING_PAYMENT: "PENDING_PAYMENT";
    readonly PLACED: "PLACED";
    readonly ACCEPTED: "ACCEPTED";
    readonly PACKED: "PACKED";
    readonly SHIPPED: "SHIPPED";
    readonly OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY";
    readonly DELIVERED: "DELIVERED";
    readonly REJECTED_BY_SELLER: "REJECTED_BY_SELLER";
    readonly CANCELLED: "CANCELLED";
    readonly RETURN_REQUESTED: "RETURN_REQUESTED";
    readonly RETURN_APPROVED: "RETURN_APPROVED";
    readonly RETURNED: "RETURNED";
    readonly REFUNDED: "REFUNDED";
};
export type SellerOrderStatus = (typeof SellerOrderStatus)[keyof typeof SellerOrderStatus];
export declare const PaymentStatus: {
    readonly CREATED: "CREATED";
    readonly AUTHORIZED: "AUTHORIZED";
    readonly CAPTURED: "CAPTURED";
    readonly FAILED: "FAILED";
    readonly EXPIRED: "EXPIRED";
    readonly PENDING_COD: "PENDING_COD";
    readonly PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED";
    readonly REFUNDED: "REFUNDED";
};
export interface SessionUser {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    roles: RoleName[];
    customerId: string | null;
    sellerId: string | null;
    sellerStatus: string | null;
    language: string;
}
export interface ProductCard {
    id: string;
    title: string;
    slug: string;
    imageUrl: string | null;
    pricePaise: number;
    mrpPaise: number;
    sellerName: string;
    sellerSlug: string;
    categorySlug: string;
    rating: number | null;
    inStock: boolean;
}
export interface CartLine {
    id: string;
    variantId: string;
    productSlug: string;
    title: string;
    variantLabel: string;
    imageUrl: string | null;
    quantity: number;
    unitPricePaise: number;
    mrpPaise: number;
    lineTotalPaise: number;
    available: number;
    savedForLater: boolean;
    issue: string | null;
}
export interface CartGroup {
    sellerId: string;
    sellerName: string;
    items: CartLine[];
    subtotalPaise: number;
}
export interface CartView {
    id: string | null;
    groups: CartGroup[];
    saved: CartLine[];
    subtotalPaise: number;
    discountPaise: number;
    deliveryPaise: number;
    taxPaise: number;
    rewardPaise: number;
    grandTotalPaise: number;
    couponCode: string | null;
    couponMessage: string | null;
}
export interface AddressInput {
    id?: string;
    label?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
    isDefault?: boolean;
}
export interface CheckoutResult {
    orderId: string;
    orderNumber: string;
    grandTotalPaise: number;
    paymentMethod: "ONLINE" | "COD";
    mock: boolean;
    keyId: string | null;
    gatewayOrderId: string | null;
}
export interface ApiErrorBody {
    error: {
        message: string;
        status: number;
        details?: unknown;
    };
}
