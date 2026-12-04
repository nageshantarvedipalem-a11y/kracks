import { Module } from "@nestjs/common";
import { SearchIndex } from "../../integrations/search";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";

@Module({
  controllers: [CatalogController],
  providers: [CatalogService, SearchIndex],
  exports: [CatalogService, SearchIndex],
})
export class CatalogModule {}
