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
exports.RolesGuard = exports.JwtAuthGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const prisma_service_1 = require("../prisma/prisma.service");
const decorators_1 = require("./decorators");
let JwtAuthGuard = class JwtAuthGuard {
    reflector;
    jwt;
    prisma;
    constructor(reflector, jwt, prisma) {
        this.reflector = reflector;
        this.jwt = jwt;
        this.prisma = prisma;
    }
    async canActivate(context) {
        const isPublic = this.reflector.getAllAndOverride(decorators_1.IS_PUBLIC, [context.getHandler(), context.getClass()]);
        const request = context.switchToHttp().getRequest();
        const header = request.headers.authorization;
        const token = header?.startsWith("Bearer ") ? header.slice(7) : request.cookies?.kracs_access;
        if (!token) {
            if (isPublic)
                return true;
            throw new common_1.UnauthorizedException("Sign in to continue.");
        }
        try {
            const payload = await this.jwt.verifyAsync(token, {
                secret: process.env.JWT_ACCESS_SECRET,
            });
            const user = await this.prisma.user.findUnique({
                where: { id: payload.sub },
                include: {
                    customer: true,
                    seller: true,
                    roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
                },
            });
            if (!user || user.status === "BLOCKED")
                throw new common_1.UnauthorizedException("This account cannot sign in.");
            const authUser = {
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
            request.user = authUser;
            return true;
        }
        catch (error) {
            if (isPublic)
                return true;
            if (error instanceof common_1.UnauthorizedException)
                throw error;
            throw new common_1.UnauthorizedException("Your session expired. Sign in again.");
        }
    }
};
exports.JwtAuthGuard = JwtAuthGuard;
exports.JwtAuthGuard = JwtAuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [core_1.Reflector,
        jwt_1.JwtService,
        prisma_service_1.PrismaService])
], JwtAuthGuard);
let RolesGuard = class RolesGuard {
    reflector;
    constructor(reflector) {
        this.reflector = reflector;
    }
    canActivate(context) {
        const roles = this.reflector.getAllAndOverride(decorators_1.ROLES_KEY, [context.getHandler(), context.getClass()]);
        const permissions = this.reflector.getAllAndOverride(decorators_1.PERMISSIONS_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (!roles?.length && !permissions?.length)
            return true;
        const user = context.switchToHttp().getRequest().user;
        if (!user)
            throw new common_1.UnauthorizedException("Sign in to continue.");
        if (user.roles.includes("SUPER_ADMIN"))
            return true;
        if (roles?.length && !roles.some((role) => user.roles.includes(role))) {
            throw new common_1.ForbiddenException("You do not have access to this.");
        }
        if (permissions?.length && !permissions.some((permission) => user.permissions.includes(permission))) {
            throw new common_1.ForbiddenException("You do not have access to this.");
        }
        return true;
    }
};
exports.RolesGuard = RolesGuard;
exports.RolesGuard = RolesGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [core_1.Reflector])
], RolesGuard);
//# sourceMappingURL=guards.js.map