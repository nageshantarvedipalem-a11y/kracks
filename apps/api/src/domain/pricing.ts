import { allocatePaise, commissionOn, inclusiveTax } from "./money";

export interface PriceLineInput {
  cartItemId: string;
  variantId: string;
  sellerId: string;
  sellerName: string;
  sellerStatus: string;
  productStatus: string;
  title: string;
  slug: string;
  sku: string;
  variantLabel: string;
  imageUrl: string | null;
  quantity: number;
  unitPricePaise: number;
  mrpPaise: number;
  available: number;
  commissionRateBps: number;
  categoryId: string;
  savedForLater: boolean;
}

export interface CouponRule {
  code: string;
  type: "PERCENT" | "FLAT";
  value: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  sellerId: string | null;
  categoryId: string | null;
  active: boolean;
  startsAt: Date;
  endsAt: Date;
  usageLimit: number | null;
  perUserLimit: number;
  totalUses: number;
  userUses: number;
}

export interface PricedLine extends PriceLineInput {
  lineTotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  commissionPaise: number;
  issue: string | null;
}

export interface PricedGroup {
  sellerId: string;
  sellerName: string;
  items: PricedLine[];
  subtotalPaise: number;
  deliveryPaise: number;
}

export interface CartPricing {
  groups: PricedGroup[];
  saved: PricedLine[];
  subtotalPaise: number;
  discountPaise: number;
  deliveryPaise: number;
  taxPaise: number;
  rewardPaise: number;
  grandTotalPaise: number;
  couponMessage: string | null;
  payableLines: PricedLine[];
}

export interface PriceOptions {
  lines: PriceLineInput[];
  coupon: CouponRule | null;
  rewardPoints: number;
  pointValuePaise: number;
  rewardCapBps: number;
  gstBps: number;
  deliveryChargePaise: number;
  freeDeliveryAbovePaise: number;
  now?: Date;
}

function lineIssue(line: PriceLineInput): string | null {
  if (line.savedForLater) return null;
  if (line.sellerStatus !== "APPROVED") return "This seller is not selling right now.";
  if (line.productStatus !== "ACTIVE") return "This product is not available.";
  if (line.available < line.quantity) return `Only ${Math.max(line.available, 0)} left in stock.`;
  return null;
}

export function priceCart(options: PriceOptions): CartPricing {
  const now = options.now ?? new Date();
  const saved = options.lines.filter((line) => line.savedForLater).map((line) => decorate(line, 0, options.gstBps));
  const active = options.lines.filter((line) => !line.savedForLater);
  const decorated = active.map((line) => decorate(line, 0, options.gstBps));
  const payable = decorated.filter((line) => line.issue === null);
  const subtotalPaise = payable.reduce((sum, line) => sum + line.lineTotalPaise, 0);

  let discountPaise = 0;
  let couponMessage: string | null = null;
  const coupon = options.coupon;
  if (coupon) {
    const eligible = payable.filter((line) => {
      if (coupon.sellerId && line.sellerId !== coupon.sellerId) return false;
      if (coupon.categoryId && line.categoryId !== coupon.categoryId) return false;
      return true;
    });
    const eligibleTotal = eligible.reduce((sum, line) => sum + line.lineTotalPaise, 0);
    if (!coupon.active || now < coupon.startsAt || now > coupon.endsAt) {
      couponMessage = "This coupon is not active.";
    } else if (coupon.usageLimit !== null && coupon.totalUses >= coupon.usageLimit) {
      couponMessage = "This coupon has reached its usage limit.";
    } else if (coupon.userUses >= coupon.perUserLimit) {
      couponMessage = "You have already used this coupon.";
    } else if (eligibleTotal < coupon.minOrderPaise) {
      couponMessage = "The cart is below the coupon minimum.";
    } else if (eligibleTotal === 0) {
      couponMessage = "This coupon does not apply to these items.";
    } else {
      discountPaise =
        coupon.type === "PERCENT"
          ? Math.round((eligibleTotal * coupon.value) / 100)
          : Math.min(coupon.value, eligibleTotal);
      if (coupon.maxDiscountPaise !== null) discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
      const shares = allocatePaise(
        discountPaise,
        payable.map((line) => (eligible.includes(line) ? line.lineTotalPaise : 0)),
      );
      payable.forEach((line, index) => {
        line.discountPaise = shares[index] ?? 0;
        const net = line.lineTotalPaise - line.discountPaise;
        line.taxPaise = inclusiveTax(net, options.gstBps);
        line.commissionPaise = commissionOn(net, line.commissionRateBps);
      });
      couponMessage = null;
    }
  }

  const afterDiscount = subtotalPaise - discountPaise;
  const rewardCap = Math.floor((afterDiscount * options.rewardCapBps) / 10000);
  const rewardRequested = Math.max(0, options.rewardPoints) * options.pointValuePaise;
  const rewardPaise = Math.min(rewardRequested, rewardCap, afterDiscount);

  const groupsMap = new Map<string, PricedGroup>();
  for (const line of decorated) {
    const group = groupsMap.get(line.sellerId) ?? {
      sellerId: line.sellerId,
      sellerName: line.sellerName,
      items: [],
      subtotalPaise: 0,
      deliveryPaise: 0,
    };
    group.items.push(line);
    if (!line.issue) group.subtotalPaise += line.lineTotalPaise;
    groupsMap.set(line.sellerId, group);
  }
  const groups = [...groupsMap.values()];
  for (const group of groups) {
    const payableInGroup = group.items.some((line) => !line.issue);
    group.deliveryPaise =
      payableInGroup && group.subtotalPaise < options.freeDeliveryAbovePaise ? options.deliveryChargePaise : 0;
  }
  const deliveryPaise = groups.reduce((sum, group) => sum + group.deliveryPaise, 0);
  const taxPaise = payable.reduce((sum, line) => sum + line.taxPaise, 0);
  const grandTotalPaise = Math.max(0, afterDiscount - rewardPaise + deliveryPaise);

  return {
    groups,
    saved,
    subtotalPaise,
    discountPaise,
    deliveryPaise,
    taxPaise,
    rewardPaise,
    grandTotalPaise,
    couponMessage: coupon ? couponMessage : null,
    payableLines: payable,
  };
}

function decorate(line: PriceLineInput, discountPaise: number, gstBps: number): PricedLine {
  const lineTotalPaise = line.unitPricePaise * line.quantity;
  const net = lineTotalPaise - discountPaise;
  return {
    ...line,
    lineTotalPaise,
    discountPaise,
    taxPaise: inclusiveTax(net, gstBps),
    commissionPaise: commissionOn(net, line.commissionRateBps),
    issue: lineIssue(line),
  };
}
