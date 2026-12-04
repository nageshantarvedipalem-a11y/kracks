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
exports.StorefrontController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const validation_1 = require("@kracs/validation");
const decorators_1 = require("../../common/decorators");
const zod_pipe_1 = require("../../common/zod.pipe");
const storefront_service_1 = require("./storefront.service");
let StorefrontController = class StorefrontController {
    storefront;
    constructor(storefront) {
        this.storefront = storefront;
    }
    programme() {
        return this.storefront.programme();
    }
    referralProgramme() {
        return this.storefront.referralProgramme();
    }
    referralSummary(user) {
        return this.storefront.referralSummary(user);
    }
    wallet(user) {
        return this.storefront.wallet(user);
    }
    marketplace() {
        return this.storefront.marketplace();
    }
    buyLaterProgramme() {
        return this.storefront.buyLaterProgramme();
    }
    buyLaterAccount(user) {
        return this.storefront.buyLaterAccount(user);
    }
    buyLaterApply(user, body) {
        return this.storefront.buyLaterApply(user, body?.consent === true);
    }
    account(user) {
        return this.storefront.account(user);
    }
    language(user, body) {
        return this.storefront.setLanguage(user, body.language === "hi" ? "hi" : "en");
    }
    address(user, body) {
        return this.storefront.saveAddress(user, body);
    }
    updateAddress(user, id, body) {
        return this.storefront.updateAddress(user, id, body);
    }
    deleteAddress(user, id) {
        return this.storefront.deleteAddress(user, id);
    }
    wishlist(user) {
        return this.storefront.wishlist(user);
    }
    toggle(user, body) {
        return this.storefront.toggleWishlist(user, body.variantId);
    }
    notifications(user) {
        return this.storefront.notifications(user);
    }
    read(user, id) {
        return this.storefront.readNotification(user, id);
    }
    upload(file) {
        return this.storefront.saveUpload(file, "public");
    }
};
exports.StorefrontController = StorefrontController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("rewards/programme"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "programme", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("referrals/programme"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "referralProgramme", null);
__decorate([
    (0, common_1.Get)("referrals/me"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "referralSummary", null);
__decorate([
    (0, common_1.Get)("rewards/wallet"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "wallet", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("marketplace"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "marketplace", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("buy-later/programme"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "buyLaterProgramme", null);
__decorate([
    (0, common_1.Get)("buy-later/me"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "buyLaterAccount", null);
__decorate([
    (0, common_1.Post)("buy-later/applications"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "buyLaterApply", null);
__decorate([
    (0, common_1.Get)("account"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "account", null);
__decorate([
    (0, common_1.Patch)("account"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "language", null);
__decorate([
    (0, common_1.Post)("account/addresses"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.addressSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "address", null);
__decorate([
    (0, common_1.Patch)("account/addresses/:id"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.addressSchema.partial()))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "updateAddress", null);
__decorate([
    (0, common_1.Delete)("account/addresses/:id"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "deleteAddress", null);
__decorate([
    (0, common_1.Get)("wishlist"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "wishlist", null);
__decorate([
    (0, common_1.Post)("wishlist"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "toggle", null);
__decorate([
    (0, common_1.Get)("notifications"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "notifications", null);
__decorate([
    (0, common_1.Post)("notifications/:id/read"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "read", null);
__decorate([
    (0, common_1.Post)("uploads"),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)("file", { limits: { fileSize: 5 * 1024 * 1024 } })),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StorefrontController.prototype, "upload", null);
exports.StorefrontController = StorefrontController = __decorate([
    (0, swagger_1.ApiTags)("account"),
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [storefront_service_1.StorefrontService])
], StorefrontController);
//# sourceMappingURL=storefront.controller.js.map