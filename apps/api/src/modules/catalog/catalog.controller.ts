import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Public } from "../../common/decorators";
import { CatalogService } from "./catalog.service";

@ApiTags("catalog")
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Public()
  @Get("home")
  home() {
    return this.catalog.home();
  }

  @Public()
  @Get("categories")
  categories() {
    return this.catalog.categories();
  }

  @Public()
  @Get("products")
  products(
    @Query("q") q?: string,
    @Query("category") category?: string,
    @Query("min") min?: string,
    @Query("max") max?: string,
    @Query("sort") sort?: string,
    @Query("page") page?: string,
  ) {
    return this.catalog.products({
      q,
      category,
      min: min ? Number(min) : undefined,
      max: max ? Number(max) : undefined,
      sort,
      page: page ? Number(page) : 1,
    });
  }

  @Public()
  @Get("search")
  search(@Query("q") q = "", @Query("category") category?: string, @Query("sort") sort?: string, @Query("page") page?: string) {
    return this.catalog.products({ q, category, sort, page: page ? Number(page) : 1 });
  }

  @Public()
  @Get("search/suggest")
  suggest(@Query("q") q = "") {
    return this.catalog.suggest(q);
  }

  @Public()
  @Get("delivery")
  delivery(@Query("pincode") pincode = "") {
    return this.catalog.delivery(pincode);
  }

  @Public()
  @Get("products/:slug")
  bySlug(@Param("slug") slug: string) {
    return this.catalog.bySlug(slug);
  }
}
