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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorefrontService = void 0;
const common_1 = require("@nestjs/common");
const promises_1 = require("node:fs/promises");
const node_path_1 = __importDefault(require("node:path"));
const crypto_1 = require("../../common/crypto");
const prisma_service_1 = require("../../prisma/prisma.service");
let StorefrontService = class StorefrontService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async account(user) {
        const customer = await this.prisma.customer.findUnique({
            where: { id: user.customerId || "" },
            include: { addresses: true, rewards: true, referral: true },
        });
        return {
            user: { id: user.id, name: user.name, email: user.email, phone: user.phone, roles: user.roles, language: user.language },
            customer,
        };
    }
    async saveAddress(user, input) {
        if (!user.customerId)
            throw new common_1.NotFoundException("Customer profile was not found.");
        if (input.isDefault)
            await this.prisma.address.updateMany({ where: { customerId: user.customerId }, data: { isDefault: false } });
        return this.prisma.address.create({
            data: { customerId: user.customerId, label: input.label || "Home", ...input, isDefault: input.isDefault ?? false },
        });
    }
    async updateAddress(user, id, input) {
        if (!user.customerId)
            throw new common_1.NotFoundException("Customer profile was not found.");
        const address = await this.prisma.address.findFirst({ where: { id, customerId: user.customerId } });
        if (!address)
            throw new common_1.NotFoundException("Address was not found.");
        if (input.isDefault)
            await this.prisma.address.updateMany({ where: { customerId: user.customerId }, data: { isDefault: false } });
        const data = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
        return this.prisma.address.update({ where: { id }, data });
    }
    async deleteAddress(user, id) {
        const address = await this.prisma.address.findFirst({ where: { id, customerId: user.customerId || "" } });
        if (!address)
            throw new common_1.NotFoundException("Address was not found.");
        await this.prisma.address.delete({ where: { id } });
        return { ok: true };
    }
    async setLanguage(user, language) {
        if (!user.customerId)
            return { language };
        await this.prisma.customer.update({ where: { id: user.customerId }, data: { language } });
        return { language };
    }
    async wishlist(user) {
        const wishlist = await this.prisma.wishlist.findUnique({
            where: { customerId: user.customerId || "" },
            include: { items: { include: { variant: { include: { product: { include: { images: true, seller: true } }, inventory: true } } } } },
        });
        return (wishlist?.items ?? []).map((item) => ({
            variantId: item.variantId,
            title: item.variant.product.title,
            slug: item.variant.product.slug,
            label: item.variant.label,
            pricePaise: item.variant.pricePaise,
            imageUrl: item.variant.product.images[0]?.url ?? null,
            sellerName: item.variant.product.seller.businessName,
            available: (item.variant.inventory?.onHand ?? 0) - (item.variant.inventory?.reserved ?? 0),
        }));
    }
    async toggleWishlist(user, variantId) {
        if (!user.customerId)
            throw new common_1.NotFoundException("Sign in to save items.");
        const wishlist = await this.prisma.wishlist.upsert({
            where: { customerId: user.customerId },
            create: { customerId: user.customerId },
            update: {},
        });
        const existing = await this.prisma.wishlistItem.findUnique({
            where: { wishlistId_variantId: { wishlistId: wishlist.id, variantId } },
        });
        if (existing) {
            await this.prisma.wishlistItem.delete({ where: { id: existing.id } });
            return { saved: false };
        }
        await this.prisma.wishlistItem.create({ data: { wishlistId: wishlist.id, variantId } });
        return { saved: true };
    }
    notifications(user) {
        return this.prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 });
    }
    async readNotification(user, id) {
        await this.prisma.notification.updateMany({ where: { id, userId: user.id }, data: { readAt: new Date() } });
        return { ok: true };
    }
    async programme() {
        const rows = await this.prisma.appSetting.findMany();
        const values = new Map(rows.map((row) => [row.key, row.value]));
        const num = (key) => (typeof values.get(key) === "number" ? values.get(key) : null);
        const pointsPerHundredRupees = num("pointsPerHundredRupees");
        const pointValuePaise = num("pointValuePaise");
        const expiryDays = num("rewardsExpiryDays");
        const enabledFlag = num("rewardsEnabled");
        const now = new Date();
        const activeOffers = await this.prisma.coupon.count({
            where: { active: true, startsAt: { lte: now }, endsAt: { gte: now } },
        });
        return {
            configured: pointsPerHundredRupees !== null && pointValuePaise !== null,
            enabled: enabledFlag === null ? pointsPerHundredRupees !== null : enabledFlag > 0,
            pointsPerHundredRupees,
            pointValuePaise,
            rewardCapBps: num("rewardCapBps"),
            referralPoints: num("referralPoints"),
            expiryDays: expiryDays && expiryDays > 0 ? expiryDays : null,
            activeOffers,
        };
    }
    async wallet(user) {
        if (!user?.customerId)
            throw new common_1.BadRequestException("Reward points belong to a customer account.");
        const account = await this.prisma.rewardAccount.findUnique({ where: { customerId: user.customerId } });
        const [grouped, savings, history] = await Promise.all([
            this.prisma.rewardTransaction.groupBy({
                by: ["type"],
                where: { account: { customerId: user.customerId } },
                _sum: { points: true },
                _count: true,
            }),
            this.prisma.order.aggregate({
                where: {
                    customerId: user.customerId,
                    rewardPaise: { gt: 0 },
                    status: { notIn: ["CANCELLED", "EXPIRED", "PENDING_PAYMENT"] },
                },
                _sum: { rewardPaise: true },
                _count: true,
            }),
            this.prisma.rewardTransaction.findMany({
                where: { account: { customerId: user.customerId } },
                orderBy: { createdAt: "desc" },
                take: 30,
            }),
        ]);
        const sum = (type) => grouped.find((row) => row.type === type)?._sum.points ?? 0;
        const count = (type) => grouped.find((row) => row.type === type)?._count ?? 0;
        return {
            balance: account?.balance ?? 0,
            earned: sum("EARN"),
            redeemed: Math.abs(sum("REDEEM")),
            redemptions: count("REDEEM"),
            savingsPaise: savings._sum.rewardPaise ?? 0,
            history: history.map((row) => ({
                id: row.id,
                type: row.type,
                points: row.points,
                orderId: row.orderId,
                memo: row.memo,
                createdAt: row.createdAt,
            })),
        };
    }
    async referralProgramme() {
        const rows = await this.prisma.appSetting.findMany();
        const values = new Map(rows.map((row) => [row.key, row.value]));
        const num = (key) => (typeof values.get(key) === "number" ? values.get(key) : null);
        const referrerPoints = num("referralPoints");
        const welcomeSetting = num("referralWelcomePoints");
        const enabledFlag = num("rewardsEnabled");
        const message = values.get("referralShareMessage");
        return {
            configured: referrerPoints !== null,
            enabled: enabledFlag === null ? referrerPoints !== null : enabledFlag > 0,
            referrerPoints,
            welcomePoints: welcomeSetting && welcomeSetting > 0 ? welcomeSetting : referrerPoints,
            pointValuePaise: num("pointValuePaise"),
            expiryDays: null,
            limit: null,
            shareMessage: typeof message === "string" && message.trim() ? message : "Join KRACS with my referral link and shop from many sellers in one place.",
        };
    }
    async referralSummary(user) {
        if (!user?.customerId)
            throw new common_1.BadRequestException("Referral links belong to a customer account.");
        const code = await this.prisma.referralCode.findUnique({ where: { customerId: user.customerId } });
        const [rows, earned] = await Promise.all([
            this.prisma.referral.findMany({
                where: { referrerId: user.customerId },
                include: { referred: { include: { user: { select: { name: true } } } } },
                orderBy: { createdAt: "desc" },
            }),
            this.prisma.rewardTransaction.aggregate({
                where: {
                    account: { customerId: user.customerId },
                    type: "EARN",
                    OR: [{ memo: "Referral reward" }, { memo: { startsWith: "referral-referrer:" } }],
                },
                _sum: { points: true },
            }),
        ]);
        return {
            code: code?.code ?? null,
            friends: rows.length,
            successful: rows.filter((row) => row.rewarded).length,
            pointsEarned: earned._sum.points ?? 0,
            history: rows.map((row) => ({
                id: row.id,
                name: privateName(row.referred.user.name),
                createdAt: row.createdAt,
                status: row.rewarded ? "REWARDED" : "PENDING",
            })),
        };
    }
    async marketplace() {
        const [sellers, products, customers] = await Promise.all([
            this.prisma.seller.count({ where: { status: "APPROVED" } }),
            this.prisma.product.count({ where: { deletedAt: null, status: "ACTIVE", seller: { status: "APPROVED" } } }),
            this.prisma.customer.count(),
        ]);
        return { sellers, products, customers };
    }
    async buyLaterProgramme() {
        const rows = await this.prisma.appSetting.findMany({ where: { key: { in: ["buyLaterEnabled", "buyLaterProviderName"] } } });
        const values = new Map(rows.map((row) => [row.key, row.value]));
        const enabled = values.get("buyLaterEnabled");
        const name = values.get("buyLaterProviderName");
        return {
            enabled: typeof enabled === "number" ? enabled > 0 : true,
            providerConnected: false,
            providerName: typeof name === "string" && name.trim() ? name.trim() : null,
            plans: [],
            interest: null,
            fees: null,
            penalties: null,
            checkoutAvailable: false,
        };
    }
    async buyLaterAccount(user) {
        if (!user?.customerId)
            throw new common_1.BadRequestException("Buy Later requests belong to a customer account.");
        const application = await this.prisma.buyLaterApplication.findUnique({ where: { customerId: user.customerId } });
        return {
            emailOnFile: Boolean(user.email),
            application: application ? { id: application.id, status: application.status, createdAt: application.createdAt } : null,
            limitPaise: null,
            availablePaise: null,
            usedPaise: null,
            pendingPaise: null,
            repayments: [],
            checkoutAvailable: false,
        };
    }
    async buyLaterApply(user, consent) {
        if (!user?.customerId)
            throw new common_1.BadRequestException("Buy Later requests belong to a customer account.");
        if (!consent)
            throw new common_1.BadRequestException("Confirm that you understand no spending limit is issued by this request.");
        const programme = await this.buyLaterProgramme();
        if (!programme.enabled)
            throw new common_1.BadRequestException("Buy Later requests are turned off.");
        if (!user.email)
            throw new common_1.BadRequestException("Add an email to your account before sending a Buy Later request.");
        const existing = await this.prisma.buyLaterApplication.findUnique({ where: { customerId: user.customerId } });
        if (existing)
            return { application: existing, alreadySubmitted: true, limitPaise: null };
        const application = await this.prisma.buyLaterApplication.create({
            data: { customerId: user.customerId, status: "AWAITING_PROVIDER", consentAt: new Date() },
        });
        await this.prisma.notification.create({
            data: {
                userId: user.id,
                channel: "IN_APP",
                title: "Buy Later request saved",
                body: "Your request is waiting for a financing provider. KRACS has not approved a spending limit.",
            },
        });
        await this.prisma.auditLog.create({
            data: { actorId: user.id, action: "buy-later.apply", entity: "BuyLaterApplication", entityId: application.id, after: { status: application.status } },
        });
        return { application, alreadySubmitted: false, limitPaise: null };
    }
    async saveUpload(file, folder) {
        const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
        if (!allowed.includes(file.mimetype))
            throw new common_1.NotFoundException("Upload a JPG, PNG, WEBP or PDF.");
        if (file.size > 5 * 1024 * 1024)
            throw new common_1.NotFoundException("Files must be 5 MB or smaller.");
        const dir = node_path_1.default.join(process.cwd(), "uploads", folder);
        await (0, promises_1.mkdir)(dir, { recursive: true });
        const name = `${(0, crypto_1.randomToken)(8)}${node_path_1.default.extname(file.originalname || "").slice(0, 8) || ".bin"}`;
        await (0, promises_1.writeFile)(node_path_1.default.join(dir, name), file.buffer);
        return { url: folder === "public" ? `/uploads/${name}` : `private://${name}`, fileName: file.originalname };
    }
};
exports.StorefrontService = StorefrontService;
exports.StorefrontService = StorefrontService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], StorefrontService);
function privateName(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2)
        return parts[0] || "Friend";
    return `${parts[0]} ${parts[1].slice(0, 1).toUpperCase()}.`;
}
//# sourceMappingURL=storefront.service.js.map