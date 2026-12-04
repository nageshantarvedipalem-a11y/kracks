import { Module } from "@nestjs/common";
import { SearchIndex } from "../../integrations/search";
import { SellersController } from "./sellers.controller";
import { SellersService } from "./sellers.service";

@Module({
  controllers: [SellersController],
  providers: [SellersService, SearchIndex],
})
export class SellersModule {}
