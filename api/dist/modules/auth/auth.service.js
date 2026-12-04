"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const node_crypto_1 = require("node:crypto");
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const prisma_service_1 = require("../../prisma/prisma.service");
const crypto_1 = require("../../common/crypto");
const password_1 = require("../../common/password");
const rate_limit_1 = require("../../common/rate-limit");
const slug_1 = require("../../common/slug");
const sms_1 = require("./sms");
const RESEND_WAIT_MS = 30_000;
const userInclude = {
    customer: true,
    seller: true,
    roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
};
let AuthService = class AuthService {
    prisma;
    jwt;
    constructor(prisma, jwt) {
        this.prisma = prisma;
        this.jwt = jwt;
    }
    async register(input) {
        const existing = await this.prisma.user.findFirst({
            where: { OR: [{ email: input.email.toLowerCase() }, ...(input.phone ? [{ phone: input.phone }] : [])] },
        });
        if (existing)
            throw new common_1.BadRequestException("An account with this email or phone already exists.");
        if (input.account === "SELLER" && !input.businessName) {
            throw new common_1.BadRequestException("A business name is required for a seller account.");
        }
        const passwordHash = await (0, password_1.hashPassword)(input.password);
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
                customer: { create: { rewards: { create: {} }, referral: { create: { code: (0, slug_1.slugify)(input.name).slice(0, 12).toUpperCase() } } } },
                seller: input.account === "SELLER"
                    ? { create: { businessName: input.businessName, slug: (0, slug_1.slugify)(input.businessName) } }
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
            }
            else if (code) {
                await this.prisma.referral.create({
                    data: { code: code.code, referrerId: code.customerId, referredId: user.customer.id },
                });
            }
        }
        return this.issue(user);
    }
    async login(email, password, ip) {
        (0, rate_limit_1.rateLimit)(`login:${ip}:${email.toLowerCase()}`, 8, 10 * 60 * 1000);
        const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() }, include: userInclude });
        if (!user?.passwordHash)
            throw new common_1.UnauthorizedException("Email or password is incorrect.");
        if (user.lockedUntil && user.lockedUntil > new Date()) {
            throw new common_1.UnauthorizedException("This account is locked for a few minutes. Try again shortly.");
        }
        const ok = await (0, password_1.verifyPassword)(password, user.passwordHash);
        if (!ok) {
            const attempts = user.failedAttempts + 1;
            await this.prisma.user.update({
                where: { id: user.id },
                data: {
                    failedAttempts: attempts,
                    lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
                },
            });
            throw new common_1.UnauthorizedException("Email or password is incorrect.");
        }
        if (user.status === "BLOCKED")
            throw new common_1.UnauthorizedException("This account cannot sign in.");
        await this.prisma.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null } });
        return this.issue(user);
    }
    async requestOtp(phone, ip) {
        (0, rate_limit_1.rateLimit)(`otp-ip:${ip || "unknown"}`, 8, 10 * 60 * 1000);
        (0, rate_limit_1.rateLimit)(`otp-phone:${phone}`, 5, 10 * 60 * 1000);
        const latest = await this.prisma.otpRequest.findFirst({
            where: { identifier: phone },
            orderBy: { createdAt: "desc" },
        });
        if (latest && Date.now() - latest.createdAt.getTime() < RESEND_WAIT_MS) {
            throw new common_1.HttpException("Please wait before requesting another code.", 429);
        }
        const provider = (0, sms_1.smsProvider)();
        if (!provider && process.env.NODE_ENV === "production") {
            throw new common_1.ServiceUnavailableException("Text messages are not set up yet. Please try again later.");
        }
        const code = String((0, node_crypto_1.randomInt)(0, 1_000_000)).padStart(6, "0");
        await this.prisma.$transaction([
            this.prisma.otpRequest.deleteMany({ where: { identifier: phone } }),
            this.prisma.otpRequest.create({
                data: { identifier: phone, codeHash: (0, crypto_1.sha256)(code), expiresAt: new Date(Date.now() + (0, sms_1.otpTtlMs)()) },
            }),
        ]);
        if (provider) {
            try {
                await provider.send(phone, code);
            }
            catch {
                await this.prisma.otpRequest.deleteMany({ where: { identifier: phone } });
                throw new common_1.ServiceUnavailableException("We could not send a text message. Please try again.");
            }
            return { sent: true, delivery: "sms", retryAfter: RESEND_WAIT_MS / 1000, masked: (0, sms_1.maskPhone)(phone) };
        }
        return { sent: true, delivery: "development", retryAfter: RESEND_WAIT_MS / 1000, masked: (0, sms_1.maskPhone)(phone), devCode: code };
    }
    async verifyOtp(phone, code, name) {
        (0, rate_limit_1.rateLimit)(`otp-verify:${phone}`, 10, 10 * 60 * 1000);
        const otp = await this.prisma.otpRequest.findFirst({
            where: { identifier: phone },
            orderBy: { createdAt: "desc" },
        });
        if (!otp)
            throw new common_1.UnauthorizedException("That code is incorrect. Request a new one.");
        if (otp.expiresAt <= new Date()) {
            await this.prisma.otpRequest.delete({ where: { id: otp.id } }).catch(() => undefined);
            throw new common_1.UnauthorizedException("That code has expired. Request a new one.");
        }
        if (otp.attempts >= 5)
            throw new common_1.UnauthorizedException("Too many incorrect attempts. Request a new code.");
        const expected = Buffer.from(otp.codeHash);
        const actual = Buffer.from((0, crypto_1.sha256)(code));
        if (expected.length !== actual.length || !(0, node_crypto_1.timingSafeEqual)(expected, actual)) {
            await this.prisma.otpRequest.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
            throw new common_1.UnauthorizedException("That code is incorrect.");
        }
        const consumed = await this.prisma.otpRequest.deleteMany({ where: { id: otp.id, codeHash: otp.codeHash } });
        if (consumed.count !== 1)
            throw new common_1.UnauthorizedException("That code is incorrect. Request a new one.");
        let user = await this.prisma.user.findUnique({ where: { phone }, include: userInclude });
        let isNew = false;
        if (!user) {
            const role = await this.prisma.role.findUniqueOrThrow({ where: { name: "CUSTOMER" } });
            const preferred = `KR${phone.slice(-6)}`;
            const taken = await this.prisma.referralCode.findUnique({ where: { code: preferred } });
            const referral = taken ? `KR${phone.slice(-4)}${(0, node_crypto_1.randomInt)(10, 99)}` : preferred;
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
        if (user.status === "BLOCKED")
            throw new common_1.UnauthorizedException("This account cannot sign in.");
        const session = await this.issue(user);
        return { ...session, isNew };
    }
    async refresh(token) {
        if (!token)
            throw new common_1.UnauthorizedException("Sign in to continue.");
        const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: (0, crypto_1.sha256)(token) } });
        if (!row)
            throw new common_1.UnauthorizedException("Sign in to continue.");
        if (row.revokedAt || row.expiresAt < new Date()) {
            await this.prisma.refreshToken.updateMany({
                where: { familyId: row.familyId, revokedAt: null },
                data: { revokedAt: new Date() },
            });
            throw new common_1.UnauthorizedException("Your session ended. Sign in again.");
        }
        await this.prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
        const user = await this.prisma.user.findUniqueOrThrow({ where: { id: row.userId }, include: userInclude });
        return this.issue(user, row.familyId);
    }
    async logout(token) {
        if (!token)
            return;
        const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: (0, crypto_1.sha256)(token) } });
        if (!row)
            return;
        await this.prisma.refreshToken.updateMany({
            where: { familyId: row.familyId, revokedAt: null },
            data: { revokedAt: new Date() },
        });
    }
    toAuthUser(user) {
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
    async issue(user, familyId = (0, crypto_1.randomToken)(16)) {
        const authUser = this.toAuthUser(user);
        const accessToken = await this.jwt.signAsync({
            sub: user.id,
            roles: authUser.roles,
            sellerId: authUser.sellerId,
            customerId: authUser.customerId,
        }, { secret: process.env.JWT_ACCESS_SECRET, expiresIn: "15m" });
        const refreshToken = (0, crypto_1.randomToken)(32);
        await this.prisma.refreshToken.create({
            data: {
                userId: user.id,
                tokenHash: (0, crypto_1.sha256)(refreshToken),
                familyId,
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
        });
        return { user: authUser, accessToken, refreshToken };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService])
], AuthService);
//# sourceMappingURL=auth.service.js.map