import { Body, Controller, Get, Header, Param, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { couponCreateSchema, payoutPaidSchema, sellerDecisionSchema } from "@kracs/validation";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser, Permissions, Roles } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { AdminService } from "./admin.service";

@ApiTags("admin")
@Roles("ADMIN_STAFF", "SUPER_ADMIN")
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("overview")
  overview(@Query("from") from?: string, @Query("to") to?: string, @Query("sellerId") sellerId?: string) {
    return this.admin.overview({ from, to, sellerId });
  }

  @Get("sellers")
  sellers() {
    return this.admin.sellers();
  }

  @Post("sellers/:id/approve")
  approve(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body(new ZodPipe(sellerDecisionSchema)) body: { commissionRateBps?: number; reason?: string },
  ) {
    return this.admin.decide(user, id, "APPROVED", body.commissionRateBps, body.reason);
  }

  @Post("sellers/:id/reject")
  reject(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body(new ZodPipe(sellerDecisionSchema)) body: { reason?: string },
  ) {
    return this.admin.decide(user, id, "REJECTED", undefined, body.reason);
  }

  @Post("sellers/:id/block")
  block(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.decide(user, id, "BLOCKED");
  }

  @Get("customers")
  customers() {
    return this.admin.customers();
  }

  @Post("customers/:id/block")
  blockCustomer(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.blockCustomer(user, id);
  }

  @Get("products")
  products() {
    return this.admin.products();
  }

  @Get("inventory")
  inventory() {
    return this.admin.inventory();
  }

  @Post("inventory/:variantId/adjust")
  adjust(
    @CurrentUser() user: AuthUser,
    @Param("variantId") variantId: string,
    @Body() body: { delta?: number; reason?: string },
  ) {
    return this.admin.adjustStock(user, variantId, Number(body.delta), body.reason || "");
  }

  @Get("tickets")
  tickets() {
    return this.admin.tickets();
  }

  @Get("delivery-rules")
  deliveryRules() {
    return this.admin.deliveryRules();
  }

  @Post("products/:id/moderate")
  moderate(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { status: "ACTIVE" | "ARCHIVED" | "PENDING_REVIEW" }) {
    return this.admin.moderate(user, id, body.status);
  }

  @Get("orders")
  orders() {
    return this.admin.listOrders();
  }

  @Post("orders/:id/transition")
  transition(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() body: { to: string; reason?: string; courier?: string; trackingNumber?: string },
  ) {
    return this.admin.transition(user, id, body.to, body);
  }

  @Post("products")
  createProduct(@CurrentUser() user: AuthUser, @Body() body: Parameters<AdminService["createProduct"]>[1]) {
    return this.admin.createProduct(user, body);
  }

  @Post("products/:id")
  updateProduct(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: Parameters<AdminService["updateProduct"]>[2]) {
    return this.admin.updateProduct(user, id, body);
  }

  @Post("products/:id/delete")
  removeProduct(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.removeProduct(user, id);
  }

  @Post("categories")
  createCategory(@CurrentUser() user: AuthUser, @Body() body: { name?: string; parentId?: string; imageUrl?: string }) {
    return this.admin.createCategory(user, body);
  }

  @Post("categories/:id")
  updateCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { name?: string; parentId?: string | null; imageUrl?: string }) {
    return this.admin.updateCategory(user, id, body);
  }

  @Post("categories/:id/delete")
  removeCategory(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.removeCategory(user, id);
  }

  @Get("inventory/:variantId/history")
  movements(@Param("variantId") variantId: string) {
    return this.admin.movements(variantId);
  }

  @Get("customers/:id")
  customer(@Param("id") id: string) {
    return this.admin.customer(id);
  }

  @Post("coupons/:id/active")
  setCouponActive(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { active?: boolean }) {
    return this.admin.setCouponActive(user, id, Boolean(body.active));
  }

  @Get("rewards")
  rewards() {
    return this.admin.rewards();
  }

  @Post("rewards/settings")
  updateRewards(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.admin.updateRewards(user, body);
  }

  @Get("buy-later")
  buyLater() {
    return this.admin.buyLater();
  }

  @Post("buy-later/settings")
  updateBuyLater(@CurrentUser() user: AuthUser, @Body() body: { enabled?: number; providerName?: string }) {
    return this.admin.updateBuyLater(user, body);
  }

  @Get("coupons")
  coupons() {
    return this.admin.coupons();
  }

  @Post("coupons")
  createCoupon(@Body(new ZodPipe(couponCreateSchema)) body: Parameters<AdminService["createCoupon"]>[0]) {
    return this.admin.createCoupon(body);
  }

  @Get("payments")
  payments() {
    return this.admin.payments();
  }

  @Permissions("payouts.manage")
  @Post("payouts/run")
  payouts(@CurrentUser() user: AuthUser) {
    return this.admin.runPayouts(user);
  }

  @Permissions("payouts.manage")
  @Post("payouts/:id/paid")
  paid(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body(new ZodPipe(payoutPaidSchema)) body: { reference: string }) {
    return this.admin.markPayoutPaid(user, id, body.reference);
  }

  @Get("announcements")
  announcements() {
    return this.admin.announcements();
  }

  @Post("announcements")
  saveAnnouncement(@CurrentUser() user: AuthUser, @Body() body: { id?: string; title?: string; body?: string; published?: boolean }) {
    return this.admin.saveAnnouncement(user, body);
  }

  @Post("announcements/:id/delete")
  deleteAnnouncement(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.deleteAnnouncement(user, id);
  }

  @Get("categories")
  categories() {
    return this.admin.categories();
  }

  @Get("reviews")
  reviews() {
    return this.admin.reviews();
  }

  @Get("referrals")
  referrals() {
    return this.admin.referrals();
  }

  @Get("referral-codes")
  referralCodes() {
    return this.admin.referralCodes();
  }

  @Get("roles")
  roles() {
    return this.admin.roles();
  }

  @Post("tickets/:id/close")
  closeTicket(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.closeTicket(user, id);
  }

  @Get("search")
  search(@Query("q") q = "") {
    return this.admin.search(q);
  }

  @Get("audit")
  audit() {
    return this.admin.audit();
  }

  @Get("reports/sales.csv")
  @Header("content-type", "text/csv")
  salesCsv() {
    return this.admin.salesCsv();
  }
}
