import { Body, Controller, Get, Header, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { couponCreateSchema, createProductSchema, offlineSaleSchema, stockAdjustSchema } from "@kracs/validation";
import { z } from "zod";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser, Roles } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { SellersService } from "./sellers.service";

const bankSchema = z.object({
  accountName: z.string().min(2),
  accountNumber: z.string().min(6).max(20),
  ifsc: z.string().min(8).max(16),
});

@ApiTags("seller")
@Roles("SELLER")
@Controller("seller")
export class SellersController {
  constructor(private readonly sellers: SellersService) {}

  @Get("overview")
  overview(@CurrentUser() user: AuthUser, @Query("from") from?: string, @Query("to") to?: string) {
    return this.sellers.overview(user, from, to);
  }

  @Get("reviews")
  reviews(@CurrentUser() user: AuthUser) {
    return this.sellers.reviews(user);
  }

  @Get("coupons")
  coupons(@CurrentUser() user: AuthUser) {
    return this.sellers.coupons(user);
  }

  @Post("coupons")
  createCoupon(@CurrentUser() user: AuthUser, @Body(new ZodPipe(couponCreateSchema)) body: Parameters<SellersService["createCoupon"]>[1]) {
    return this.sellers.createCoupon(user, body);
  }

  @Get("reports/sales.csv")
  @Header("Content-Type", "text/csv; charset=utf-8")
  salesCsv(@CurrentUser() user: AuthUser) {
    return this.sellers.salesCsv(user);
  }

  @Post("profile")
  updateProfile(@CurrentUser() user: AuthUser, @Body() body: { description?: string }) {
    return this.sellers.updateProfile(user, body?.description || "");
  }

  @Get("products")
  products(@CurrentUser() user: AuthUser) {
    return this.sellers.products(user);
  }

  @Post("products")
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(createProductSchema)) body: Parameters<SellersService["createProduct"]>[1]) {
    return this.sellers.createProduct(user, body);
  }

  @Post("imports")
  imports(@CurrentUser() user: AuthUser, @Body() body: { csv: string }) {
    return this.sellers.importCsv(user, body.csv || "");
  }

  @Get("inventory")
  inventory(@CurrentUser() user: AuthUser) {
    return this.sellers.inventory(user);
  }

  @Get("inventory/movements")
  movements(@CurrentUser() user: AuthUser) {
    return this.sellers.movements(user);
  }

  @Post("inventory/adjust")
  adjust(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(stockAdjustSchema)) body: { variantId: string; onHandDelta: number; reason: string; type: "ADJUSTMENT" | "RESTOCK" | "DAMAGE" },
  ) {
    return this.sellers.adjust(user, body);
  }

  @Get("finance")
  finance(@CurrentUser() user: AuthUser) {
    return this.sellers.finance(user);
  }

  @Post("offline-sales")
  offline(@CurrentUser() user: AuthUser, @Body(new ZodPipe(offlineSaleSchema)) body: Parameters<SellersService["offlineSale"]>[1]) {
    return this.sellers.offlineSale(user, body);
  }

  @Get("profile")
  profile(@CurrentUser() user: AuthUser) {
    return this.sellers.profile(user);
  }

  @Post("bank")
  bank(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(bankSchema)) body: { accountName: string; accountNumber: string; ifsc: string },
  ) {
    return this.sellers.saveBank(user, body);
  }
}
