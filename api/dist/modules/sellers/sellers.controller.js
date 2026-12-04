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
exports.SellersController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const validation_1 = require("@kracs/validation");
const zod_1 = require("zod");
const decorators_1 = require("../../common/decorators");
const zod_pipe_1 = require("../../common/zod.pipe");
const sellers_service_1 = require("./sellers.service");
const bankSchema = zod_1.z.object({
    accountName: zod_1.z.string().min(2),
    accountNumber: zod_1.z.string().min(6).max(20),
    ifsc: zod_1.z.string().min(8).max(16),
});
let SellersController = class SellersController {
    sellers;
    constructor(sellers) {
        this.sellers = sellers;
    }
    overview(user, from, to) {
        return this.sellers.overview(user, from, to);
    }
    reviews(user) {
        return this.sellers.reviews(user);
    }
    coupons(user) {
        return this.sellers.coupons(user);
    }
    createCoupon(user, body) {
        return this.sellers.createCoupon(user, body);
    }
    salesCsv(user) {
        return this.sellers.salesCsv(user);
    }
    updateProfile(user, body) {
        return this.sellers.updateProfile(user, body?.description || "");
    }
    products(user) {
        return this.sellers.products(user);
    }
    create(user, body) {
        return this.sellers.createProduct(user, body);
    }
    imports(user, body) {
        return this.sellers.importCsv(user, body.csv || "");
    }
    inventory(user) {
        return this.sellers.inventory(user);
    }
    movements(user) {
        return this.sellers.movements(user);
    }
    adjust(user, body) {
        return this.sellers.adjust(user, body);
    }
    finance(user) {
        return this.sellers.finance(user);
    }
    offline(user, body) {
        return this.sellers.offlineSale(user, body);
    }
    profile(user) {
        return this.sellers.profile(user);
    }
    bank(user, body) {
        return this.sellers.saveBank(user, body);
    }
};
exports.SellersController = SellersController;
__decorate([
    (0, common_1.Get)("overview"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Query)("from")),
    __param(2, (0, common_1.Query)("to")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "overview", null);
__decorate([
    (0, common_1.Get)("reviews"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "reviews", null);
__decorate([
    (0, common_1.Get)("coupons"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "coupons", null);
__decorate([
    (0, common_1.Post)("coupons"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.couponCreateSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "createCoupon", null);
__decorate([
    (0, common_1.Get)("reports/sales.csv"),
    (0, common_1.Header)("Content-Type", "text/csv; charset=utf-8"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "salesCsv", null);
__decorate([
    (0, common_1.Post)("profile"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "updateProfile", null);
__decorate([
    (0, common_1.Get)("products"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "products", null);
__decorate([
    (0, common_1.Post)("products"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.createProductSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "create", null);
__decorate([
    (0, common_1.Post)("imports"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "imports", null);
__decorate([
    (0, common_1.Get)("inventory"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "inventory", null);
__decorate([
    (0, common_1.Get)("inventory/movements"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "movements", null);
__decorate([
    (0, common_1.Post)("inventory/adjust"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.stockAdjustSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "adjust", null);
__decorate([
    (0, common_1.Get)("finance"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "finance", null);
__decorate([
    (0, common_1.Post)("offline-sales"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.offlineSaleSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "offline", null);
__decorate([
    (0, common_1.Get)("profile"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "profile", null);
__decorate([
    (0, common_1.Post)("bank"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)(new zod_pipe_1.ZodPipe(bankSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SellersController.prototype, "bank", null);
exports.SellersController = SellersController = __decorate([
    (0, swagger_1.ApiTags)("seller"),
    (0, decorators_1.Roles)("SELLER"),
    (0, common_1.Controller)("seller"),
    __metadata("design:paramtypes", [sellers_service_1.SellersService])
], SellersController);
//# sourceMappingURL=sellers.controller.js.map