"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const swagger_1 = require("@nestjs/swagger");
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const helmet_1 = __importDefault(require("helmet"));
const express_1 = __importDefault(require("express"));
const node_path_1 = __importDefault(require("node:path"));
const app_module_1 = require("./app.module");
const env_1 = require("./common/env");
const http_filter_1 = require("./common/http.filter");
(0, env_1.loadEnv)();
async function createApp(options = {}) {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { rawBody: true });
    app.use((0, helmet_1.default)({ contentSecurityPolicy: false }));
    app.use((0, cookie_parser_1.default)());
    app.enableCors({
        origin: (process.env.WEB_ORIGIN || "http://localhost:3000").split(","),
        credentials: true,
    });
    app.setGlobalPrefix("api/v1");
    app.useGlobalFilters(new http_filter_1.HttpExceptionFilter());
    app.use("/uploads", express_1.default.static(node_path_1.default.join(process.cwd(), "uploads", "public")));
    const config = new swagger_1.DocumentBuilder()
        .setTitle("KRACS API")
        .setDescription("Multi-vendor marketplace API")
        .setVersion("1.0")
        .addBearerAuth()
        .build();
    swagger_1.SwaggerModule.setup("docs", app, swagger_1.SwaggerModule.createDocument(app, config));
    options.mount?.(app);
    return app;
}
async function bootstrap() {
    const app = await createApp();
    const port = Number(process.env.PORT || 4000);
    await app.listen(port);
    console.log(`KRACS API listening on http://localhost:${port}/api/v1`);
    console.log(`Swagger at http://localhost:${port}/docs`);
}
if (require.main === module)
    bootstrap();
//# sourceMappingURL=main.js.map