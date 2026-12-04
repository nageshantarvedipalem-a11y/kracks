export const Roles = {
  CUSTOMER: "CUSTOMER",
  SELLER: "SELLER",
  ADMIN_STAFF: "ADMIN_STAFF",
  SUPER_ADMIN: "SUPER_ADMIN",
} as const;

export type RoleName = (typeof Roles)[keyof typeof Roles];

export const ParentOrderStatus = {
  PENDING_PAYMENT: "PENDING_PAYMENT",
  CONFIRMED: "CONFIRMED",
  PROCESSING: "PROCESSING",
  PARTIALLY_SHIPPED: "PARTIALLY_SHIPPED",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  RETURN_IN_PROGRESS: "RETURN_IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;

export type ParentOrderStatus = (typeof ParentOrderStatus)[keyof typeof ParentOrderStatus];

export const SellerOrderStatus = {
  PENDING_PAYMENT: "PENDING_PAYMENT",
  PLACED: "PLACED",
  ACCEPTED: "ACCEPTED",
  PACKED: "PACKED",
  SHIPPED: "SHIPPED",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  REJECTED_BY_SELLER: "REJECTED_BY_SELLER",
  CANCELLED: "CANCELLED",
  RETURN_REQUESTED: "RETURN_REQUESTED",
  RETURN_APPROVED: "RETURN_APPROVED",
  RETURNED: "RETURNED",
  REFUNDED: "REFUNDED",
} as const;

export type SellerOrderStatus = (typeof SellerOrderStatus)[keyof typeof SellerOrderStatus];

export const PaymentStatus = {
  CREATED: "CREATED",
  AUTHORIZED: "AUTHORIZED",
  CAPTURED: "CAPTURED",
  FAILED: "FAILED",
  EXPIRED: "EXPIRED",
  PENDING_COD: "PENDING_COD",
  PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED",
  REFUNDED: "REFUNDED",
} as const;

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
