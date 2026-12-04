import { Module } from "@nestjs/common";
import { NotifyService } from "../../integrations/notify";
import { PaymentGateway } from "../../integrations/gateway";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentGateway, NotifyService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
