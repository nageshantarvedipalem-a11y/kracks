"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runMaintenance = runMaintenance;
exports.startScheduler = startScheduler;
const common_1 = require("@nestjs/common");
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const settings_1 = require("../commerce/settings");
const logger = new common_1.Logger("Maintenance");
async function runMaintenance(prisma, search) {
    await expireReservations(prisma);
    await matureEarnings(prisma);
    await completeReturnWindows(prisma);
    await expireRewardPoints(prisma);
    await processOutbox(prisma, search);
}
async function expireReservations(prisma) {
    const due = await prisma.stockReservation.findMany({
        where: { status: "ACTIVE", expiresAt: { lt: new Date() } },
    });
    const orderIds = [...new Set(due.map((row) => row.orderId))];
    for (const orderId of orderIds) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { reservations: true, payments: true },
        });
        if (!order || order.status !== "PENDING_PAYMENT")
            continue;
        await prisma.$transaction(async (tx) => {
            for (const reservation of order.reservations.filter((row) => row.status === "ACTIVE")) {
                await tx.$executeRaw `
          UPDATE Inventory
          SET reserved = GREATEST(reserved - ${reservation.quantity}, 0), updatedAt = NOW()
          WHERE variantId = ${reservation.variantId}
        `;
                await tx.stockMovement.create({
                    data: {
                        variantId: reservation.variantId,
                        type: "RELEASE",
                        reservedDelta: -reservation.quantity,
                        onHandDelta: 0,
                        reason: "Reservation expired",
                    },
                });
                await tx.stockReservation.update({ where: { id: reservation.id }, data: { status: "RELEASED" } });
            }
            await tx.sellerOrder.updateMany({ where: { orderId, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
            await tx.order.update({ where: { id: orderId }, data: { status: "EXPIRED" } });
            await tx.payment.updateMany({ where: { orderId, status: "CREATED" }, data: { status: "EXPIRED" } });
            await tx.couponRedemption.deleteMany({ where: { orderId } });
            const redemptions = await tx.rewardTransaction.findMany({ where: { orderId, type: "REDEEM" } });
            for (const redemption of redemptions) {
                const points = Math.abs(redemption.points);
                await tx.rewardAccount.update({ where: { id: redemption.accountId }, data: { balance: { increment: points } } });
                await tx.rewardTransaction.create({
                    data: { accountId: redemption.accountId, type: "RELEASE", points, orderId, memo: "Reservation expired" },
                });
            }
        });
        logger.log(`Expired unpaid order ${order.number}`);
    }
}
async function matureEarnings(prisma) {
    const result = await prisma.sellerEarning.updateMany({
        where: { status: "PENDING", availableAt: { lte: new Date() } },
        data: { status: "AVAILABLE" },
    });
    if (result.count)
        logger.log(`Matured ${result.count} earnings`);
}
async function completeReturnWindows(prisma) {
    const settings = await (0, settings_1.loadSettings)(prisma);
    const orders = await prisma.order.findMany({
        where: { status: "DELIVERED" },
        include: { sellerOrders: true },
    });
    for (const order of orders) {
        const ready = order.sellerOrders.every((row) => row.status === "DELIVERED" &&
            row.deliveredAt &&
            row.deliveredAt.getTime() + settings.returnWindowDays * 86400000 < Date.now());
        if (ready)
            await prisma.order.update({ where: { id: order.id }, data: { status: "COMPLETED" } });
    }
}
async function expireRewardPoints(prisma) {
    const settings = await (0, settings_1.loadSettings)(prisma);
    if (settings.rewardsExpiryDays <= 0)
        return;
    const cutoff = new Date(Date.now() - settings.rewardsExpiryDays * 86400000);
    const earns = await prisma.rewardTransaction.findMany({
        where: { type: "EARN", createdAt: { lt: cutoff } },
        take: 100,
        orderBy: { createdAt: "asc" },
    });
    for (const earn of earns) {
        const marker = `expired:${earn.id}`;
        const done = await prisma.rewardTransaction.findFirst({ where: { memo: marker } });
        if (done)
            continue;
        await prisma.$transaction(async (tx) => {
            const again = await tx.rewardTransaction.findFirst({ where: { memo: marker } });
            if (again)
                return;
            const account = await tx.rewardAccount.findUnique({ where: { id: earn.accountId } });
            const take = Math.min(account?.balance ?? 0, Math.max(0, earn.points));
            if (take > 0 && account) {
                await tx.rewardAccount.update({ where: { id: account.id }, data: { balance: { decrement: take } } });
            }
            await tx.rewardTransaction.create({
                data: { accountId: earn.accountId, type: "REVERSE", points: -take, orderId: earn.orderId, memo: marker },
            });
        });
    }
}
async function processOutbox(prisma, search) {
    const events = await prisma.outboxEvent.findMany({ where: { processedAt: null }, take: 40, orderBy: { createdAt: "asc" } });
    for (const event of events) {
        try {
            const payload = event.payload;
            if (event.type === "catalog.changed" && payload.productId)
                await search.syncProduct(payload.productId);
            await prisma.outboxEvent.update({ where: { id: event.id }, data: { processedAt: new Date() } });
        }
        catch (error) {
            logger.warn(`Outbox ${event.id} will retry: ${error instanceof Error ? error.message : "unknown"}`);
        }
    }
}
async function startScheduler(prisma, search, rollup) {
    const tick = async () => {
        await runMaintenance(prisma, search);
        await rollup(new Date());
    };
    if (process.env.REDIS_URL) {
        const connection = new ioredis_1.default(process.env.REDIS_URL, {
            maxRetriesPerRequest: null,
            connectTimeout: 2000,
            lazyConnect: true,
        });
        connection.on("error", () => undefined);
        try {
            await connection.connect();
            await connection.ping();
            const queue = new bullmq_1.Queue("orders", { connection });
            new bullmq_1.Worker("orders", () => tick(), { connection });
            await queue.add("maintenance", {}, { repeat: { every: 30_000 }, jobId: "maintenance" });
            logger.log("BullMQ maintenance queue connected");
            return;
        }
        catch {
            logger.warn("Redis is not reachable. Maintenance is running in-process.");
            connection.disconnect();
        }
    }
    await tick();
    setInterval(() => {
        tick().catch((error) => logger.error(error instanceof Error ? error.message : "maintenance failed"));
    }, 30_000);
}
//# sourceMappingURL=maintenance.js.map