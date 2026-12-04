import type { PriceLineInput } from "../domain/pricing";
import { PrismaService } from "../prisma/prisma.service";
import { loadSettings } from "./settings";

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
              images: { orderBy: { sort: "asc" as const }, take: 1 },
            },
          },
        },
      },
    },
  },
};

export async function loadCart(prisma: PrismaService, where: { customerId?: string; guestToken?: string }) {
  return prisma.cart.findFirst({
    where: where.customerId ? { customerId: where.customerId } : { guestToken: where.guestToken },
    include,
  });
}

export async function toPriceLines(
  prisma: PrismaService,
  items: Array<{
    id: string;
    quantity: number;
    savedForLater: boolean;
    variant: {
      id: string;
      sku: string;
      label: string;
      pricePaise: number;
      mrpPaise: number;
      inventory: { onHand: number; reserved: number } | null;
      product: {
        title: string;
        slug: string;
        status: string;
        categoryId: string;
        sellerId: string;
        seller: { businessName: string; status: string; commissionRateBps: number | null };
        category: { commissionRateBps: number | null };
        images: Array<{ url: string }>;
      };
    };
  }>,
): Promise<PriceLineInput[]> {
  const settings = await loadSettings(prisma);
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

export function presentCart(
  cartId: string | null,
  couponCode: string | null,
  priced: import("../domain/pricing").CartPricing,
) {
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

function presentLine(line: import("../domain/pricing").PricedLine) {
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
