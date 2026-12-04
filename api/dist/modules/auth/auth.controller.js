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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const validation_1 = require("@kracs/validation");
const cookies_1 = require("../../common/cookies");
const decorators_1 = require("../../common/decorators");
const zod_pipe_1 = require("../../common/zod.pipe");
const cart_service_1 = require("../cart/cart.service");
const auth_service_1 = require("./auth.service");
let AuthController = class AuthController {
    auth;
    cart;
    constructor(auth, cart) {
        this.auth = auth;
        this.cart = cart;
    }
    async register(body, req, res) {
        const session = await this.auth.register(body);
        (0, cookies_1.writeSessionCookies)(res, session.accessToken, session.refreshToken, session.user.roles);
        if (session.user.customerId)
            await this.cart.mergeGuest(session.user.customerId, req.cookies?.kracs_guest);
        return { user: session.user, accessToken: session.accessToken };
    }
    async login(body, req, res) {
        const session = await this.auth.login(body.email, body.password, req.ip);
        (0, cookies_1.writeSessionCookies)(res, session.accessToken, session.refreshToken, session.user.roles);
        if (session.user.customerId)
            await this.cart.mergeGuest(session.user.customerId, req.cookies?.kracs_guest);
        return { user: session.user, accessToken: session.accessToken };
    }
    requestOtp(body, req) {
        return this.auth.requestOtp(body.phone, req.ip);
    }
    async verifyOtp(body, req, res) {
        const session = await this.auth.verifyOtp(body.phone, body.code, body.name);
        (0, cookies_1.writeSessionCookies)(res, session.accessToken, session.refreshToken, session.user.roles);
        if (session.user.customerId)
            await this.cart.mergeGuest(session.user.customerId, req.cookies?.kracs_guest);
        return { user: session.user, accessToken: session.accessToken, isNew: session.isNew };
    }
    async refresh(req, res) {
        const session = await this.auth.refresh(req.cookies?.kracs_refresh || req.body?.refreshToken);
        (0, cookies_1.writeSessionCookies)(res, session.accessToken, session.refreshToken, session.user.roles);
        return { user: session.user, accessToken: session.accessToken };
    }
    async logout(req, res) {
        await this.auth.logout(req.cookies?.kracs_refresh || req.body?.refreshToken);
        (0, cookies_1.clearSessionCookies)(res);
        return { ok: true };
    }
    me(user) {
        return { user };
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)("register"),
    __param(0, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.registerSchema))),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "register", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)("login"),
    __param(0, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.loginSchema))),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)("otp/request"),
    __param(0, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.otpRequestSchema))),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "requestOtp", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)("otp/verify"),
    __param(0, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.otpVerifySchema))),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyOtp", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)("refresh"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "refresh", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)("logout"),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
__decorate([
    (0, common_1.Get)("me"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "me", null);
exports.AuthController = AuthController = __decorate([
    (0, swagger_1.ApiTags)("auth"),
    (0, common_1.Controller)("auth"),
    __metadata("design:paramtypes", [auth_service_1.AuthService,
        cart_service_1.CartService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map