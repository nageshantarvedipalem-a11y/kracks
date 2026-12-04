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
exports.CatalogController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const decorators_1 = require("../../common/decorators");
const catalog_service_1 = require("./catalog.service");
let CatalogController = class CatalogController {
    catalog;
    constructor(catalog) {
        this.catalog = catalog;
    }
    home() {
        return this.catalog.home();
    }
    categories() {
        return this.catalog.categories();
    }
    products(q, category, min, max, sort, page) {
        return this.catalog.products({
            q,
            category,
            min: min ? Number(min) : undefined,
            max: max ? Number(max) : undefined,
            sort,
            page: page ? Number(page) : 1,
        });
    }
    search(q = "", category, sort, page) {
        return this.catalog.products({ q, category, sort, page: page ? Number(page) : 1 });
    }
    suggest(q = "") {
        return this.catalog.suggest(q);
    }
    delivery(pincode = "") {
        return this.catalog.delivery(pincode);
    }
    bySlug(slug) {
        return this.catalog.bySlug(slug);
    }
};
exports.CatalogController = CatalogController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("home"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "home", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("categories"),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "categories", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("products"),
    __param(0, (0, common_1.Query)("q")),
    __param(1, (0, common_1.Query)("category")),
    __param(2, (0, common_1.Query)("min")),
    __param(3, (0, common_1.Query)("max")),
    __param(4, (0, common_1.Query)("sort")),
    __param(5, (0, common_1.Query)("page")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "products", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("search"),
    __param(0, (0, common_1.Query)("q")),
    __param(1, (0, common_1.Query)("category")),
    __param(2, (0, common_1.Query)("sort")),
    __param(3, (0, common_1.Query)("page")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "search", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("search/suggest"),
    __param(0, (0, common_1.Query)("q")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "suggest", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("delivery"),
    __param(0, (0, common_1.Query)("pincode")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "delivery", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)("products/:slug"),
    __param(0, (0, common_1.Param)("slug")),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], CatalogController.prototype, "bySlug", null);
exports.CatalogController = CatalogController = __decorate([
    (0, swagger_1.ApiTags)("catalog"),
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [catalog_service_1.CatalogService])
], CatalogController);
//# sourceMappingURL=catalog.controller.js.map