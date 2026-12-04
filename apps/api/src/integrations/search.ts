import { Injectable, Logger } from "@nestjs/common";
import { MeiliSearch } from "meilisearch";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class SearchIndex {
  private readonly logger = new Logger(SearchIndex.name);
  private client: MeiliSearch | null = null;

  constructor(private readonly prisma: PrismaService) {
    if (process.env.MEILI_HOST) {
      this.client = new MeiliSearch({
        host: process.env.MEILI_HOST,
        apiKey: process.env.MEILI_API_KEY || undefined,
      });
    }
  }

  async syncProduct(productId: string) {
    if (!this.client) return;
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { seller: true, category: true, brand: true, variants: { include: { inventory: true } }, images: true },
    });
    const index = this.client.index("products");
    if (!product || product.deletedAt || product.status !== "ACTIVE" || product.seller.status !== "APPROVED") {
      await index.deleteDocument(productId).catch(() => undefined);
      return;
    }
    const prices = product.variants.map((variant) => variant.pricePaise);
    const inStock = product.variants.some((variant) => (variant.inventory?.onHand ?? 0) - (variant.inventory?.reserved ?? 0) > 0);
    await index.addDocuments([
      {
        id: product.id,
        title: product.title,
        description: product.description,
        brand: product.brand?.name ?? "",
        category: product.category.name,
        categorySlug: product.category.slug,
        seller: product.seller.businessName,
        sellerId: product.sellerId,
        price: Math.min(...prices),
        inStock,
        slug: product.slug,
        image: product.images[0]?.url ?? null,
        sales: product.salesCount,
        createdAt: product.createdAt.getTime(),
      },
    ]);
  }

  async ensureSettings() {
    if (!this.client) return;
    try {
      const index = this.client.index("products");
      await index.updateSettings({
        searchableAttributes: ["title", "brand", "category", "description", "seller"],
        filterableAttributes: ["categorySlug", "brand", "price", "inStock", "sellerId"],
        sortableAttributes: ["price", "sales", "createdAt"],
      });
    } catch (error) {
      this.logger.warn(`Meilisearch is not ready: ${error instanceof Error ? error.message : "unknown"}`);
      this.client = null;
    }
  }

  async search(query: string, filters: string[], sort?: string, limit = 24, offset = 0) {
    if (!this.client) return null;
    try {
      const result = await this.client.index("products").search(query, {
        filter: filters.length ? filters : undefined,
        sort: sort ? [sort] : undefined,
        limit,
        offset,
      });
      return result.hits as Array<{ id: string }>;
    } catch (error) {
      this.logger.warn(`Search fell back to the database: ${error instanceof Error ? error.message : "unknown"}`);
      return null;
    }
  }

  async suggest(query: string) {
    const hits = await this.search(query, [], undefined, 6, 0);
    return hits;
  }
}
