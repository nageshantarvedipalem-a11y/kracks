"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const env_1 = require("./common/env");
const maintenance_1 = require("./jobs/maintenance");
const search_1 = require("./integrations/search");
const admin_service_1 = require("./modules/admin/admin.service");
const prisma_service_1 = require("./prisma/prisma.service");
(0, env_1.loadEnv)();
async function bootstrap() {
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule);
    const prisma = app.get(prisma_service_1.PrismaService);
    const search = app.get(search_1.SearchIndex);
    const admin = app.get(admin_service_1.AdminService);
    await search.ensureSettings();
    await (0, maintenance_1.startScheduler)(prisma, search, (day) => admin.rollup(day));
    console.log("KRACS worker is running");
}
bootstrap();
//# sourceMappingURL=worker.js.map