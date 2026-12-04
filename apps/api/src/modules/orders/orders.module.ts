import { Module } from "@nestjs/common";
import { NotifyService } from "../../integrations/notify";
import { PaymentsModule } from "../payments/payments.module";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  imports: [PaymentsModule],
  controllers: [OrdersController],
  providers: [OrdersService, NotifyService],
  exports: [OrdersService],
})
export class OrdersModule {}
