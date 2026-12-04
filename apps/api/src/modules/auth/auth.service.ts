import { randomInt, timingSafeEqual } from "node:crypto";
import { BadRequestException, HttpException, Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../../prisma/prisma.service";
import type { AuthUser } from "../../common/auth-user";
import { randomToken, sha256 } from "../../common/crypto";
import { hashPassword, verifyPassword } from "../../common/password";
import { rateLimit } from "../../common/rate-limit";
import { slugify } from "../../common/slug";
import { maskPhone, otpTtlMs, smsProvider } from "./sms";

const RESEND_WAIT_MS = 30_000;

const userInclude = {
  customer: true,
  seller: true,
  roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
} as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    account: "CUSTOMER" | "SELLER";
    businessName?: string;
    referralCode?: string;
  }) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: input.email.toLowerCase() }, ...(input.phone ? [{ phone: input.phone }] : [])] },
    });
    if (existing) throw new BadRequestException("An account with this email or phone already exists.");
    if (input.account === "SELLER" && !input.businessName) {
      throw new BadRequestException("A business name is required for a seller account.");
    }
    const passwordHash = await hashPassword(input.password);
    const roleName = input.account === "SELLER" ? "SELLER" : "CUSTOMER";
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: roleName } });
    const customerRole = input.account === "SELLER" ? await this.prisma.role.findUnique({ where: { name: "CUSTOMER" } }) : null;
    const user = await this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
        passwordHash,
        roles: {
          create: [{ roleId: role.id }, ...(customerRole ? [{ roleId: customerRole.id }] : [])],
        },
        customer: { create: { rewards: { create: {} }, referral: { create: { code: slugify(input.name).slice(0, 12).toUpperCase() } } } },
        seller:
          input.account === "SELLER"
            ? { create: { businessName: input.businessName!, slug: slugify(input.businessName!) } }
            : undefined,
      },
      include: userInclude,
    });
    if (input.referralCode && user.customer) {
      const code = await this.prisma.referralCode.findUnique({ where: { code: input.referralCode.toUpperCase() } });
      if (code?.customerId === user.customer.id) {
        await this.prisma.auditLog.create({
          data: { actorId: user.id, action: "referral.self", entity: "ReferralCode", entityId: code.id, after: { code: code.code } },
        });
      } else if (code) {
        await this.prisma.referral.create({
          data: { code: code.code, referrerId: code.customerId, referredId: user.customer.id },
        });
      }
    }
    return this.issue(user);
  }

  async login(email: string, password: string, ip?: string) {
    rateLimit(`login:${ip}:${email.toLowerCase()}`, 8, 10 * 60 * 1000);
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() }, include: userInclude });
    if (!user?.passwordHash) throw new UnauthorizedException("Email or password is incorrect.");
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException("This account is locked for a few minutes. Try again shortly.");
    }
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      const attempts = user.failedAttempts + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: attempts,
          lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      throw new UnauthorizedException("Email or password is incorrect.");
    }
    if (user.status === "BLOCKED") throw new UnauthorizedException("This account cannot sign in.");
    await this.prisma.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null } });
    return this.issue(user);
  }

  async requestOtp(phone: string, ip?: string) {
    rateLimit(`otp-ip:${ip || "unknown"}`, 8, 10 * 60 * 1000);
    rateLimit(`otp-phone:${phone}`, 5, 10 * 60 * 1000);
    const latest = await this.prisma.otpRequest.findFirst({
      where: { identifier: phone },
      orderBy: { createdAt: "desc" },
    });
    if (latest && Date.now() - latest.createdAt.getTime() < RESEND_WAIT_MS) {
      throw new HttpException("Please wait before requesting another code.", 429);
    }
    const provider = smsProvider();
    if (!provider && process.env.NODE_ENV === "production") {
      throw new ServiceUnavailableException("Text messages are not set up yet. Please try again later.");
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await this.prisma.$transaction([
      this.prisma.otpRequest.deleteMany({ where: { identifier: phone } }),
      this.prisma.otpRequest.create({
        data: { identifier: phone, codeHash: sha256(code), expiresAt: new Date(Date.now() + otpTtlMs()) },
      }),
    ]);
    if (provider) {
      try {
        await provider.send(phone, code);
      } catch {
        await this.prisma.otpRequest.deleteMany({ where: { identifier: phone } });
        throw new ServiceUnavailableException("We could not send a text message. Please try again.");
      }
      return { sent: true, delivery: "sms" as const, retryAfter: RESEND_WAIT_MS / 1000, masked: maskPhone(phone) };
    }
    return { sent: true, delivery: "development" as const, retryAfter: RESEND_WAIT_MS / 1000, masked: maskPhone(phone), devCode: code };
  }

  async verifyOtp(phone: string, code: string, name?: string) {
    rateLimit(`otp-verify:${phone}`, 10, 10 * 60 * 1000);
    const otp = await this.prisma.otpRequest.findFirst({
      where: { identifier: phone },
      orderBy: { createdAt: "desc" },
    });
    if (!otp) throw new UnauthorizedException("That code is incorrect. Request a new one.");
    if (otp.expiresAt <= new Date()) {
      await this.prisma.otpRequest.delete({ where: { id: otp.id } }).catch(() => undefined);
      throw new UnauthorizedException("That code has expired. Request a new one.");
    }
    if (otp.attempts >= 5) throw new UnauthorizedException("Too many incorrect attempts. Request a new code.");
    const expected = Buffer.from(otp.codeHash);
    const actual = Buffer.from(sha256(code));
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      await this.prisma.otpRequest.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw new UnauthorizedException("That code is incorrect.");
    }
    const consumed = await this.prisma.otpRequest.deleteMany({ where: { id: otp.id, codeHash: otp.codeHash } });
    if (consumed.count !== 1) throw new UnauthorizedException("That code is incorrect. Request a new one.");

    let user = await this.prisma.user.findUnique({ where: { phone }, include: userInclude });
    let isNew = false;
    if (!user) {
      const role = await this.prisma.role.findUniqueOrThrow({ where: { name: "CUSTOMER" } });
      const preferred = `KR${phone.slice(-6)}`;
      const taken = await this.prisma.referralCode.findUnique({ where: { code: preferred } });
      const referral = taken ? `KR${phone.slice(-4)}${randomInt(10, 99)}` : preferred;
      const displayName = name?.trim() || `Shopper ${phone.slice(-4)}`;
      isNew = true;
      user = await this.prisma.user.create({
        data: {
          name: displayName,
          phone,
          roles: { create: { roleId: role.id } },
          customer: { create: { rewards: { create: {} }, referral: { create: { code: referral } } } },
        },
        include: userInclude,
      });
    }
    if (user.status === "BLOCKED") throw new UnauthorizedException("This account cannot sign in.");
    const session = await this.issue(user);
    return { ...session, isNew };
  }

  async refresh(token: string | undefined) {
    if (!token) throw new UnauthorizedException("Sign in to continue.");
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row) throw new UnauthorizedException("Sign in to continue.");
    if (row.revokedAt || row.expiresAt < new Date()) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: row.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException("Your session ended. Sign in again.");
    }
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: row.userId }, include: userInclude });
    return this.issue(user, row.familyId);
  }

  async logout(token: string | undefined) {
    if (!token) return;
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row) return;
    await this.prisma.refreshToken.updateMany({
      where: { familyId: row.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  toAuthUser(user: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    status: string;
    customer: { id: string; language: string } | null;
    seller: { id: string; status: string } | null;
    roles: Array<{ role: { name: string; permissions: Array<{ permission: { key: string } }> } }>;
  }): AuthUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      roles: user.roles.map((entry) => entry.role.name),
      permissions: user.roles.flatMap((entry) => entry.role.permissions.map((item) => item.permission.key)),
      customerId: user.customer?.id ?? null,
      sellerId: user.seller?.id ?? null,
      sellerStatus: user.seller?.status ?? null,
      language: user.customer?.language ?? "en",
    };
  }

  private async issue(
    user: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      status: string;
      customer: { id: string; language: string } | null;
      seller: { id: string; status: string } | null;
      roles: Array<{ role: { name: string; permissions: Array<{ permission: { key: string } }> } }>;
    },
    familyId = randomToken(16),
  ) {
    const authUser = this.toAuthUser(user);
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        roles: authUser.roles,
        sellerId: authUser.sellerId,
        customerId: authUser.customerId,
      },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: "15m" },
    );
    const refreshToken = randomToken(32);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    return { user: authUser, accessToken, refreshToken };
  }
}
