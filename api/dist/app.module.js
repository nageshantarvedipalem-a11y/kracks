"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const guards_1 = require("./common/guards");
const admin_module_1 = require("./modules/admin/admin.module");
const auth_module_1 = require("./modules/auth/auth.module");
const cart_module_1 = require("./modules/cart/cart.module");
const catalog_module_1 = require("./modules/catalog/catalog.module");
const checkout_module_1 = require("./modules/checkout/checkout.module");
const orders_module_1 = require("./modules/orders/orders.module");
const payments_module_1 = require("./modules/payments/payments.module");
const sellers_module_1 = require("./modules/sellers/sellers.module");
const storefront_module_1 = require("./modules/storefront/storefront.module");
const support_module_1 = require("./modules/support/support.module");
const prisma_module_1 = require("./prisma/prisma.module");
const health_controller_1 = require("./health.controller");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            prisma_module_1.PrismaModule,
            auth_module_1.AuthModule,
            catalog_module_1.CatalogModule,
            cart_module_1.CartModule,
            checkout_module_1.CheckoutModule,
            payments_module_1.PaymentsModule,
            orders_module_1.OrdersModule,
            sellers_module_1.SellersModule,
            admin_module_1.AdminModule,
            support_module_1.SupportModule,
            storefront_module_1.StorefrontModule,
        ],
        controllers: [health_controller_1.HealthController],
        providers: [
            { provide: core_1.APP_GUARD, useClass: guards_1.JwtAuthGuard },
            { provide: core_1.APP_GUARD, useClass: guards_1.RolesGuard },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map