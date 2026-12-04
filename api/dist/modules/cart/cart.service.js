"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CartService = void 0;
const common_1 = require("@nestjs/common");
const pricing_1 = require("../../domain/pricing");
const lines_1 = require("../../commerce/lines");
const settings_1 = require("../../commerce/settings");
const prisma_service_1 = require("../../prisma/prisma.service");
const crypto_1 = require("../../common/crypto");
let CartService = class CartService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async view(input, rewardPoints = 0) {
        const cart = await this.findCart(input);
        if (!cart)
            return (0, lines_1.presentCart)(null, null, emptyPrice());
        return this.price(cart, rewardPoints);
    }
    async add(input, variantId, quantity) {
        const variant = await this.prisma.productVariant.findUnique({
            where: { id: variantId },
            include: { product: { include: { seller: true } }, inventory: true },
        });
        if (!variant || variant.product.status === "ARCHIVED" || variant.product.deletedAt) {
            throw new common_1.NotFoundException("That product is no longer available.");
        }
        if (variant.product.seller.status !== "APPROVED" || variant.product.status !== "ACTIVE") {
            throw new common_1.BadRequestException("That product cannot be added right now.");
        }
        const available = (variant.inventory?.onHand ?? 0) - (variant.inventory?.reserved ?? 0);
        if (available < 1)
            throw new common_1.BadRequestException("That item is out of stock.");
        const cart = await this.ensureCart(input);
        const existing = await this.prisma.cartItem.findUnique({
            where: { cartId_variantId: { cartId: cart.id, variantId } },
        });
        const nextQty = Math.min(10, (existing?.quantity ?? 0) + quantity);
        if (nextQty > available)
            throw new common_1.BadRequestException(`Only ${available} left in stock.`);
        await this.prisma.cartItem.upsert({
            where: { cartId_variantId: { cartId: cart.id, variantId } },
            create: { cartId: cart.id, variantId, quantity: nextQty, savedForLater: false },
            update: { quantity: nextQty, savedForLater: false },
        });
        return { ...(await this.view(input)), guestToken: cart.guestToken };
    }
    async updateQty(input, itemId, quantity) {
        const cart = await this.findCart(input);
        const item = cart?.items.find((entry) => entry.id === itemId);
        if (!item)
            throw new common_1.NotFoundException("That cart item was not found.");
        const available = (item.variant.inventory?.onHand ?? 0) - (item.variant.inventory?.reserved ?? 0);
        if (quantity > available)
            throw new common_1.BadRequestException(`Only ${available} left in stock.`);
        await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
        return this.view(input);
    }
    async remove(input, itemId) {
        const cart = await this.findCart(input);
        const item = cart?.items.find((entry) => entry.id === itemId);
        if (!item)
            throw new common_1.NotFoundException("That cart item was not found.");
        await this.prisma.cartItem.delete({ where: { id: itemId } });
        return this.view(input);
    }
    async saveForLater(input, itemId, saved) {
        const cart = await this.findCart(input);
        if (!cart?.items.some((entry) => entry.id === itemId))
            throw new common_1.NotFoundException("That cart item was not found.");
        await this.prisma.cartItem.update({ where: { id: itemId }, data: { savedForLater: saved } });
        return this.view(input);
    }
    async applyCoupon(input, code) {
        const cart = await this.ensureCart(input);
        await this.prisma.cart.update({ where: { id: cart.id }, data: { couponCode: code.toUpperCase() } });
        return this.view(input);
    }
    async clearCoupon(input) {
        const cart = await this.findCart(input);
        if (cart)
            await this.prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
        return this.view(input);
    }
    async mergeGuest(customerId, guestToken) {
        if (!guestToken)
            return;
        const guest = await this.prisma.cart.findUnique({ where: { guestToken }, include: { items: true } });
        if (!guest)
            return;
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
    async ensureCart(input) {
        if (input.customerId) {
            return this.prisma.cart.upsert({
                where: { customerId: input.customerId },
                create: { customerId: input.customerId },
                update: {},
            });
        }
        const token = input.guestToken || (0, crypto_1.randomToken)(16);
        return this.prisma.cart.upsert({
            where: { guestToken: token },
            create: { guestToken: token },
            update: {},
        });
    }
    findCart(input) {
        if (input.customerId)
            return (0, lines_1.loadCart)(this.prisma, { customerId: input.customerId });
        if (input.guestToken)
            return (0, lines_1.loadCart)(this.prisma, { guestToken: input.guestToken });
        return Promise.resolve(null);
    }
    async price(cart, rewardPoints) {
        const settings = await (0, settings_1.loadSettings)(this.prisma);
        const rule = await (0, settings_1.deliveryRuleFor)(this.prisma);
        const lines = await (0, lines_1.toPriceLines)(this.prisma, cart.items);
        const coupon = cart.couponCode ? await this.couponRule(cart.couponCode, cart.customerId) : null;
        const priced = (0, pricing_1.priceCart)({
            lines,
            coupon,
            rewardPoints,
            pointValuePaise: settings.pointValuePaise,
            rewardCapBps: settings.rewardCapBps,
            gstBps: settings.gstBps,
            deliveryChargePaise: rule?.chargePaise ?? 4900,
            freeDeliveryAbovePaise: rule?.freeAbovePaise ?? 49900,
        });
        return (0, lines_1.presentCart)(cart.id, cart.couponCode, priced);
    }
    async couponRule(code, customerId) {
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
};
exports.CartService = CartService;
exports.CartService = CartService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CartService);
function emptyPrice() {
    return (0, pricing_1.priceCart)({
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
//# sourceMappingURL=cart.service.js.map