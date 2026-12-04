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
exports.SupportService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let SupportService = class SupportService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    list(user) {
        if (user.roles.includes("SUPER_ADMIN") || user.roles.includes("ADMIN_STAFF")) {
            return this.prisma.supportTicket.findMany({
                orderBy: { updatedAt: "desc" },
                include: { messages: true, customer: { include: { user: true } } },
            });
        }
        return this.prisma.supportTicket.findMany({
            where: { customerId: user.customerId || "" },
            orderBy: { updatedAt: "desc" },
            include: { messages: true },
        });
    }
    async open(user, input) {
        if (!user.customerId)
            throw new common_1.NotFoundException("A customer profile is required.");
        return this.prisma.supportTicket.create({
            data: {
                customerId: user.customerId,
                subject: input.subject,
                orderId: input.orderId,
                messages: { create: { senderId: user.id, body: input.body } },
            },
            include: { messages: true },
        });
    }
    async reply(user, ticketId, body) {
        const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
        if (!ticket)
            throw new common_1.NotFoundException("Ticket was not found.");
        const staff = user.roles.includes("SUPER_ADMIN") || user.roles.includes("ADMIN_STAFF");
        if (!staff && ticket.customerId !== user.customerId)
            throw new common_1.NotFoundException("Ticket was not found.");
        const message = await this.prisma.chatMessage.create({ data: { ticketId, senderId: user.id, body } });
        await this.prisma.supportTicket.update({
            where: { id: ticketId },
            data: { status: staff ? "ASSIGNED" : "OPEN", assigneeId: staff ? user.id : ticket.assigneeId },
        });
        return message;
    }
    async close(user, ticketId) {
        if (!user.roles.includes("SUPER_ADMIN") && !user.roles.includes("ADMIN_STAFF")) {
            throw new common_1.NotFoundException("Ticket was not found.");
        }
        return this.prisma.supportTicket.update({ where: { id: ticketId }, data: { status: "CLOSED" } });
    }
};
exports.SupportService = SupportService;
exports.SupportService = SupportService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SupportService);
//# sourceMappingURL=support.service.js.map