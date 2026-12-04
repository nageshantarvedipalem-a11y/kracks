import { Module } from "@nestjs/common";
import { NotifyService } from "../../integrations/notify";
import { OrdersModule } from "../orders/orders.module";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";

@Module({
  imports: [OrdersModule],
  controllers: [AdminController],
  providers: [AdminService, NotifyService],
  exports: [AdminService],
})
export class AdminModule {}
