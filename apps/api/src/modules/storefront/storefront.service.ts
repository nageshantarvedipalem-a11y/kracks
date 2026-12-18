import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AuthUser } from "../../common/auth-user";
import { randomToken } from "../../common/crypto";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class StorefrontService {
  constructor(private readonly prisma: PrismaService) {}

  async account(user: AuthUser) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: user.customerId || "" },
      include: { addresses: true, rewards: true, referral: true },
    });
    return {
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, roles: user.roles, language: user.language },
      customer,
    };
  }

  async saveAddress(user: AuthUser, input: {
    label?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
    isDefault?: boolean;
  }) {
    if (!user.customerId) throw new NotFoundException("Customer profile was not found.");
    if (input.isDefault) await this.prisma.address.updateMany({ where: { customerId: user.customerId }, data: { isDefault: false } });
    return this.prisma.address.create({
      data: { customerId: user.customerId, label: input.label || "Home", ...input, isDefault: input.isDefault ?? false },
    });
  }

  async updateAddress(user: AuthUser, id: string, input: {
    label?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
    isDefault?: boolean;
  }) {
    if (!user.customerId) throw new NotFoundException("Customer profile was not found.");
    const address = await this.prisma.address.findFirst({ where: { id, customerId: user.customerId } });
    if (!address) throw new NotFoundException("Address was not found.");
    if (input.isDefault) await this.prisma.address.updateMany({ where: { customerId: user.customerId }, data: { isDefault: false } });
    const data = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
    return this.prisma.address.update({ where: { id }, data });
  }

  async deleteAddress(user: AuthUser, id: string) {
    const address = await this.prisma.address.findFirst({ where: { id, customerId: user.customerId || "" } });
    if (!address) throw new NotFoundException("Address was not found.");
    await this.prisma.address.delete({ where: { id } });
    return { ok: true };
  }

  async setLanguage(user: AuthUser, language: string) {
    if (!user.customerId) return { language };
    await this.prisma.customer.update({ where: { id: user.customerId }, data: { language } });
    return { language };
  }

  async wishlist(user: AuthUser) {
    const wishlist = await this.prisma.wishlist.findUnique({
      where: { customerId: user.customerId || "" },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: { include: { images: { orderBy: { sort: "asc" }, take: 1 }, seller: true, category: true, brand: true } },
                inventory: true,
              },
            },
          },
        },
      },
    });
    // The wishlist page shows a full product card, so it needs the same fields as a catalogue card.
    return (wishlist?.items ?? []).map((item) => ({
      variantId: item.variantId,
      title: item.variant.product.title,
      slug: item.variant.product.slug,
      label: item.variant.label,
      pricePaise: item.variant.pricePaise,
      mrpPaise: item.variant.mrpPaise,
      imageUrl: item.variant.product.images[0]?.url ?? null,
      sellerName: item.variant.product.seller.businessName,
      categorySlug: item.variant.product.category.slug,
      brand: item.variant.product.brand?.name ?? null,
      available: (item.variant.inventory?.onHand ?? 0) - (item.variant.inventory?.reserved ?? 0),
    }));
  }

  async toggleWishlist(user: AuthUser, variantId: string) {
    if (!user.customerId) throw new NotFoundException("Sign in to save items.");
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

  notifications(user: AuthUser) {
    return this.prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 });
  }

  async readNotification(user: AuthUser, id: string) {
    await this.prisma.notification.updateMany({ where: { id, userId: user.id }, data: { readAt: new Date() } });
    return { ok: true };
  }

  async programme() {
    const rows = await this.prisma.appSetting.findMany();
    const values = new Map(rows.map((row) => [row.key, row.value]));
    const num = (key: string) => (typeof values.get(key) === "number" ? (values.get(key) as number) : null);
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

  async wallet(user: AuthUser) {
    if (!user?.customerId) throw new BadRequestException("Reward points belong to a customer account.");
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
    const sum = (type: string) => grouped.find((row) => row.type === type)?._sum.points ?? 0;
    const count = (type: string) => grouped.find((row) => row.type === type)?._count ?? 0;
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
    const num = (key: string) => (typeof values.get(key) === "number" ? (values.get(key) as number) : null);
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

  async referralSummary(user: AuthUser) {
    if (!user?.customerId) throw new BadRequestException("Referral links belong to a customer account.");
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

  async buyLaterAccount(user: AuthUser) {
    if (!user?.customerId) throw new BadRequestException("Buy Later requests belong to a customer account.");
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

  async buyLaterApply(user: AuthUser, consent: boolean) {
    if (!user?.customerId) throw new BadRequestException("Buy Later requests belong to a customer account.");
    if (!consent) throw new BadRequestException("Confirm that you understand no spending limit is issued by this request.");
    const programme = await this.buyLaterProgramme();
    if (!programme.enabled) throw new BadRequestException("Buy Later requests are turned off.");
    if (!user.email) throw new BadRequestException("Add an email to your account before sending a Buy Later request.");
    const existing = await this.prisma.buyLaterApplication.findUnique({ where: { customerId: user.customerId } });
    if (existing) return { application: existing, alreadySubmitted: true, limitPaise: null };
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

  async saveUpload(file: Express.Multer.File, folder: "public" | "private") {
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.mimetype)) throw new NotFoundException("Upload a JPG, PNG, WEBP or PDF.");
    if (file.size > 5 * 1024 * 1024) throw new NotFoundException("Files must be 5 MB or smaller.");
    const dir = path.join(process.cwd(), "uploads", folder);
    await mkdir(dir, { recursive: true });
    const name = `${randomToken(8)}${path.extname(file.originalname || "").slice(0, 8) || ".bin"}`;
    await writeFile(path.join(dir, name), file.buffer);
    return { url: folder === "public" ? `/uploads/${name}` : `private://${name}`, fileName: file.originalname };
  }
}

function privateName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || "Friend";
  return `${parts[0]} ${parts[1]!.slice(0, 1).toUpperCase()}.`;
}
