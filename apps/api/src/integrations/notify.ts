import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class NotifyService {
  private readonly logger = new Logger(NotifyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async send(userId: string, title: string, body: string, channels: string[] = ["IN_APP", "EMAIL"]) {
    await this.prisma.notification.create({
      data: { userId, channel: "IN_APP", title, body },
    });
    for (const channel of channels) {
      this.logger.log(`${channel} -> ${userId}: ${title} — ${body}`);
    }
  }
}
