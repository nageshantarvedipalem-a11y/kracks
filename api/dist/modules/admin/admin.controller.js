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
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const validation_1 = require("@kracs/validation");
const decorators_1 = require("../../common/decorators");
const zod_pipe_1 = require("../../common/zod.pipe");
const admin_service_1 = require("./admin.service");
let AdminController = class AdminController {
    admin;
    constructor(admin) {
        this.admin = admin;
    }
    overview(from, to, sellerId) {
        return this.admin.overview({ from, to, sellerId });
    }
    sellers() {
        return this.admin.sellers();
    }
    approve(user, id, body) {
        return this.admin.decide(user, id, "APPROVED", body.commissionRateBps, body.reason);
    }
    reject(user, id, body) {
        return this.admin.decide(user, id, "REJECTED", undefined, body.reason);
    }
    block(user, id) {
        return this.admin.decide(user, id, "BLOCKED");
    }
    customers() {
        return this.admin.customers();
    }
    blockCustomer(user, id) {
        return this.admin.blockCustomer(user, id);
    }
    products() {
        return this.admin.products();
    }
    inventory() {
        return this.admin.inventory();
    }
    adjust(user, variantId, body) {
        return this.admin.adjustStock(user, variantId, Number(body.delta), body.reason || "");
    }
    tickets() {
        return this.admin.tickets();
    }
    deliveryRules() {
        return this.admin.deliveryRules();
    }
    moderate(user, id, body) {
        return this.admin.moderate(user, id, body.status);
    }
    orders() {
        return this.admin.listOrders();
    }
    transition(user, id, body) {
        return this.admin.transition(user, id, body.to, body);
    }
    createProduct(user, body) {
        return this.admin.createProduct(user, body);
    }
    updateProduct(user, id, body) {
        return this.admin.updateProduct(user, id, body);
    }
    removeProduct(user, id) {
        return this.admin.removeProduct(user, id);
    }
    createCategory(user, body) {
        return this.admin.createCategory(user, body);
    }
    updateCategory(user, id, body) {
        return this.admin.updateCategory(user, id, body);
    }
    removeCategory(user, id) {
        return this.admin.removeCategory(user, id);
    }
    movements(variantId) {
        return this.admin.movements(variantId);
    }
    customer(id) {
        return this.admin.customer(id);
    }
    setCouponActive(user, id, body) {
        return this.admin.setCouponActive(user, id, Boolean(body.active));
    }
    rewards() {
        return this.admin.rewards();
    }
    updateRewards(user, body) {
        return this.admin.updateRewards(user, body);
    }
    buyLater() {
        return this.admin.buyLater();
    }
    updateBuyLater(user, body) {
        return this.admin.updateBuyLater(user, body);
    }
    coupons() {
        return this.admin.coupons();
    }
    createCoupon(body) {
        return this.admin.createCoupon(body);
    }
    payments() {
        return this.admin.payments();
    }
    payouts(user) {
        return this.admin.runPayouts(user);
    }
    paid(user, id, body) {
        return this.admin.markPayoutPaid(user, id, body.reference);
    }
    announcements() {
        return this.admin.announcements();
    }
    saveAnnouncement(user, body) {
        return this.admin.saveAnnouncement(user, body);
    }
    deleteAnnouncement(user, id) {
        return this.admin.deleteAnnouncement(user, id);
    }
    categories() {
        return this.admin.categories();
    }
    reviews() {
        return this.admin.reviews();
    }
    referrals() {
        return this.admin.referrals();
    }
    referralCodes() {
        return this.admin.referralCodes();
    }
    roles() {
        return this.admin.roles();
    }
    closeTicket(user, id) {
        return this.admin.closeTicket(user, id);
    }
    search(q = "") {
        return this.admin.search(q);
    }
    audit() {
        return this.admin.audit();
    }
    salesCsv() {
        return this.admin.salesCsv();
    }
};
exports.AdminController = AdminController;
__decorate([
    (0, common_1.Get)("overview"),
    __param(0, (0, common_1.Query)("from")),
    __param(1, (0, common_1.Query)("to")),
    __param(2, (0, common_1.Query)("sellerId")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "overview", null);
__decorate([
    (0, common_1.Get)("sellers"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "sellers", null);
__decorate([
    (0, common_1.Post)("sellers/:id/approve"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.sellerDecisionSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)("sellers/:id/reject"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.sellerDecisionSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "reject", null);
__decorate([
    (0, common_1.Post)("sellers/:id/block"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "block", null);
__decorate([
    (0, common_1.Get)("customers"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "customers", null);
__decorate([
    (0, common_1.Post)("customers/:id/block"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "blockCustomer", null);
__decorate([
    (0, common_1.Get)("products"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "products", null);
__decorate([
    (0, common_1.Get)("inventory"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "inventory", null);
__decorate([
    (0, common_1.Post)("inventory/:variantId/adjust"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("variantId")),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "adjust", null);
__decorate([
    (0, common_1.Get)("tickets"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "tickets", null);
__decorate([
    (0, common_1.Get)("delivery-rules"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "deliveryRules", null);
__decorate([
    (0, common_1.Post)("products/:id/moderate"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "moderate", null);
__decorate([
    (0, common_1.Get)("orders"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "orders", null);
__decorate([
    (0, common_1.Post)("orders/:id/transition"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "transition", null);
__decorate([
    (0, common_1.Post)("products"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createProduct", null);
__decorate([
    (0, common_1.Post)("products/:id"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateProduct", null);
__decorate([
    (0, common_1.Post)("products/:id/delete"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "removeProduct", null);
__decorate([
    (0, common_1.Post)("categories"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createCategory", null);
__decorate([
    (0, common_1.Post)("categories/:id"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateCategory", null);
__decorate([
    (0, common_1.Post)("categories/:id/delete"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "removeCategory", null);
__decorate([
    (0, common_1.Get)("inventory/:variantId/history"),
    __param(0, (0, common_1.Param)("variantId")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "movements", null);
__decorate([
    (0, common_1.Get)("customers/:id"),
    __param(0, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "customer", null);
__decorate([
    (0, common_1.Post)("coupons/:id/active"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "setCouponActive", null);
__decorate([
    (0, common_1.Get)("rewards"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "rewards", null);
__decorate([
    (0, common_1.Post)("rewards/settings"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateRewards", null);
__decorate([
    (0, common_1.Get)("buy-later"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "buyLater", null);
__decorate([
    (0, common_1.Post)("buy-later/settings"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateBuyLater", null);
__decorate([
    (0, common_1.Get)("coupons"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "coupons", null);
__decorate([
    (0, common_1.Post)("coupons"),
    __param(0, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.couponCreateSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createCoupon", null);
__decorate([
    (0, common_1.Get)("payments"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "payments", null);
__decorate([
    (0, decorators_1.Permissions)("payouts.manage"),
    (0, common_1.Post)("payouts/run"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "payouts", null);
__decorate([
    (0, decorators_1.Permissions)("payouts.manage"),
    (0, common_1.Post)("payouts/:id/paid"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __param(2, (0, common_1.Body)(new zod_pipe_1.ZodPipe(validation_1.payoutPaidSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "paid", null);
__decorate([
    (0, common_1.Get)("announcements"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "announcements", null);
__decorate([
    (0, common_1.Post)("announcements"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "saveAnnouncement", null);
__decorate([
    (0, common_1.Post)("announcements/:id/delete"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "deleteAnnouncement", null);
__decorate([
    (0, common_1.Get)("categories"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "categories", null);
__decorate([
    (0, common_1.Get)("reviews"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "reviews", null);
__decorate([
    (0, common_1.Get)("referrals"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "referrals", null);
__decorate([
    (0, common_1.Get)("referral-codes"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "referralCodes", null);
__decorate([
    (0, common_1.Get)("roles"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "roles", null);
__decorate([
    (0, common_1.Post)("tickets/:id/close"),
    __param(0, (0, decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)("id")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "closeTicket", null);
__decorate([
    (0, common_1.Get)("search"),
    __param(0, (0, common_1.Query)("q")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "search", null);
__decorate([
    (0, common_1.Get)("audit"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "audit", null);
__decorate([
    (0, common_1.Get)("reports/sales.csv"),
    (0, common_1.Header)("content-type", "text/csv"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "salesCsv", null);
exports.AdminController = AdminController = __decorate([
    (0, swagger_1.ApiTags)("admin"),
    (0, decorators_1.Roles)("ADMIN_STAFF", "SUPER_ADMIN"),
    (0, common_1.Controller)("admin"),
    __metadata("design:paramtypes", [admin_service_1.AdminService])
], AdminController);
//# sourceMappingURL=admin.controller.js.map