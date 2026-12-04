import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../../common/auth-user";
import { SELLER_TRANSITIONS } from "../../domain/state-machine";
import { NotifyService } from "../../integrations/notify";
import { PrismaService } from "../../prisma/prisma.service";
import { OrdersService } from "../orders/orders.service";

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly notify: NotifyService,
  ) {}

  async overview(query: { from?: string; to?: string; sellerId?: string } = {}) {
    const window = this.window(query.from, query.to);
    const previous = this.previousWindow(window.from, window.to);
    const sellerFilter = query.sellerId ? { sellerOrders: { some: { sellerId: query.sellerId } } } : {};
    const paid = { status: { notIn: ["CANCELLED", "EXPIRED", "PENDING_PAYMENT"] as ("CANCELLED" | "EXPIRED" | "PENDING_PAYMENT")[] } };
    const inWindow = (range: { from: Date; to: Date }) => ({ createdAt: { gte: range.from, lte: range.to }, ...sellerFilter });
    const [revenue, previousRevenue, orders, previousOrders, customers, newCustomers, previousNewCustomers, activeSellers, pendingSellers, products, activeProducts, pendingProducts, lowStock, openTickets, recent, sellerOrders, categoryItems] = await Promise.all([
      this.prisma.order.aggregate({ where: { ...inWindow(window), ...paid }, _sum: { grandTotalPaise: true }, _count: true, _avg: { grandTotalPaise: true } }),
      this.prisma.order.aggregate({ where: { ...inWindow(previous), ...paid }, _sum: { grandTotalPaise: true }, _count: true }),
      this.prisma.order.count({ where: inWindow(window) }),
      this.prisma.order.count({ where: inWindow(previous) }),
      this.prisma.customer.count(),
      this.prisma.customer.count({ where: { createdAt: { gte: window.from, lte: window.to } } }),
      this.prisma.customer.count({ where: { createdAt: { gte: previous.from, lte: previous.to } } }),
      this.prisma.seller.count({ where: { status: "APPROVED" } }),
      this.prisma.seller.count({ where: { status: "PENDING" } }),
      this.prisma.product.count({ where: { deletedAt: null } }),
      this.prisma.product.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      this.prisma.product.count({ where: { deletedAt: null, status: "PENDING_REVIEW" } }),
      this.prisma.inventory.count({ where: { onHand: { lte: 5 } } }),
      this.prisma.supportTicket.count({ where: { status: { not: "CLOSED" } } }),
      this.prisma.order.findMany({
        where: inWindow(window),
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { customer: { include: { user: { select: { name: true } } } }, payments: { take: 1 }, sellerOrders: { include: { items: { take: 1 } } } },
      }),
      this.prisma.sellerOrder.findMany({
        where: { order: inWindow(window) },
        select: { status: true, createdAt: true, subtotalPaise: true },
      }),
      this.prisma.orderItem.findMany({
        where: { sellerOrder: { order: { ...inWindow(window), ...paid } } },
        select: { quantity: true, unitPricePaise: true, discountPaise: true, variantId: true },
      }),
    ]);
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: [...new Set(categoryItems.map((item) => item.variantId))] } },
      select: { id: true, product: { select: { category: { select: { id: true, name: true, imageUrl: true } } } } },
    });
    const variantCategory = new Map(variants.map((variant) => [variant.id, variant.product.category]));
    const series = this.series(window.from, window.to, sellerOrders);
    const categories = this.categoriesFromItems(categoryItems.map((item) => ({ ...item, category: variantCategory.get(item.variantId) || null })));
    const commission = await this.prisma.orderItem.aggregate({
      where: { sellerOrder: { order: { ...inWindow(window), ...paid } } },
      _sum: { commissionAmountPaise: true },
    });
    const refunds = await this.prisma.refund.aggregate({ where: { createdAt: { gte: window.from, lte: window.to } }, _sum: { amountPaise: true } });
    return {
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      orders,
      previousOrders,
      revenuePaise: revenue._sum.grandTotalPaise ?? 0,
      previousRevenuePaise: previousRevenue._sum.grandTotalPaise ?? 0,
      paidOrders: revenue._count,
      averageOrderPaise: Math.round(revenue._avg.grandTotalPaise ?? 0),
      salesPaise: revenue._sum.grandTotalPaise ?? 0,
      customers,
      newCustomers,
      previousNewCustomers,
      sellers: activeSellers,
      activeSellers,
      pendingSellers,
      products,
      activeProducts,
      pendingProducts,
      commissionPaise: commission._sum.commissionAmountPaise ?? 0,
      refundsPaise: refunds._sum.amountPaise ?? 0,
      lowStock,
      openTickets,
      cancelled: sellerOrders.filter((row) => row.status === "CANCELLED" || row.status === "REJECTED_BY_SELLER").length,
      series,
      statuses: this.statusBuckets(sellerOrders),
      categories,
      recent: recent.map((order) => ({
        id: order.id,
        number: order.number,
        customer: order.customer.user.name,
        product: order.sellerOrders[0]?.items[0]?.title || "Multiple items",
        amountPaise: order.grandTotalPaise,
        payment: order.payments[0]?.status || order.paymentMethod,
        status: order.status,
        createdAt: order.createdAt,
      })),
      attention: { pendingSellers, lowStock, openTickets },
    };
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

  private series(from: Date, to: Date, rows: { createdAt: Date; subtotalPaise: number }[]) {
    const days: { date: string; revenuePaise: number; orders: number }[] = [];
    const cursor = new Date(from);
    while (cursor <= to && days.length < 370) {
      days.push({ date: this.istDate(cursor), revenuePaise: 0, orders: 0 });
      cursor.setTime(cursor.getTime() + 86400000);
    }
    const index = new Map(days.map((day, position) => [day.date, position]));
    for (const row of rows) {
      const slot = index.get(this.istDate(row.createdAt));
      if (slot === undefined) continue;
      days[slot].orders += 1;
      days[slot].revenuePaise += row.subtotalPaise;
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

  private categoriesFromItems(items: { quantity: number; unitPricePaise: number; discountPaise: number; category: { id: string; name: string; imageUrl: string | null } | null }[]) {
    const totals = new Map<string, { id: string; name: string; imageUrl: string | null; revenuePaise: number }>();
    for (const item of items) {
      const category = item.category;
      if (!category) continue;
      const current = totals.get(category.id) ?? { ...category, revenuePaise: 0 };
      current.revenuePaise += item.unitPricePaise * item.quantity - item.discountPaise;
      totals.set(category.id, current);
    }
    return [...totals.values()].sort((left, right) => right.revenuePaise - left.revenuePaise).slice(0, 5);
  }

  inventory() {
    return this.prisma.inventory.findMany({
      orderBy: { onHand: "asc" },
      include: { variant: { include: { product: { include: { seller: true } } } } },
    });
  }

  async adjustStock(actor: AuthUser, variantId: string, delta: number, reason: string) {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10000) {
      throw new BadRequestException("Enter a stock change between -10000 and 10000, other than zero.");
    }
    if (reason.trim().length < 3) throw new BadRequestException("A reason is required.");
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.inventory.findUnique({ where: { variantId } });
      if (!row) throw new NotFoundException("Inventory was not found.");
      const onHand = row.onHand + delta;
      if (onHand < 0) throw new BadRequestException("Stock cannot go below zero.");
      await tx.inventory.update({ where: { id: row.id }, data: { onHand } });
      await tx.stockMovement.create({
        data: { variantId, type: "ADJUSTMENT", onHandDelta: delta, reason: reason.trim(), actorId: actor.id },
      });
      await tx.auditLog.create({
        data: { actorId: actor.id, action: "inventory.adjust", entity: "inventory", entityId: variantId, after: { delta, onHand, reason: reason.trim() } },
      });
      return { onHand };
    });
  }

  tickets() {
    return this.prisma.supportTicket.findMany({
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { customer: { include: { user: { select: { name: true, email: true, phone: true } } } } },
    });
  }

  deliveryRules() {
    return this.prisma.deliveryRule.findMany({ orderBy: { pincode: "asc" } });
  }

  sellers() {
    return this.prisma.seller.findMany({
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true, phone: true, status: true } }, documents: true, _count: { select: { products: true } } },
    });
  }

  async decide(actor: AuthUser, sellerId: string, status: "APPROVED" | "REJECTED" | "BLOCKED", commissionRateBps?: number, reason?: string) {
    const before = await this.prisma.seller.findUnique({ where: { id: sellerId } });
    if (!before) throw new NotFoundException("Seller was not found.");
    const seller = await this.prisma.seller.update({
      where: { id: sellerId },
      data: {
        status,
        commissionRateBps: commissionRateBps ?? before.commissionRateBps,
        rejectionReason: reason,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: `seller.${status.toLowerCase()}`,
        entity: "seller",
        entityId: sellerId,
        before: { status: before.status, commissionRateBps: before.commissionRateBps },
        after: { status, commissionRateBps: seller.commissionRateBps, reason },
      },
    });
    if (status === "BLOCKED") {
      await this.prisma.product.updateMany({ where: { sellerId, status: "ACTIVE" }, data: { status: "ARCHIVED" } });
    }
    await this.notify.send(seller.userId, "Seller account updated", reason || `Your seller account is now ${status.toLowerCase()}.`);
    return seller;
  }

  customers() {
    return this.prisma.customer.findMany({
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true, phone: true, status: true } }, fraudFlags: true, _count: { select: { orders: true } } },
    });
  }

  async blockCustomer(actor: AuthUser, customerId: string) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException("Customer was not found.");
    await this.prisma.user.update({ where: { id: customer.userId }, data: { status: "BLOCKED" } });
    await this.prisma.auditLog.create({
      data: { actorId: actor.id, action: "customer.block", entity: "customer", entityId: customerId },
    });
    return { ok: true };
  }

  products() {
    return this.prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: { seller: true, category: true, images: { take: 1 }, variants: { take: 1 } },
    });
  }

  async moderate(actor: AuthUser, productId: string, status: "ACTIVE" | "ARCHIVED" | "PENDING_REVIEW") {
    const product = await this.prisma.product.update({ where: { id: productId }, data: { status } });
    await this.prisma.auditLog.create({
      data: { actorId: actor.id, action: "product.moderate", entity: "product", entityId: productId, after: { status } },
    });
    await this.prisma.outboxEvent.create({ data: { type: "catalog.changed", payload: { productId } } });
    return product;
  }

  async listOrders() {
    const orders = await this.prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        customer: { include: { user: { select: { name: true, email: true, phone: true } } } },
        sellerOrders: { include: { seller: { select: { businessName: true } }, items: true } },
        payments: { select: { status: true, method: true, amountPaise: true } },
      },
    });
    return orders.map((order) => ({
      ...order,
      sellerOrders: order.sellerOrders.map((part) => ({
        ...part,
        allowedNext: [...(SELLER_TRANSITIONS[part.status] ?? [])],
      })),
    }));
  }

  transition(
    actor: AuthUser,
    sellerOrderId: string,
    to: string,
    extra: { reason?: string; courier?: string; trackingNumber?: string } = {},
  ) {
    return this.orders.transition(actor, sellerOrderId, to, { ...extra, admin: true });
  }

  coupons() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  }

  createCoupon(input: {
    code: string;
    type: "PERCENT" | "FLAT";
    value: number;
    minOrderPaise: number;
    maxDiscountPaise?: number;
    perUserLimit: number;
    usageLimit?: number;
    startsAt: string;
    endsAt: string;
  }) {
    return this.prisma.coupon.create({
      data: {
        code: input.code.toUpperCase(),
        type: input.type,
        value: input.value,
        minOrderPaise: input.minOrderPaise,
        maxDiscountPaise: input.maxDiscountPaise,
        perUserLimit: input.perUserLimit,
        usageLimit: input.usageLimit,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
      },
    });
  }

  payments() {
    return this.prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { order: true, refunds: true },
    });
  }

  async runPayouts(actor: AuthUser) {
    const earnings = await this.prisma.sellerEarning.findMany({ where: { status: "AVAILABLE" } });
    const bySeller = new Map<string, typeof earnings>();
    for (const earning of earnings) bySeller.set(earning.sellerId, [...(bySeller.get(earning.sellerId) ?? []), earning]);
    const payouts = [];
    for (const [sellerId, rows] of bySeller) {
      const amountPaise = rows.reduce((sum, row) => sum + row.amountPaise, 0);
      const payout = await this.prisma.payout.create({
        data: {
          sellerId,
          amountPaise,
          status: "PROCESSING",
          items: { create: rows.map((row) => ({ earningId: row.id })) },
        },
      });
      await this.prisma.sellerEarning.updateMany({ where: { id: { in: rows.map((row) => row.id) } }, data: { status: "IN_PAYOUT" } });
      payouts.push(payout);
    }
    await this.prisma.auditLog.create({
      data: { actorId: actor.id, action: "payout.batch", entity: "payout", entityId: "batch", after: { count: payouts.length } },
    });
    return payouts;
  }

  async markPayoutPaid(actor: AuthUser, payoutId: string, reference: string) {
    const payout = await this.prisma.payout.update({ where: { id: payoutId }, data: { status: "PAID", reference } });
    const items = await this.prisma.payoutItem.findMany({ where: { payoutId } });
    await this.prisma.sellerEarning.updateMany({ where: { id: { in: items.map((item) => item.earningId) } }, data: { status: "PAID" } });
    await this.prisma.ledgerEntry.create({
      data: {
        account: "seller_payout",
        direction: "CREDIT",
        amountPaise: payout.amountPaise,
        refType: "payout",
        refId: payout.id,
        memo: reference,
      },
    });
    await this.prisma.auditLog.create({
      data: { actorId: actor.id, action: "payout.paid", entity: "payout", entityId: payoutId, after: { reference } },
    });
    return payout;
  }

  audit() {
    return this.prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { actor: true } });
  }

  async salesCsv() {
    const rows = await this.prisma.sellerOrder.findMany({
      where: { status: { notIn: ["PENDING_PAYMENT", "CANCELLED", "REJECTED_BY_SELLER"] } },
      include: { seller: true, order: true, items: true },
    });
    const header = "order,seller,status,subtotal_paise,commission_paise,created_at";
    const body = rows.map((row) => {
      const commission = row.items.reduce((sum, item) => sum + item.commissionAmountPaise, 0);
      return [row.order.number, row.seller.businessName, row.status, row.subtotalPaise, commission, row.createdAt.toISOString()].join(",");
    });
    return [header, ...body].join("\n");
  }

  async rewards() {
    const rows = await this.prisma.appSetting.findMany({
      where: {
        key: {
          in: ["pointsPerHundredRupees", "pointValuePaise", "rewardCapBps", "referralPoints", "referralWelcomePoints", "rewardsEnabled", "rewardsExpiryDays"],
        },
      },
    });
    const settings = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    const accounts = await this.prisma.rewardAccount.aggregate({ _sum: { balance: true }, _count: true });
    const txns = await this.prisma.rewardTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { account: { include: { customer: { include: { user: { select: { name: true, email: true } } } } } } },
    });
    return {
      settings,
      holders: accounts._count,
      outstandingPoints: accounts._sum.balance ?? 0,
      transactions: txns.map((row) => ({
        id: row.id,
        type: row.type,
        points: row.points,
        memo: row.memo,
        orderId: row.orderId,
        createdAt: row.createdAt,
        customer: row.account.customer.user.name,
      })),
    };
  }

  async updateRewards(user: AuthUser, body: Record<string, unknown>) {
    const limits: Record<string, [number, number]> = {
      pointsPerHundredRupees: [0, 1000],
      pointValuePaise: [1, 10000],
      rewardCapBps: [0, 10000],
      referralPoints: [0, 100000],
      referralWelcomePoints: [0, 100000],
      rewardsEnabled: [0, 1],
      rewardsExpiryDays: [0, 3650],
    };
    const after: Record<string, number> = {};
    for (const [key, [min, max]] of Object.entries(limits)) {
      if (body[key] === undefined) continue;
      const value = body[key];
      if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
        throw new BadRequestException(`${key} must be a whole number from ${min} to ${max}.`);
      }
      after[key] = value;
      await this.prisma.appSetting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    }
    if (!Object.keys(after).length) throw new BadRequestException("Choose a reward setting to update.");
    await this.prisma.auditLog.create({
      data: { actorId: user.id, action: "rewards.settings", entity: "AppSetting", entityId: "rewards", after },
    });
    return this.rewards();
  }

  async buyLater() {
    const [settings, applications] = await Promise.all([
      this.prisma.appSetting.findMany({ where: { key: { in: ["buyLaterEnabled", "buyLaterProviderName"] } } }),
      this.prisma.buyLaterApplication.findMany({
        include: { customer: { include: { user: { select: { name: true, email: true } } } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);
    return {
      providerConnected: false,
      checkoutAvailable: false,
      settings: Object.fromEntries(settings.map((row) => [row.key, row.value])),
      applications: applications.map((row) => ({
        id: row.id,
        status: row.status,
        createdAt: row.createdAt,
        customer: row.customer.user.name,
        email: row.customer.user.email,
      })),
    };
  }

  async updateBuyLater(user: AuthUser, body: { enabled?: number; providerName?: string }) {
    const after: Record<string, string | number> = {};
    if (body.enabled !== undefined) {
      if (body.enabled !== 0 && body.enabled !== 1) throw new BadRequestException("enabled must be 0 or 1.");
      after.buyLaterEnabled = body.enabled;
      await this.prisma.appSetting.upsert({
        where: { key: "buyLaterEnabled" },
        create: { key: "buyLaterEnabled", value: body.enabled },
        update: { value: body.enabled },
      });
    }
    if (body.providerName !== undefined) {
      const name = body.providerName.trim().slice(0, 80);
      after.buyLaterProviderName = name;
      await this.prisma.appSetting.upsert({
        where: { key: "buyLaterProviderName" },
        create: { key: "buyLaterProviderName", value: name },
        update: { value: name },
      });
    }
    if (!Object.keys(after).length) throw new BadRequestException("Choose a Buy Later setting to update.");
    await this.prisma.auditLog.create({
      data: { actorId: user.id, action: "buy-later.settings", entity: "AppSetting", entityId: "buy-later", after },
    });
    return this.buyLater();
  }

  announcements() {
    return this.readAnnouncements();
  }

  async saveAnnouncement(actor: AuthUser, body: { id?: string; title?: string; body?: string; published?: boolean }) {
    const title = (body.title || "").trim();
    const text = (body.body || "").trim();
    if (title.length < 3 || title.length > 80) throw new BadRequestException("Give the announcement a title of 3 to 80 characters.");
    if (text.length < 3 || text.length > 280) throw new BadRequestException("Write an announcement between 3 and 280 characters.");
    const rows = await this.readAnnouncements();
    const id = body.id || `ann_${Date.now().toString(36)}`;
    const next = { id, title, body: text, published: Boolean(body.published), updatedAt: new Date().toISOString() };
    const existing = rows.findIndex((row) => row.id === id);
    if (existing >= 0) rows[existing] = next;
    else rows.unshift(next);
    await this.prisma.appSetting.upsert({ where: { key: "adminAnnouncements" }, create: { key: "adminAnnouncements", value: rows }, update: { value: rows } });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "announcement.save", entity: "AppSetting", entityId: id, after: next } });
    return rows;
  }

  async deleteAnnouncement(actor: AuthUser, id: string) {
    const rows = (await this.readAnnouncements()).filter((row) => row.id !== id);
    await this.prisma.appSetting.upsert({ where: { key: "adminAnnouncements" }, create: { key: "adminAnnouncements", value: rows }, update: { value: rows } });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "announcement.delete", entity: "AppSetting", entityId: id } });
    return rows;
  }

  private async readAnnouncements() {
    const row = await this.prisma.appSetting.findUnique({ where: { key: "adminAnnouncements" } });
    if (!Array.isArray(row?.value)) return [] as { id: string; title: string; body: string; published: boolean; updatedAt: string }[];
    return row.value.filter((item): item is { id: string; title: string; body: string; published: boolean; updatedAt: string } => {
      if (!item || typeof item !== "object") return false;
      const record = item as Record<string, unknown>;
      return typeof record.id === "string" && typeof record.title === "string" && typeof record.body === "string";
    });
  }

  categories() {
    return this.prisma.category.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      include: { parent: { select: { name: true } }, _count: { select: { products: true, children: true } } },
    });
  }

  reviews() {
    return this.prisma.review.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { customer: { include: { user: { select: { name: true } } } } },
    });
  }

  referrals() {
    return this.prisma.referral.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { referred: { include: { user: { select: { name: true } } } } },
    });
  }

  referralCodes() {
    return this.prisma.referralCode.findMany({ orderBy: { createdAt: "desc" }, include: { customer: { include: { user: { select: { name: true } } } } } });
  }

  roles() {
    return this.prisma.role.findMany({ include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } }, orderBy: { name: "asc" } });
  }

  async closeTicket(actor: AuthUser, id: string) {
    const ticket = await this.prisma.supportTicket.update({ where: { id }, data: { status: "CLOSED" } });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "ticket.close", entity: "support_ticket", entityId: id } });
    return ticket;
  }

  async search(q: string) {
    const query = q.trim();
    if (query.length < 2) return { orders: [], products: [], sellers: [], customers: [] };
    const [orders, products, sellers, customers] = await Promise.all([
      this.prisma.order.findMany({ where: { number: { contains: query, mode: "insensitive" } }, take: 8, select: { id: true, number: true, status: true, grandTotalPaise: true } }),
      this.prisma.product.findMany({ where: { deletedAt: null, title: { contains: query, mode: "insensitive" } }, take: 8, select: { id: true, title: true, status: true } }),
      this.prisma.seller.findMany({ where: { businessName: { contains: query, mode: "insensitive" } }, take: 8, select: { id: true, businessName: true, status: true } }),
      this.prisma.customer.findMany({ where: { user: { name: { contains: query, mode: "insensitive" } } }, take: 8, include: { user: { select: { name: true, email: true } } } }),
    ]);
    return { orders, products, sellers, customers: customers.map((row) => ({ id: row.id, name: row.user.name, email: row.user.email })) };
  }

  async createProduct(
    actor: AuthUser,
    body: { sellerId?: string; categoryId?: string; title?: string; description?: string; pricePaise?: number; mrpPaise?: number; stock?: number; imageUrl?: string },
  ) {
    const title = (body.title || "").trim();
    const sellerId = body.sellerId || "";
    const categoryId = body.categoryId || "";
    const pricePaise = Number(body.pricePaise);
    const mrpPaise = Number(body.mrpPaise);
    const stock = Number(body.stock ?? 0);
    if (title.length < 2) throw new BadRequestException("Enter a product title.");
    if (!Number.isInteger(pricePaise) || pricePaise < 1) throw new BadRequestException("Enter a price in paise.");
    if (!Number.isInteger(mrpPaise) || mrpPaise < pricePaise) throw new BadRequestException("MRP must be at least the selling price.");
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) throw new BadRequestException("Enter a stock quantity from 0 to 100000.");
    const seller = await this.prisma.seller.findUnique({ where: { id: sellerId } });
    if (!seller || seller.status !== "APPROVED") throw new BadRequestException("Choose an approved seller.");
    const category = await this.prisma.category.findFirst({ where: { id: categoryId, deletedAt: null } });
    if (!category) throw new BadRequestException("Choose a category.");
    const slug = this.slug(title);
    const sku = `KR-${slug.slice(0, 12).toUpperCase()}`;
    const product = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          sellerId,
          categoryId,
          title,
          slug,
          description: (body.description || "").trim(),
          status: "PENDING_REVIEW",
          images: body.imageUrl ? { create: { url: body.imageUrl.trim(), alt: title } } : undefined,
          variants: { create: { sku, label: "Default", pricePaise, mrpPaise } },
        },
        include: { variants: true },
      });
      await tx.inventory.create({ data: { variantId: created.variants[0].id, onHand: stock } });
      await tx.auditLog.create({
        data: { actorId: actor.id, action: "product.create", entity: "product", entityId: created.id, after: { title, sellerId, pricePaise, stock } },
      });
      return created;
    });
    return product;
  }

  async updateProduct(
    actor: AuthUser,
    id: string,
    body: { title?: string; description?: string; pricePaise?: number; mrpPaise?: number },
  ) {
    const product = await this.prisma.product.findFirst({ where: { id, deletedAt: null }, include: { variants: { take: 1 } } });
    if (!product) throw new NotFoundException("Product was not found.");
    const pricePaise = body.pricePaise === undefined ? undefined : Number(body.pricePaise);
    const mrpPaise = body.mrpPaise === undefined ? undefined : Number(body.mrpPaise);
    if (pricePaise !== undefined && (!Number.isInteger(pricePaise) || pricePaise < 1)) throw new BadRequestException("Enter a price in paise.");
    if (mrpPaise !== undefined && pricePaise !== undefined && mrpPaise < pricePaise) throw new BadRequestException("MRP must be at least the selling price.");
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.product.update({
        where: { id },
        data: {
          title: body.title?.trim() || undefined,
          description: body.description === undefined ? undefined : body.description.trim(),
        },
      });
      if (product.variants[0] && (pricePaise !== undefined || mrpPaise !== undefined)) {
        await tx.productVariant.update({
          where: { id: product.variants[0].id },
          data: { pricePaise, mrpPaise },
        });
      }
      await tx.auditLog.create({
        data: { actorId: actor.id, action: "product.update", entity: "product", entityId: id, after: { title: body.title, pricePaise, mrpPaise } },
      });
      return next;
    });
    return updated;
  }

  async removeProduct(actor: AuthUser, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!product) throw new NotFoundException("Product was not found.");
    await this.prisma.product.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "product.delete", entity: "product", entityId: id } });
    return { ok: true };
  }

  async createCategory(actor: AuthUser, body: { name?: string; parentId?: string; imageUrl?: string }) {
    const name = (body.name || "").trim();
    if (name.length < 2) throw new BadRequestException("Enter a category name.");
    if (body.parentId) {
      const parent = await this.prisma.category.findFirst({ where: { id: body.parentId, deletedAt: null } });
      if (!parent) throw new BadRequestException("Choose a parent category.");
    }
    const category = await this.prisma.category.create({
      data: { name, slug: this.slug(name), parentId: body.parentId || null, imageUrl: body.imageUrl?.trim() || null },
    });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "category.create", entity: "category", entityId: category.id, after: { name } } });
    return category;
  }

  async updateCategory(actor: AuthUser, id: string, body: { name?: string; parentId?: string | null; imageUrl?: string }) {
    const current = await this.prisma.category.findFirst({ where: { id, deletedAt: null } });
    if (!current) throw new NotFoundException("Category was not found.");
    if (body.parentId === id) throw new BadRequestException("A category cannot contain itself.");
    const category = await this.prisma.category.update({
      where: { id },
      data: {
        name: body.name?.trim() || undefined,
        parentId: body.parentId === undefined ? undefined : body.parentId,
        imageUrl: body.imageUrl === undefined ? undefined : body.imageUrl.trim() || null,
      },
    });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "category.update", entity: "category", entityId: id, after: { name: category.name } } });
    return category;
  }

  async removeCategory(actor: AuthUser, id: string) {
    const [products, children] = await Promise.all([
      this.prisma.product.count({ where: { categoryId: id, deletedAt: null } }),
      this.prisma.category.count({ where: { parentId: id, deletedAt: null } }),
    ]);
    if (products || children) throw new BadRequestException("Move products and subcategories before deleting this category.");
    await this.prisma.category.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: "category.delete", entity: "category", entityId: id } });
    return { ok: true };
  }

  movements(variantId: string) {
    return this.prisma.stockMovement.findMany({ where: { variantId }, orderBy: { createdAt: "desc" }, take: 30 });
  }

  async customer(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true, phone: true, status: true } },
        orders: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, number: true, status: true, grandTotalPaise: true, createdAt: true } },
      },
    });
    if (!customer) throw new NotFoundException("Customer was not found.");
    return customer;
  }

  async setCouponActive(actor: AuthUser, id: string, active: boolean) {
    const coupon = await this.prisma.coupon.update({ where: { id }, data: { active } });
    await this.prisma.auditLog.create({ data: { actorId: actor.id, action: active ? "coupon.activate" : "coupon.deactivate", entity: "coupon", entityId: id } });
    return coupon;
  }

  private slug(value: string) {
    const base = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item";
    return `${base}-${Date.now().toString(36)}`;
  }

  async rollup(day: Date) {
    const start = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
    const end = new Date(start.getTime() + 86400000);
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end }, status: { notIn: ["CANCELLED", "EXPIRED", "PENDING_PAYMENT"] } },
      include: { sellerOrders: { include: { items: true } } },
    });
    const buckets = new Map<string, { orders: number; salesPaise: number; commissionPaise: number }>();
    const platform = { orders: orders.length, salesPaise: 0, commissionPaise: 0 };
    for (const order of orders) {
      platform.salesPaise += order.grandTotalPaise;
      for (const sellerOrder of order.sellerOrders) {
        const commission = sellerOrder.items.reduce((sum, item) => sum + item.commissionAmountPaise, 0);
        const bucket = buckets.get(sellerOrder.sellerId) ?? { orders: 0, salesPaise: 0, commissionPaise: 0 };
        bucket.orders += 1;
        bucket.salesPaise += sellerOrder.subtotalPaise;
        bucket.commissionPaise += commission;
        platform.commissionPaise += commission;
        buckets.set(sellerOrder.sellerId, bucket);
      }
    }
    await this.prisma.analyticsDaily.upsert({
      where: { date_sellerId: { date: start, sellerId: "" } },
      create: { date: start, sellerId: "", ...platform },
      update: platform,
    });
    for (const [sellerId, bucket] of buckets) {
      await this.prisma.analyticsDaily.upsert({
        where: { date_sellerId: { date: start, sellerId } },
        create: { date: start, sellerId, ...bucket },
        update: bucket,
      });
    }
  }
}
