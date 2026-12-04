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
var SearchIndex_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SearchIndex = void 0;
const common_1 = require("@nestjs/common");
const meilisearch_1 = require("meilisearch");
const prisma_service_1 = require("../prisma/prisma.service");
let SearchIndex = SearchIndex_1 = class SearchIndex {
    prisma;
    logger = new common_1.Logger(SearchIndex_1.name);
    client = null;
    constructor(prisma) {
        this.prisma = prisma;
        if (process.env.MEILI_HOST) {
            this.client = new meilisearch_1.MeiliSearch({
                host: process.env.MEILI_HOST,
                apiKey: process.env.MEILI_API_KEY || undefined,
            });
        }
    }
    async syncProduct(productId) {
        if (!this.client)
            return;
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
        if (!this.client)
            return;
        try {
            const index = this.client.index("products");
            await index.updateSettings({
                searchableAttributes: ["title", "brand", "category", "description", "seller"],
                filterableAttributes: ["categorySlug", "brand", "price", "inStock", "sellerId"],
                sortableAttributes: ["price", "sales", "createdAt"],
            });
        }
        catch (error) {
            this.logger.warn(`Meilisearch is not ready: ${error instanceof Error ? error.message : "unknown"}`);
            this.client = null;
        }
    }
    async search(query, filters, sort, limit = 24, offset = 0) {
        if (!this.client)
            return null;
        try {
            const result = await this.client.index("products").search(query, {
                filter: filters.length ? filters : undefined,
                sort: sort ? [sort] : undefined,
                limit,
                offset,
            });
            return result.hits;
        }
        catch (error) {
            this.logger.warn(`Search fell back to the database: ${error instanceof Error ? error.message : "unknown"}`);
            return null;
        }
    }
    async suggest(query) {
        const hits = await this.search(query, [], undefined, 6, 0);
        return hits;
    }
};
exports.SearchIndex = SearchIndex;
exports.SearchIndex = SearchIndex = SearchIndex_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SearchIndex);
//# sourceMappingURL=search.js.map