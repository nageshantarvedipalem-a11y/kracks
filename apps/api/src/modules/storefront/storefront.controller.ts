import { Body, Controller, Delete, Get, Param, Patch, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags } from "@nestjs/swagger";
import { addressSchema } from "@kracs/validation";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser, Public } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { StorefrontService } from "./storefront.service";

@ApiTags("account")
@Controller()
export class StorefrontController {
  constructor(private readonly storefront: StorefrontService) {}

  @Public()
  @Get("rewards/programme")
  programme() {
    return this.storefront.programme();
  }

  @Public()
  @Get("referrals/programme")
  referralProgramme() {
    return this.storefront.referralProgramme();
  }

  @Get("referrals/me")
  referralSummary(@CurrentUser() user: AuthUser) {
    return this.storefront.referralSummary(user);
  }

  @Get("rewards/wallet")
  wallet(@CurrentUser() user: AuthUser) {
    return this.storefront.wallet(user);
  }

  @Public()
  @Get("marketplace")
  marketplace() {
    return this.storefront.marketplace();
  }

  @Public()
  @Get("buy-later/programme")
  buyLaterProgramme() {
    return this.storefront.buyLaterProgramme();
  }

  @Get("buy-later/me")
  buyLaterAccount(@CurrentUser() user: AuthUser) {
    return this.storefront.buyLaterAccount(user);
  }

  @Post("buy-later/applications")
  buyLaterApply(@CurrentUser() user: AuthUser, @Body() body: { consent?: boolean }) {
    return this.storefront.buyLaterApply(user, body?.consent === true);
  }

  @Get("account")
  account(@CurrentUser() user: AuthUser) {
    return this.storefront.account(user);
  }

  @Patch("account")
  language(@CurrentUser() user: AuthUser, @Body() body: { language: string }) {
    return this.storefront.setLanguage(user, body.language === "hi" ? "hi" : "en");
  }

  @Post("account/addresses")
  address(@CurrentUser() user: AuthUser, @Body(new ZodPipe(addressSchema)) body: Parameters<StorefrontService["saveAddress"]>[1]) {
    return this.storefront.saveAddress(user, body);
  }

  @Patch("account/addresses/:id")
  updateAddress(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body(new ZodPipe(addressSchema.partial())) body: Parameters<StorefrontService["updateAddress"]>[2]) {
    return this.storefront.updateAddress(user, id, body);
  }

  @Delete("account/addresses/:id")
  deleteAddress(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.storefront.deleteAddress(user, id);
  }

  @Get("wishlist")
  wishlist(@CurrentUser() user: AuthUser) {
    return this.storefront.wishlist(user);
  }

  @Post("wishlist")
  toggle(@CurrentUser() user: AuthUser, @Body() body: { variantId: string }) {
    return this.storefront.toggleWishlist(user, body.variantId);
  }

  @Get("notifications")
  notifications(@CurrentUser() user: AuthUser) {
    return this.storefront.notifications(user);
  }

  @Post("notifications/:id/read")
  read(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.storefront.readNotification(user, id);
  }

  @Post("uploads")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.storefront.saveUpload(file, "public");
  }
}
