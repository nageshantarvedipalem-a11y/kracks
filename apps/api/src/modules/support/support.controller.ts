import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { messageSchema, ticketSchema } from "@kracs/validation";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser, Roles } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { SupportService } from "./support.service";

@ApiTags("support")
@Controller()
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get("support/tickets")
  list(@CurrentUser() user: AuthUser) {
    return this.support.list(user);
  }

  @Post("support/tickets")
  open(@CurrentUser() user: AuthUser, @Body(new ZodPipe(ticketSchema)) body: { subject: string; body: string; orderId?: string }) {
    return this.support.open(user, body);
  }

  @Post("support/tickets/:id/messages")
  reply(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body(new ZodPipe(messageSchema)) body: { body: string }) {
    return this.support.reply(user, id, body.body);
  }

  @Roles("ADMIN_STAFF", "SUPER_ADMIN")
  @Post("admin/support/:id/close")
  close(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.close(user, id);
  }

  @Roles("ADMIN_STAFF", "SUPER_ADMIN")
  @Get("admin/support")
  adminList(@CurrentUser() user: AuthUser) {
    return this.support.list(user);
  }
}
