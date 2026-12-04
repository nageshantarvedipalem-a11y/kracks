import assert from "node:assert/strict";
import test from "node:test";
import { allocatePaise, commissionOn, inclusiveTax } from "./money";
import { priceCart, type PriceLineInput } from "./pricing";
import { canTransition, customerMayCancel, deriveParentStatus } from "./state-machine";

const line = (overrides: Partial<PriceLineInput> = {}): PriceLineInput => ({
  cartItemId: "c1",
  variantId: "v1",
  sellerId: "s1",
  sellerName: "Loom & Clay",
  sellerStatus: "APPROVED",
  productStatus: "ACTIVE",
  title: "Saree",
  slug: "saree",
  sku: "SAR-1",
  variantLabel: "Red",
  imageUrl: null,
  quantity: 1,
  unitPricePaise: 100000,
  mrpPaise: 120000,
  available: 4,
  commissionRateBps: 1000,
  categoryId: "cat",
  savedForLater: false,
  ...overrides,
});

test("inclusive GST and commission use integer paise", () => {
  assert.equal(inclusiveTax(10500, 500), 500);
  assert.equal(commissionOn(100000, 1000), 10000);
});

test("allocation uses the full discount", () => {
  assert.deepEqual(allocatePaise(10, [1, 1, 1]), [4, 3, 3]);
  assert.equal(
    allocatePaise(10, [1, 1, 1]).reduce((sum, value) => sum + value, 0),
    10,
  );
});

test("coupon, delivery and reward cap are recomputed from current prices", () => {
  const priced = priceCart({
    lines: [line(), line({ cartItemId: "c2", variantId: "v2", sellerId: "s2", sellerName: "Spice Route", unitPricePaise: 20000, quantity: 2 })],
    coupon: {
      code: "WELCOME10",
      type: "PERCENT",
      value: 10,
      minOrderPaise: 50000,
      maxDiscountPaise: 20000,
      sellerId: null,
      categoryId: null,
      active: true,
      startsAt: new Date("2026-01-01"),
      endsAt: new Date("2027-01-01"),
      usageLimit: 100,
      perUserLimit: 1,
      totalUses: 0,
      userUses: 0,
    },
    rewardPoints: 500,
    pointValuePaise: 10,
    rewardCapBps: 2000,
    gstBps: 500,
    deliveryChargePaise: 4900,
    freeDeliveryAbovePaise: 49900,
    now: new Date("2026-11-11"),
  });
  assert.equal(priced.subtotalPaise, 140000);
  assert.equal(priced.discountPaise, 14000);
  assert.equal(priced.rewardPaise, 5000);
  assert.equal(priced.deliveryPaise, 4900);
  assert.equal(priced.grandTotalPaise, 140000 - 14000 - 5000 + 4900);
  assert.equal(priced.payableLines[0]?.commissionPaise, commissionOn(90000, 1000));
});

test("out of stock lines are flagged and excluded from the total", () => {
  const priced = priceCart({
    lines: [line({ available: 0 })],
    coupon: null,
    rewardPoints: 0,
    pointValuePaise: 10,
    rewardCapBps: 2000,
    gstBps: 500,
    deliveryChargePaise: 4900,
    freeDeliveryAbovePaise: 49900,
  });
  assert.equal(priced.grandTotalPaise, 0);
  assert.match(priced.groups[0]!.items[0]!.issue || "", /stock/i);
});

test("seller sub-order transitions and parent derivation", () => {
  assert.equal(canTransition("PLACED", "ACCEPTED"), true);
  assert.equal(canTransition("PLACED", "SHIPPED"), false);
  assert.equal(customerMayCancel("PACKED"), true);
  assert.equal(customerMayCancel("SHIPPED"), false);
  assert.equal(deriveParentStatus(["ACCEPTED", "PLACED"]), "PROCESSING");
  assert.equal(deriveParentStatus(["SHIPPED", "ACCEPTED"]), "PARTIALLY_SHIPPED");
  assert.equal(deriveParentStatus(["DELIVERED", "DELIVERED"]), "DELIVERED");
  assert.equal(deriveParentStatus(["CANCELLED", "REJECTED_BY_SELLER"]), "CANCELLED");
  assert.equal(deriveParentStatus(["PENDING_PAYMENT"]), "PENDING_PAYMENT");
});
