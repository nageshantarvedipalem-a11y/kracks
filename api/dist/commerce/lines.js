"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadCart = loadCart;
exports.toPriceLines = toPriceLines;
exports.presentCart = presentCart;
const settings_1 = require("./settings");
const include = {
    items: {
        include: {
            variant: {
                include: {
                    inventory: true,
                    product: {
                        include: {
                            seller: true,
                            category: true,
                            images: { orderBy: { sort: "asc" }, take: 1 },
                        },
                    },
                },
            },
        },
    },
};
async function loadCart(prisma, where) {
    return prisma.cart.findFirst({
        where: where.customerId ? { customerId: where.customerId } : { guestToken: where.guestToken },
        include,
    });
}
async function toPriceLines(prisma, items) {
    const settings = await (0, settings_1.loadSettings)(prisma);
    return items.map((item) => {
        const product = item.variant.product;
        const rate = product.seller.commissionRateBps ?? product.category.commissionRateBps ?? settings.defaultCommissionBps;
        return {
            cartItemId: item.id,
            variantId: item.variant.id,
            sellerId: product.sellerId,
            sellerName: product.seller.businessName,
            sellerStatus: product.seller.status,
            productStatus: product.status,
            title: product.title,
            slug: product.slug,
            sku: item.variant.sku,
            variantLabel: item.variant.label,
            imageUrl: product.images[0]?.url ?? null,
            quantity: item.quantity,
            unitPricePaise: item.variant.pricePaise,
            mrpPaise: item.variant.mrpPaise,
            available: (item.variant.inventory?.onHand ?? 0) - (item.variant.inventory?.reserved ?? 0),
            commissionRateBps: rate,
            categoryId: product.categoryId,
            savedForLater: item.savedForLater,
        };
    });
}
function presentCart(cartId, couponCode, priced) {
    return {
        id: cartId,
        couponCode,
        couponMessage: priced.couponMessage,
        subtotalPaise: priced.subtotalPaise,
        discountPaise: priced.discountPaise,
        deliveryPaise: priced.deliveryPaise,
        taxPaise: priced.taxPaise,
        rewardPaise: priced.rewardPaise,
        grandTotalPaise: priced.grandTotalPaise,
        saved: priced.saved.map(presentLine),
        groups: priced.groups.map((group) => ({
            sellerId: group.sellerId,
            sellerName: group.sellerName,
            subtotalPaise: group.subtotalPaise,
            deliveryPaise: group.deliveryPaise,
            items: group.items.map(presentLine),
        })),
    };
}
function presentLine(line) {
    return {
        id: line.cartItemId,
        variantId: line.variantId,
        productSlug: line.slug,
        title: line.title,
        variantLabel: line.variantLabel,
        imageUrl: line.imageUrl,
        quantity: line.quantity,
        unitPricePaise: line.unitPricePaise,
        mrpPaise: line.mrpPaise,
        lineTotalPaise: line.lineTotalPaise,
        available: line.available,
        savedForLater: line.savedForLater,
        issue: line.issue,
    };
}
//# sourceMappingURL=lines.js.map