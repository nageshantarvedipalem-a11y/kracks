import { Body, Controller, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { checkoutSchema } from "@kracs/validation";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { CheckoutService } from "./checkout.service";

@ApiTags("checkout")
@Controller("checkout")
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post("quote")
  quote(@CurrentUser() user: AuthUser, @Body(new ZodPipe(checkoutSchema)) body: Parameters<CheckoutService["quote"]>[1]) {
    return this.checkout.quote(user, body);
  }

  @Post()
  place(@CurrentUser() user: AuthUser, @Body(new ZodPipe(checkoutSchema)) body: Parameters<CheckoutService["place"]>[1]) {
    return this.checkout.place(user, body);
  }
}
