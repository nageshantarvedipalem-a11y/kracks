import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { reviewSchema, transitionSchema } from "@kracs/validation";
import type { AuthUser } from "../../common/auth-user";
import { CurrentUser, Roles } from "../../common/decorators";
import { ZodPipe } from "../../common/zod.pipe";
import { OrdersService } from "./orders.service";

const sellerTransitionSchema = transitionSchema.extend({ restock: z.boolean().optional() });

@ApiTags("orders")
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get("orders")
  list(@CurrentUser() user: AuthUser) {
    return this.orders.listForCustomer(user.customerId || "");
  }

  @Get("orders/:id")
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.orders.getForCustomer(user.customerId || "", id);
  }

  @Post("orders/:id/cancel")
  cancel(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { sellerOrderId?: string }) {
    return this.orders.cancelForCustomer(user, id, body.sellerOrderId);
  }

  @Post("orders/:id/returns")
  returns(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() body: { sellerOrderId: string; reason: string },
  ) {
    return this.orders.requestReturn(user, id, body.sellerOrderId, body.reason || "Return requested");
  }

  @Post("reviews")
  review(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(reviewSchema)) body: { orderItemId: string; rating: number; body: string },
  ) {
    return this.orders.review(user, body.orderItemId, body.rating, body.body);
  }

  @Roles("SELLER")
  @Get("seller/orders")
  sellerList(@CurrentUser() user: AuthUser) {
    return this.orders.listForSeller(user.sellerId || "");
  }

  @Roles("SELLER")
  @Get("seller/orders/:id")
  sellerGet(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.orders.getForSeller(user.sellerId || "", id);
  }

  @Roles("SELLER")
  @Post("seller/orders/:id/transition")
  sellerTransition(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body(new ZodPipe(sellerTransitionSchema))
    body: { to: string; reason?: string; courier?: string; trackingNumber?: string; restock?: boolean },
  ) {
    return this.orders.transition(user, id, body.to, body);
  }
}
