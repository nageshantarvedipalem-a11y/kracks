import { Module } from "@nestjs/common";
import { NotifyService } from "../../integrations/notify";
import { PaymentGateway } from "../../integrations/gateway";
import { CartModule } from "../cart/cart.module";
import { CheckoutController } from "./checkout.controller";
import { CheckoutService } from "./checkout.service";

@Module({
  imports: [CartModule],
  controllers: [CheckoutController],
  providers: [CheckoutService, PaymentGateway, NotifyService],
  exports: [CheckoutService, PaymentGateway, NotifyService],
})
export class CheckoutModule {}
