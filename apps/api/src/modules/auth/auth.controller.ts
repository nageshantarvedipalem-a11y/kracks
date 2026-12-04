import { Body, Controller, Get, Post, Req, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { loginSchema, otpRequestSchema, otpVerifySchema, registerSchema } from "@kracs/validation";
import type { Request, Response } from "express";
import { clearSessionCookies, writeSessionCookies } from "../../common/cookies";
import { CurrentUser, Public } from "../../common/decorators";
import type { AuthUser } from "../../common/auth-user";
import { ZodPipe } from "../../common/zod.pipe";
import { CartService } from "../cart/cart.service";
import { AuthService } from "./auth.service";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cart: CartService,
  ) {}

  @Public()
  @Post("register")
  async register(
    @Body(new ZodPipe(registerSchema)) body: ReturnType<typeof registerSchema.parse>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.register(body);
    writeSessionCookies(res, session.accessToken, session.refreshToken, session.user.roles);
    if (session.user.customerId) await this.cart.mergeGuest(session.user.customerId, req.cookies?.kracs_guest);
    return { user: session.user, accessToken: session.accessToken };
  }

  @Public()
  @Post("login")
  async login(
    @Body(new ZodPipe(loginSchema)) body: ReturnType<typeof loginSchema.parse>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.login(body.email, body.password, req.ip);
    writeSessionCookies(res, session.accessToken, session.refreshToken, session.user.roles);
    if (session.user.customerId) await this.cart.mergeGuest(session.user.customerId, req.cookies?.kracs_guest);
    return { user: session.user, accessToken: session.accessToken };
  }

  @Public()
  @Post("otp/request")
  requestOtp(@Body(new ZodPipe(otpRequestSchema)) body: { phone: string }, @Req() req: Request) {
    return this.auth.requestOtp(body.phone, req.ip);
  }

  @Public()
  @Post("otp/verify")
  async verifyOtp(
    @Body(new ZodPipe(otpVerifySchema)) body: { phone: string; code: string; name?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.verifyOtp(body.phone, body.code, body.name);
    writeSessionCookies(res, session.accessToken, session.refreshToken, session.user.roles);
    if (session.user.customerId) await this.cart.mergeGuest(session.user.customerId, req.cookies?.kracs_guest);
    return { user: session.user, accessToken: session.accessToken, isNew: session.isNew };
  }

  @Public()
  @Post("refresh")
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.auth.refresh(req.cookies?.kracs_refresh || req.body?.refreshToken);
    writeSessionCookies(res, session.accessToken, session.refreshToken, session.user.roles);
    return { user: session.user, accessToken: session.accessToken };
  }

  @Public()
  @Post("logout")
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.kracs_refresh || req.body?.refreshToken);
    clearSessionCookies(res);
    return { ok: true };
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return { user };
  }
}
