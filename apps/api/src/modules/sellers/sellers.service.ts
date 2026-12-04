import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../../common/auth-user";
import { decryptSecret, encryptSecret, maskAccount } from "../../common/crypto";
import { slugify } from "../../common/slug";
import { PrismaService } from "../../prisma/prisma.service";
import { SearchIndex } from "../../integrations/search";

@Injectable()
export class SellersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly search: SearchIndex,
  ) {}

  private sellerId(user: AuthUser) {
    if (!user.sellerId) throw new ForbiddenException("A seller profile is required.");
    return user.sellerId;
  }

  async overview(user: AuthUser, from?: string, to?: string) {
    const sellerId = this.sellerId(user);
    const window = this.window(from, to);
    const previous = this.previousWindow(window.from, window.to);
    const [seller, orders, previousOrders, products, lowStock, earnings, reviews] = await Promise.all([
      this.prisma.seller.findUniqueOrThrow({ where: { id: sellerId }, include: { user: { select: { name: true } } } }),
      this.prisma.sellerOrder.findMany({
        where: { sellerId, createdAt: { gte: window.from, lte: window.to } },
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          earnings: true,
          order: { include: { customer: { include: { user: { select: { name: true } } } }, payments: { select: { status: true } } } },
        },
      }),
      this.prisma.sellerOrder.findMany({
        where: { sellerId, createdAt: { gte: previous.from, lte: previous.to } },
        include: { earnings: true },
      }),
      this.prisma.product.findMany({
        where: { sellerId, deletedAt: null },
        include: { images: { orderBy: { sort: "asc" }, take: 1 }, variants: { include: { inventory: true } } },
      }),
      this.prisma.inventory.findMany({
        where: { variant: { product: { sellerId, deletedAt: null } } },
        include: { variant: { include: { product: true } } },
      }),
      this.prisma.sellerEarning.groupBy({ by: ["status"], where: { sellerId }, _sum: { amountPaise: true } }),
      this.prisma.review.findMany({
        where: { productId: { in: (await this.prisma.product.findMany({ where: { sellerId }, select: { id: true } })).map((row) => row.id) } },
        select: { rating: true },
      }),
    ]);
    const counted = (rows: { status: string; subtotalPaise: number; earnings?: { amountPaise: number; status: string }[] }[]) => rows.filter((order) => !["CANCELLED", "REJECTED_BY_SELLER", "PENDING_PAYMENT"].includes(order.status));
    const salesOf = (rows: { status: string; subtotalPaise: number }[]) => counted(rows).reduce((sum, order) => sum + order.subtotalPaise, 0);
    const earningsOf = (rows: { earnings?: { amountPaise: number; status: string }[] }[]) => rows.reduce((sum, order) => sum + (order.earnings || []).filter((row) => row.status !== "REVERSED").reduce((inner, row) => inner + row.amountPaise, 0), 0);
    const earning = (status: string) => earnings.find((row) => row.status === status)?._sum.amountPaise || 0;
    const ratingCount = reviews.length;
    const ratingAverage = ratingCount ? Math.round((reviews.reduce((sum, row) => sum + row.rating, 0) / ratingCount) * 10) / 10 : null;
    const distribution = [1, 2, 3, 4, 5].map((score) => ({ score, count: reviews.filter((row) => row.rating === score).length }));
    const productBySku = new Map(products.flatMap((product) => product.variants.map((variant) => [variant.sku, product])));
    const top = new Map<string, { id: string; title: string; imageUrl: string | null; units: number; revenuePaise: number; pricePaise: number; available: number }>();
    for (const order of orders.filter((row) => !["CANCELLED", "REJECTED_BY_SELLER", "PENDING_PAYMENT"].includes(row.status))) {
      for (const item of order.items) {
        const product = productBySku.get(item.sku);
        const key = product?.id || item.sku;
        const current = top.get(key) ?? {
          id: key,
          title: product?.title || item.title,
          imageUrl: product?.images[0]?.url || null,
          units: 0,
          revenuePaise: 0,
          pricePaise: product?.variants[0]?.pricePaise || item.unitPricePaise,
          available: product?.variants.reduce((sum, variant) => sum + ((variant.inventory?.onHand || 0) - (variant.inventory?.reserved || 0)), 0) || 0,
        };
        current.units += item.quantity;
        current.revenuePaise += item.unitPricePaise * item.quantity - item.discountPaise;
        top.set(key, current);
      }
    }
    const delivered = orders.filter((order) => order.status === "DELIVERED").length;
    const returned = orders.filter((order) => ["RETURNED", "REFUNDED", "RETURN_REQUESTED", "RETURN_APPROVED"].includes(order.status)).length;
    const closed = orders.filter((order) => ["DELIVERED", "CANCELLED", "REJECTED_BY_SELLER", "RETURNED", "REFUNDED"].includes(order.status)).length;
    return {
      businessName: seller.businessName,
      vendorName: seller.user.name,
      status: seller.status,
      commissionRateBps: seller.commissionRateBps,
      openOrders: orders.filter((order) => ["PLACED", "ACCEPTED", "PACKED"].includes(order.status)).length,
      orders: orders.length,
      previousOrders: previousOrders.length,
      salesPaise: salesOf(orders),
      previousSalesPaise: salesOf(previousOrders),
      netEarningsPaise: earningsOf(orders),
      previousNetEarningsPaise: earningsOf(previousOrders),
      pendingEarningsPaise: earning("PENDING"),
      availableEarningsPaise: earning("AVAILABLE"),
      paidEarningsPaise: earning("PAID") + earning("IN_PAYOUT"),
      commissionPaise: orders.reduce((sum, order) => sum + order.items.reduce((inner, item) => inner + item.commissionAmountPaise, 0), 0),
      products: products.length,
      activeProducts: products.filter((product) => product.status === "ACTIVE").length,
      pendingProducts: products.filter((product) => product.status === "PENDING_REVIEW").length,
      rating: { average: ratingAverage, count: ratingCount, distribution },
      lowStock: lowStock
        .filter((row) => row.onHand - row.reserved <= row.lowStockThreshold)
        .map((row) => ({ sku: row.variant.sku, title: row.variant.product.title, available: row.onHand - row.reserved })),
      earnings,
      series: this.series(window.from, window.to, orders),
      statuses: this.statusBuckets(orders),
      recent: orders.slice(0, 8).map((order) => ({
        id: order.id,
        number: order.order.number,
        customer: order.order.customer.user.name,
        product: order.items.map((item) => item.title).join(", ") || "Items",
        quantity: order.items.reduce((sum, item) => sum + item.quantity, 0),
        amountPaise: order.subtotalPaise,
        payment: order.order.payments[0]?.status || "NONE",
        status: order.status,
        createdAt: order.createdAt,
      })),
      topProducts: [...top.values()].sort((left, right) => right.units - left.units).slice(0, 5),
      performance: {
        fulfilmentRate: closed ? Math.round((delivered / closed) * 1000) / 10 : null,
        returnRate: delivered + returned ? Math.round((returned / (delivered + returned)) * 1000) / 10 : null,
        onTimeRate: null,
        onTimeDetail: "On-time delivery is not calculated. KRACS does not store a promised delivery time.",
      },
    };
  }

  reviews(user: AuthUser) {
    const sellerId = this.sellerId(user);
    return this.prisma.product.findMany({ where: { sellerId }, select: { id: true } }).then((products) => this.prisma.review.findMany({
      where: { productId: { in: products.map((product) => product.id) } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { orderItem: { select: { title: true } } },
    }));
  }

  coupons(user: AuthUser) {
    return this.prisma.coupon.findMany({ where: { sellerId: this.sellerId(user) }, orderBy: { createdAt: "desc" } });
  }

  async createCoupon(user: AuthUser, input: { code: string; type: "PERCENT" | "FLAT"; value: number; minOrderPaise: number; maxDiscountPaise?: number; perUserLimit: number; usageLimit?: number; startsAt: string; endsAt: string }) {
    if (user.sellerStatus !== "APPROVED") throw new ForbiddenException("Offers can be created after approval.");
    if (input.type === "PERCENT" && input.value > 100) throw new BadRequestException("A percentage offer cannot be more than 100.");
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || startsAt > endsAt) throw new BadRequestException("Enter a valid offer period.");
    return this.prisma.coupon.create({
      data: {
        code: input.code.trim().toUpperCase(),
        type: input.type,
        value: input.value,
        minOrderPaise: input.minOrderPaise,
        maxDiscountPaise: input.maxDiscountPaise,
        perUserLimit: input.perUserLimit,
        usageLimit: input.usageLimit,
        sellerId: this.sellerId(user),
        startsAt,
        endsAt,
      },
    });
  }

  async salesCsv(user: AuthUser) {
    const sellerId = this.sellerId(user);
    const orders = await this.prisma.sellerOrder.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      include: { items: true, order: { select: { number: true } } },
    });
    const lines = ["order,date,status,item,quantity,amount_paise"];
    for (const order of orders) {
      for (const item of order.items) {
        lines.push([order.order.number, order.createdAt.toISOString(), order.status, `"${item.title.replaceAll("\"", "\"\"")}"`, item.quantity, item.unitPricePaise * item.quantity - item.discountPaise].join(","));
      }
    }
    return lines.join("\n");
  }

  async updateProfile(user: AuthUser, description: string) {
    if (description.length > 2000) throw new BadRequestException("The description is too long.");
    await this.prisma.seller.update({ where: { id: this.sellerId(user) }, data: { description } });
    return this.profile(user);
  }

  private window(from?: string, to?: string) {
    const end = to ? this.parseDay(to, true) : this.parseDay(this.istDate(new Date()), true);
    const start = from ? this.parseDay(from, false) : new Date(end.getTime() - 29 * 86400000);
    if (start > end) throw new BadRequestException("The start date must be before the end date.");
    return { from: start, to: end };
  }

  private previousWindow(from: Date, to: Date) {
    const length = to.getTime() - from.getTime();
    return { from: new Date(from.getTime() - length - 1), to: new Date(from.getTime() - 1) };
  }

  private parseDay(value: string, end: boolean) {
    const day = value.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new BadRequestException("Enter a valid date.");
    const date = new Date(`${day}T${end ? "23:59:59.999" : "00:00:00.000"}+05:30`);
    if (Number.isNaN(date.getTime())) throw new BadRequestException("Enter a valid date.");
    return date;
  }

  private istDate(date: Date) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
  }

  private series(from: Date, to: Date, rows: { createdAt: Date; subtotalPaise: number; status: string; earnings: { amountPaise: number; status: string }[] }[]) {
    const days: { date: string; revenuePaise: number; orders: number; earningsPaise: number }[] = [];
    const cursor = new Date(from);
    while (cursor <= to && days.length < 370) {
      days.push({ date: this.istDate(cursor), revenuePaise: 0, orders: 0, earningsPaise: 0 });
      cursor.setTime(cursor.getTime() + 86400000);
    }
    const index = new Map(days.map((day, position) => [day.date, position]));
    for (const row of rows) {
      const slot = index.get(this.istDate(row.createdAt));
      if (slot === undefined) continue;
      days[slot].orders += 1;
      if (!["CANCELLED", "REJECTED_BY_SELLER", "PENDING_PAYMENT"].includes(row.status)) days[slot].revenuePaise += row.subtotalPaise;
      days[slot].earningsPaise += row.earnings.filter((earning) => earning.status !== "REVERSED").reduce((sum, earning) => sum + earning.amountPaise, 0);
    }
    return days;
  }

  private statusBuckets(rows: { status: string }[]) {
    const buckets = [
      { key: "delivered", label: "Delivered", count: 0 },
      { key: "processing", label: "Processing", count: 0 },
      { key: "shipped", label: "Shipped", count: 0 },
      { key: "cancelled", label: "Cancelled", count: 0 },
      { key: "returned", label: "Returned", count: 0 },
    ];
    const map: Record<string, number> = { DELIVERED: 0, PLACED: 1, ACCEPTED: 1, PACKED: 1, PENDING_PAYMENT: 1, SHIPPED: 2, OUT_FOR_DELIVERY: 2, CANCELLED: 3, REJECTED_BY_SELLER: 3, RETURN_REQUESTED: 4, RETURN_APPROVED: 4, RETURNED: 4, REFUNDED: 4 };
    for (const row of rows) {
      const slot = map[row.status];
      if (slot !== undefined) buckets[slot].count += 1;
    }
    return buckets;
  }

  products(user: AuthUser) {
    return this.prisma.product.findMany({
      where: { sellerId: this.sellerId(user), deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: { images: true, variants: { include: { inventory: true } }, category: true },
    });
  }

  async createProduct(user: AuthUser, input: {
    title: string;
    description: string;
    categoryId: string;
    brandName?: string;
    status?: "DRAFT" | "PENDING_REVIEW" | "ACTIVE";
    imageUrl?: string;
    variants: Array<{ label: string; sku: string; pricePaise: number; mrpPaise: number; stock: number }>;
  }) {
    if (user.sellerStatus !== "APPROVED") throw new ForbiddenException("Products can be published after approval.");
    const sellerId = this.sellerId(user);
    let brandId: string | undefined;
    if (input.brandName) {
      const slug = input.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const brand = await this.prisma.brand.upsert({
        where: { slug },
        update: {},
        create: { name: input.brandName, slug },
      });
      brandId = brand.id;
    }
    const product = await this.prisma.product.create({
      data: {
        sellerId,
        categoryId: input.categoryId,
        brandId,
        title: input.title,
        slug: slugify(input.title),
        description: input.description,
        status: input.status === "DRAFT" ? "DRAFT" : "PENDING_REVIEW",
        images: input.imageUrl ? { create: { url: input.imageUrl, alt: input.title } } : undefined,
        variants: {
          create: input.variants.map((variant) => ({
            sku: variant.sku,
            label: variant.label,
            pricePaise: variant.pricePaise,
            mrpPaise: variant.mrpPaise,
            inventory: { create: { onHand: variant.stock } },
          })),
        },
      },
      include: { variants: true },
    });
    await this.prisma.stockMovement.createMany({
      data: product.variants.map((variant, index) => ({
        variantId: variant.id,
        type: "INITIAL" as const,
        onHandDelta: input.variants[index]?.stock ?? 0,
        reason: "Initial stock",
        actorId: user.id,
      })),
    });
    await this.prisma.outboxEvent.create({ data: { type: "catalog.changed", payload: { productId: product.id } } });
    await this.search.syncProduct(product.id).catch(() => undefined);
    return product;
  }

  async importCsv(user: AuthUser, csv: string) {
    const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const [header, ...rows] = lines;
    if (!header?.toLowerCase().includes("title")) throw new BadRequestException("CSV must start with a header row.");
    const errors: Array<{ row: number; message: string }> = [];
    let imported = 0;
    for (const [index, row] of rows.entries()) {
      const [title, description, categorySlug, sku, label, price, mrp, stock, imageUrl] = row.split(",").map((cell) => cell.trim());
      try {
        const category = await this.prisma.category.findUnique({ where: { slug: categorySlug } });
        if (!category || !title || !sku) throw new Error("Missing title, SKU or category.");
        await this.createProduct(user, {
          title,
          description: description || title,
          categoryId: category.id,
          imageUrl: imageUrl || undefined,
          variants: [{
            label: label || "Default",
            sku,
            pricePaise: Number(price),
            mrpPaise: Number(mrp || price),
            stock: Number(stock || 0),
          }],
        });
        imported += 1;
      } catch (error) {
        errors.push({ row: index + 2, message: error instanceof Error ? error.message : "Could not import this row." });
      }
    }
    return { imported, errors };
  }

  inventory(user: AuthUser) {
    return this.prisma.inventory.findMany({
      where: { variant: { product: { sellerId: this.sellerId(user), deletedAt: null } } },
      include: { variant: { include: { product: true } } },
      orderBy: { updatedAt: "desc" },
    });
  }

  async adjust(user: AuthUser, input: { variantId: string; onHandDelta: number; reason: string; type: "ADJUSTMENT" | "RESTOCK" | "DAMAGE" }) {
    const inventory = await this.prisma.inventory.findFirst({
      where: { variantId: input.variantId, variant: { product: { sellerId: this.sellerId(user) } } },
    });
    if (!inventory) throw new NotFoundException("That variant was not found.");
    const updated = await this.prisma.$executeRaw`
      UPDATE "Inventory"
      SET "onHand" = "onHand" + ${input.onHandDelta}, "updatedAt" = NOW()
      WHERE "id" = ${inventory.id} AND "onHand" + ${input.onHandDelta} >= "reserved"
    `;
    if (Number(updated) !== 1) throw new BadRequestException("That adjustment would make stock negative.");
    await this.prisma.stockMovement.create({
      data: {
        variantId: input.variantId,
        type: input.type,
        onHandDelta: input.onHandDelta,
        reason: input.reason,
        actorId: user.id,
      },
    });
    return this.inventory(user);
  }

  async movements(user: AuthUser) {
    const variants = await this.prisma.productVariant.findMany({
      where: { product: { sellerId: this.sellerId(user) } },
      select: { id: true },
    });
    if (!variants.length) return [];
    return this.prisma.stockMovement.findMany({
      where: { variantId: { in: variants.map((variant) => variant.id) } },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
  }

  finance(user: AuthUser) {
    const sellerId = this.sellerId(user);
    return Promise.all([
      this.prisma.sellerEarning.findMany({ where: { sellerId }, orderBy: { createdAt: "desc" }, include: { sellerOrder: { include: { order: true } } } }),
      this.prisma.payout.findMany({ where: { sellerId }, orderBy: { createdAt: "desc" }, include: { items: true } }),
    ]).then(([earnings, payouts]) => ({ earnings, payouts }));
  }

  async offlineSale(user: AuthUser, input: { variantId: string; quantity: number; pricePaise: number; note?: string }) {
    const sellerId = this.sellerId(user);
    const inventory = await this.prisma.inventory.findFirst({
      where: { variantId: input.variantId, variant: { product: { sellerId } } },
    });
    if (!inventory) throw new NotFoundException("That variant was not found.");
    const updated = await this.prisma.$executeRaw`
      UPDATE "Inventory"
      SET "onHand" = "onHand" - ${input.quantity}, "updatedAt" = NOW()
      WHERE "id" = ${inventory.id} AND ("onHand" - "reserved") >= ${input.quantity}
    `;
    if (Number(updated) !== 1) throw new BadRequestException("Not enough stock for this offline sale.");
    await this.prisma.stockMovement.create({
      data: {
        variantId: input.variantId,
        type: "OFFLINE_SALE",
        onHandDelta: -input.quantity,
        reason: input.note || "Offline sale",
        actorId: user.id,
      },
    });
    return this.prisma.offlineSale.create({
      data: { sellerId, variantId: input.variantId, quantity: input.quantity, pricePaise: input.pricePaise, note: input.note || "" },
    });
  }

  async profile(user: AuthUser) {
    const seller = await this.prisma.seller.findUniqueOrThrow({
      where: { id: this.sellerId(user) },
      include: { documents: true, bank: true },
    });
    return {
      ...seller,
      bank: seller.bank
        ? { accountName: seller.bank.accountName, ifsc: seller.bank.ifsc, accountNumber: maskAccount(decryptSecret(seller.bank.accountNumberEnc)) }
        : null,
    };
  }

  async saveBank(user: AuthUser, input: { accountName: string; accountNumber: string; ifsc: string }) {
    const sellerId = this.sellerId(user);
    return this.prisma.sellerBankAccount.upsert({
      where: { sellerId },
      create: { sellerId, accountName: input.accountName, ifsc: input.ifsc.toUpperCase(), accountNumberEnc: encryptSecret(input.accountNumber) },
      update: { accountName: input.accountName, ifsc: input.ifsc.toUpperCase(), accountNumberEnc: encryptSecret(input.accountNumber) },
    }).then(() => this.profile(user));
  }
}
