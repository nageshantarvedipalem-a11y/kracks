import { Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../../common/auth-user";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  list(user: AuthUser) {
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

  async open(user: AuthUser, input: { subject: string; body: string; orderId?: string }) {
    if (!user.customerId) throw new NotFoundException("A customer profile is required.");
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

  async reply(user: AuthUser, ticketId: string, body: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException("Ticket was not found.");
    const staff = user.roles.includes("SUPER_ADMIN") || user.roles.includes("ADMIN_STAFF");
    if (!staff && ticket.customerId !== user.customerId) throw new NotFoundException("Ticket was not found.");
    const message = await this.prisma.chatMessage.create({ data: { ticketId, senderId: user.id, body } });
    await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: staff ? "ASSIGNED" : "OPEN", assigneeId: staff ? user.id : ticket.assigneeId },
    });
    return message;
  }

  async close(user: AuthUser, ticketId: string) {
    if (!user.roles.includes("SUPER_ADMIN") && !user.roles.includes("ADMIN_STAFF")) {
      throw new NotFoundException("Ticket was not found.");
    }
    return this.prisma.supportTicket.update({ where: { id: ticketId }, data: { status: "CLOSED" } });
  }
}
