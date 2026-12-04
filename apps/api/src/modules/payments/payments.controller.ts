import { Body, Controller, Headers, Post, Req } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { verifyPaymentSchema } from "@kracs/validation";
import type { RawBodyRequest } from "@nestjs/common";
import type { Request } from "express";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser, Public } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { PaymentsService } from "./payments.service";

@ApiTags("payments")
@Controller("payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post("verify")
  verify(
    @Body(new ZodPipe(verifyPaymentSchema))
    body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
  ) {
    return this.payments.verify(body);
  }

  @Post("mock-capture")
  mock(@CurrentUser() user: AuthUser, @Body() body: { orderId: string }) {
    return this.payments.mockCapture(body.orderId, user.customerId || "");
  }

  @Public()
  @Post("webhook")
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers("x-razorpay-signature") signature: string | undefined,
    @Body() body: Parameters<PaymentsService["webhook"]>[2],
  ) {
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(body));
    return this.payments.webhook(raw, signature, body);
  }
}
