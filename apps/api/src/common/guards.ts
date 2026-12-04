import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "./auth-user";
import { IS_PUBLIC, PERMISSIONS_KEY, ROLES_KEY } from "./decorators";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization as string | undefined;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : request.cookies?.kracs_access;
    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException("Sign in to continue.");
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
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
      if (!user || user.status === "BLOCKED") throw new UnauthorizedException("This account cannot sign in.");
      const authUser: AuthUser = {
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
    } catch (error) {
      if (isPublic) return true;
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException("Your session expired. Sign in again.");
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    const permissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length && !permissions?.length) return true;
    const user = context.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw new UnauthorizedException("Sign in to continue.");
    if (user.roles.includes("SUPER_ADMIN")) return true;
    if (roles?.length && !roles.some((role) => user.roles.includes(role))) {
      throw new ForbiddenException("You do not have access to this.");
    }
    if (permissions?.length && !permissions.some((permission) => user.permissions.includes(permission))) {
      throw new ForbiddenException("You do not have access to this.");
    }
    return true;
  }
}
