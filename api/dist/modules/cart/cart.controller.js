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
exports.CartController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const validation_1 = require("@kracs/validation");
const cookies_1 = require("../../common/cookies");
const decorators_1 = require("../../common/decorators");
const zod_pipe_1 = require("../../common/zod.pipe");
const cart_service_1 = require("./cart.service");
let CartController = class CartController {
    cart;
    constructor(cart) {
        this.cart = cart;
    }
    view(user, req) {
        return this.cart.view({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest });
    }
    async add(user, req, res, body) {
        const result = await this.cart.add({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, body.variantId, body.quantity);
        if (!user.customerId && result.guestToken)
            (0, cookies_1.writeGuestCookie)(res, result.guestToken);
        const { guestToken: _guest, ...view } = result;
        return view;
    }
    update(user, req, id, body) {
        return this.cart.updateQty({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id, body.quantity);
    }
    remove(user, req, id) {
        return this.cart.remove({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id);
    }
    save(user, req, id) {
        return this.cart.saveForLater({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id, true);
    }
    restore(user, req, id) {
        return this.cart.saveForLater({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, id, false);
    }
    coupon(user, req, body) {
        return this.cart.applyCoupon({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest }, body.code);
    }
    clearCoupon(user, req) {
        return this.cart.clearCoupon({ customerId: user.customerId, guestToken: req.cookies?.kracs_guest });
    }
};
exports.CartController = CartController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "view", null);
__decorate([
    (0, common_1.Post)("items"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __param(3, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.cartItemSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], CartController.prototype, "add", null);
__decorate([
    (0, common_1.Patch)("items/:id"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Param)("id")),
    __param(3, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.cartQtySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String, Object]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)("items/:id"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)("items/:id/save"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "save", null);
__decorate([
    (0, common_1.Post)("items/:id/restore"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, String]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "restore", null);
__decorate([
    (0, common_1.Post)("coupon"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.couponSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "coupon", null);
__decorate([
    (0, common_1.Delete)("coupon"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], CartController.prototype, "clearCoupon", null);
exports.CartController = CartController = __decorate([
    (0, swagger_1.ApiTags)("cart"),
    (0, common_1.Controller)("cart"),
    __metadata("design:paramtypes", [cart_service_1.CartService])
], CartController);
//# sourceMappingURL=cart.controller.js.map