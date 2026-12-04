import { Body, Controller, Delete, Get, Param, Patch, Post, Req, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { cartItemSchema, cartQtySchema, couponSchema } from "@kracs/validation";
import type { Request, Response } from "express";
import { writeGuestCookie } from "../../common/cookies";
import { CurrentUser } from "../../common/decorators";
import type { AuthUser } from "../../common/auth-user";
import { ZodPipe } from "../../common/zod.pipe";
import { CartService } from "./cart.service";

@ApiTags("cart")
@Controller("cart")
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  view(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.cart.view({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest });
  }

  @Post("items")
  async add(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body(new ZodPipe(cartItemSchema)) body: { variantId: string; quantity: number },
  ) {
    const result = await this.cart.add(
      { customerId: user.customerId, guestToken: req.cookies?.kracs_guest },
      body.variantId,
      body.quantity,
    );
    if (!user.customerId && result.guestToken) writeGuestCookie(res, result.guestToken);
    const { guestToken: _guest, ...view } = result;
    return view;
  }

  @Patch("items/:id")
  update(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Param("id") id: string,
    @Body(new ZodPipe(cartQtySchema)) body: { quantity: number },
  ) {
    return this.cart.updateQty({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id, body.quantity);
  }

  @Delete("items/:id")
  remove(@CurrentUser() user: AuthUser, @Req() req: Request, @Param("id") id: string) {
    return this.cart.remove({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id);
  }

  @Post("items/:id/save")
  save(@CurrentUser() user: AuthUser, @Req() req: Request, @Param("id") id: string) {
    return this.cart.saveForLater({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id, true);
  }

  @Post("items/:id/restore")
  restore(@CurrentUser() user: AuthUser, @Req() req: Request, @Param("id") id: string) {
    return this.cart.saveForLater({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id, false);
  }

  @Post("coupon")
  coupon(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Body(new ZodPipe(couponSchema)) body: { code: string },
  ) {
    return this.cart.applyCoupon({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, body.code);
  }

  @Delete("coupon")
  clearCoupon(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.cart.clearCoupon({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest });
  }
}
