import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { CouponRule } from "../../domain/pricing";
import { priceCart } from "../../domain/pricing";
import { loadCart, presentCart, toPriceLines } from "../../commerce/lines";
import { deliveryRuleFor, loadSettings } from "../../commerce/settings";
import { PrismaService } from "../../prisma/prisma.service";
import { randomToken } from "../../common/crypto";

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async view(input: { customerId?: string | null; guestToken?: string | null }, rewardPoints = 0) {
    const cart = await this.findCart(input);
    if (!cart) return presentCart(null, null, emptyPrice());
    return this.price(cart, rewardPoints);
  }

  async add(input: { customerId?: string | null; guestToken?: string | null }, variantId: string, quantity: number) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { include: { seller: true } }, inventory: true },
    });
    if (!variant || variant.product.status === "ARCHIVED" || variant.product.deletedAt) {
      throw new NotFoundException("That product is no longer available.");
    }
    if (variant.product.seller.status !== "APPROVED" || variant.product.status !== "ACTIVE") {
      throw new BadRequestException("That product cannot be added right now.");
    }
    const available = (variant.inventory?.onHand ?? 0) - (variant.inventory?.reserved ?? 0);
    if (available < 1) throw new BadRequestException("That item is out of stock.");
    const cart = await this.ensureCart(input);
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });
    const nextQty = Math.min(10, (existing?.quantity ?? 0) + quantity);
    if (nextQty > available) throw new BadRequestException(`Only ${available} left in stock.`);
    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      create: { cartId: cart.id, variantId, quantity: nextQty, savedForLater: false },
      update: { quantity: nextQty, savedForLater: false },
    });
    return { ...(await this.view(input)), guestToken: cart.guestToken };
  }

  async updateQty(input: { customerId?: string | null; guestToken?: string | null }, itemId: string, quantity: number) {
    const cart = await this.findCart(input);
    const item = cart?.items.find((entry) => entry.id === itemId);
    if (!item) throw new NotFoundException("That cart item was not found.");
    const available = (item.variant.inventory?.onHand ?? 0) - (item.variant.inventory?.reserved ?? 0);
    if (quantity > available) throw new BadRequestException(`Only ${available} left in stock.`);
    await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
    return this.view(input);
  }

  async remove(input: { customerId?: string | null; guestToken?: string | null }, itemId: string) {
    const cart = await this.findCart(input);
    const item = cart?.items.find((entry) => entry.id === itemId);
    if (!item) throw new NotFoundException("That cart item was not found.");
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.view(input);
  }

  async saveForLater(input: { customerId?: string | null; guestToken?: string | null }, itemId: string, saved: boolean) {
    const cart = await this.findCart(input);
    if (!cart?.items.some((entry) => entry.id === itemId)) throw new NotFoundException("That cart item was not found.");
    await this.prisma.cartItem.update({ where: { id: itemId }, data: { savedForLater: saved } });
    return this.view(input);
  }

  async applyCoupon(input: { customerId?: string | null; guestToken?: string | null }, code: string) {
    const cart = await this.ensureCart(input);
    await this.prisma.cart.update({ where: { id: cart.id }, data: { couponCode: code.toUpperCase() } });
    return this.view(input);
  }

  async clearCoupon(input: { customerId?: string | null; guestToken?: string | null }) {
    const cart = await this.findCart(input);
    if (cart) await this.prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return this.view(input);
  }

  async mergeGuest(customerId: string, guestToken?: string) {
    if (!guestToken) return;
    const guest = await this.prisma.cart.findUnique({ where: { guestToken }, include: { items: true } });
    if (!guest) return;
    const cart = await this.prisma.cart.upsert({
      where: { customerId },
      create: { customerId, couponCode: guest.couponCode },
      update: {},
    });
    for (const item of guest.items) {
      await this.prisma.cartItem.upsert({
        where: { cartId_variantId: { cartId: cart.id, variantId: item.variantId } },
        create: { cartId: cart.id, variantId: item.variantId, quantity: item.quantity, savedForLater: item.savedForLater },
        update: { quantity: { increment: item.quantity }, savedForLater: item.savedForLater },
      });
    }
    await this.prisma.cart.delete({ where: { id: guest.id } });
  }

  async ensureCart(input: { customerId?: string | null; guestToken?: string | null }) {
    if (input.customerId) {
      return this.prisma.cart.upsert({
        where: { customerId: input.customerId },
        create: { customerId: input.customerId },
        update: {},
      });
    }
    const token = input.guestToken || randomToken(16);
    return this.prisma.cart.upsert({
      where: { guestToken: token },
      create: { guestToken: token },
      update: {},
    });
  }

  private findCart(input: { customerId?: string | null; guestToken?: string | null }) {
    if (input.customerId) return loadCart(this.prisma, { customerId: input.customerId });
    if (input.guestToken) return loadCart(this.prisma, { guestToken: input.guestToken });
    return Promise.resolve(null);
  }

  private async price(cart: NonNullable<Awaited<ReturnType<typeof loadCart>>>, rewardPoints: number) {
    const settings = await loadSettings(this.prisma);
    const rule = await deliveryRuleFor(this.prisma);
    const lines = await toPriceLines(this.prisma, cart.items);
    const coupon = cart.couponCode ? await this.couponRule(cart.couponCode, cart.customerId) : null;
    const priced = priceCart({
      lines,
      coupon,
      rewardPoints,
      pointValuePaise: settings.pointValuePaise,
      rewardCapBps: settings.rewardCapBps,
      gstBps: settings.gstBps,
      deliveryChargePaise: rule?.chargePaise ?? 4900,
      freeDeliveryAbovePaise: rule?.freeAbovePaise ?? 49900,
    });
    return presentCart(cart.id, cart.couponCode, priced);
  }

  async couponRule(code: string, customerId?: string | null): Promise<CouponRule | null> {
    const coupon = await this.prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
    if (!coupon) {
      return {
        code,
        type: "FLAT",
        value: 0,
        minOrderPaise: 0,
        maxDiscountPaise: null,
        sellerId: null,
        categoryId: null,
        active: false,
        startsAt: new Date(0),
        endsAt: new Date(0),
        usageLimit: 0,
        perUserLimit: 0,
        totalUses: 1,
        userUses: 1,
      };
    }
    const [totalUses, userUses] = await Promise.all([
      this.prisma.couponRedemption.count({ where: { couponId: coupon.id } }),
      customerId
        ? this.prisma.couponRedemption.count({ where: { couponId: coupon.id, customerId } })
        : Promise.resolve(0),
    ]);
    return { ...coupon, totalUses, userUses };
  }
}

function emptyPrice() {
  return priceCart({
    lines: [],
    coupon: null,
    rewardPoints: 0,
    pointValuePaise: 10,
    rewardCapBps: 2000,
    gstBps: 500,
    deliveryChargePaise: 0,
    freeDeliveryAbovePaise: 0,
  });
}
