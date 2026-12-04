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
exports.CatalogService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const search_1 = require("../../integrations/search");
let CatalogService = class CatalogService {
    prisma;
    search;
    homeCache = null;
    constructor(prisma, search) {
        this.prisma = prisma;
        this.search = search;
    }
    async home() {
        if (this.homeCache && Date.now() - this.homeCache.at < 20_000)
            return this.homeCache.data;
        const [banners, categories, fresh, popular] = await Promise.all([
            this.prisma.banner.findMany({ where: { active: true }, orderBy: { sort: "asc" } }),
            this.prisma.category.findMany({ where: { deletedAt: null, parentId: null }, orderBy: { name: "asc" } }),
            this.products({ sort: "new", take: 8 }),
            this.products({ sort: "popular", take: 8 }),
        ]);
        const data = { banners, categories, fresh: fresh.items, popular: popular.items };
        this.homeCache = { at: Date.now(), data };
        return data;
    }
    categories() {
        return this.prisma.category.findMany({
            where: { deletedAt: null },
            orderBy: { name: "asc" },
            include: { children: { where: { deletedAt: null } } },
        });
    }
    async products(query) {
        const page = query.page ?? 1;
        const take = query.take ?? 12;
        const where = {
            deletedAt: null,
            status: "ACTIVE",
            seller: { status: "APPROVED" },
        };
        if (query.category)
            where.category = { slug: query.category };
        if (query.q) {
            const hits = await this.search.search(query.q, query.category ? [`categorySlug = "${query.category}"`] : []);
            if (hits)
                where.id = { in: hits.map((hit) => hit.id) };
            else {
                where.OR = [
                    { title: { contains: query.q } },
                    { description: { contains: query.q } },
                    { brand: { name: { contains: query.q } } },
                ];
            }
        }
        if (query.min || query.max) {
            where.variants = {
                some: {
                    pricePaise: {
                        gte: query.min,
                        lte: query.max,
                    },
                },
            };
        }
        const orderBy = query.sort === "popular" ? { salesCount: "desc" } : { createdAt: "desc" };
        const [rows, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                orderBy,
                skip: (page - 1) * take,
                take,
                include: productInclude,
            }),
            this.prisma.product.count({ where }),
        ]);
        return { items: rows.map(toCard), total, page, pages: Math.max(1, Math.ceil(total / take)) };
    }
    async suggest(q) {
        const hits = await this.search.suggest(q);
        if (hits?.length) {
            const products = await this.prisma.product.findMany({
                where: { id: { in: hits.map((hit) => hit.id) } },
                include: productInclude,
            });
            return products.map(toCard);
        }
        const rows = await this.prisma.product.findMany({
            where: { status: "ACTIVE", deletedAt: null, seller: { status: "APPROVED" }, title: { contains: q } },
            take: 6,
            include: productInclude,
        });
        return rows.map(toCard);
    }
    async bySlug(slug) {
        const product = await this.prisma.product.findFirst({
            where: { slug, deletedAt: null, status: "ACTIVE", seller: { status: "APPROVED" } },
            include: {
                ...productInclude,
                images: { orderBy: { sort: "asc" } },
                variants: { include: { inventory: true }, orderBy: { pricePaise: "asc" } },
            },
        });
        if (!product)
            throw new common_1.NotFoundException("We could not find that product.");
        const [summary, similar] = await Promise.all([
            this.prisma.review.aggregate({ where: { productId: product.id }, _avg: { rating: true }, _count: true }),
            this.prisma.product.findMany({
                where: {
                    categoryId: product.categoryId,
                    id: { not: product.id },
                    status: "ACTIVE",
                    deletedAt: null,
                    seller: { status: "APPROVED" },
                },
                take: 4,
                include: productInclude,
            }),
        ]);
        const reviews = await this.prisma.review.findMany({
            where: { productId: product.id },
            orderBy: { createdAt: "desc" },
            take: 8,
            include: { customer: { include: { user: true } } },
        });
        return {
            id: product.id,
            title: product.title,
            slug: product.slug,
            description: product.description,
            category: { name: product.category.name, slug: product.category.slug },
            brand: product.brand?.name ?? null,
            seller: { name: product.seller.businessName, slug: product.seller.slug },
            images: product.images,
            rating: summary._avg.rating,
            reviewCount: summary._count,
            variants: product.variants.map((variant) => ({
                id: variant.id,
                sku: variant.sku,
                label: variant.label,
                pricePaise: variant.pricePaise,
                mrpPaise: variant.mrpPaise,
                available: (variant.inventory?.onHand ?? 0) - (variant.inventory?.reserved ?? 0),
            })),
            reviews: reviews.map((review) => ({
                id: review.id,
                rating: review.rating,
                body: review.body,
                author: review.customer.user.name,
                createdAt: review.createdAt,
            })),
            similar: similar.map(toCard),
        };
    }
    async delivery(pincode) {
        if (!/^\d{6}$/.test(pincode))
            throw new common_1.BadRequestException("Enter a 6 digit Indian pincode.");
        const exact = await this.prisma.deliveryRule.findUnique({ where: { pincode } });
        const rule = exact ?? (await this.prisma.deliveryRule.findUnique({ where: { pincode: "*" } }));
        if (!rule?.serviceable) {
            return { pincode, serviceable: false, chargePaise: null, freeAbovePaise: null, codAllowed: false, message: "We do not deliver to this pincode yet." };
        }
        return {
            pincode,
            serviceable: true,
            chargePaise: rule.chargePaise,
            freeAbovePaise: rule.freeAbovePaise,
            codAllowed: rule.codAllowed,
            message: "Delivery is available to this pincode. No delivery time is published for this route.",
        };
    }
};
exports.CatalogService = CatalogService;
exports.CatalogService = CatalogService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        search_1.SearchIndex])
], CatalogService);
const productInclude = {
    seller: true,
    category: true,
    brand: true,
    images: { orderBy: { sort: "asc" }, take: 1 },
    variants: { include: { inventory: true }, orderBy: { pricePaise: "asc" }, take: 1 },
};
function toCard(product) {
    const variant = product.variants[0];
    const available = (variant?.inventory?.onHand ?? 0) - (variant?.inventory?.reserved ?? 0);
    return {
        id: product.id,
        title: product.title,
        slug: product.slug,
        imageUrl: product.images[0]?.url ?? null,
        pricePaise: variant?.pricePaise ?? 0,
        mrpPaise: variant?.mrpPaise ?? 0,
        variantId: variant?.id ?? null,
        sellerName: product.seller.businessName,
        sellerSlug: product.seller.slug,
        categorySlug: product.category.slug,
        brand: product.brand?.name ?? null,
        rating: null,
        inStock: available > 0,
    };
}
//# sourceMappingURL=catalog.service.js.map