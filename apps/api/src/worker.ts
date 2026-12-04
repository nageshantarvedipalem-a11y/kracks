import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { loadEnv } from "./common/env";
import { startScheduler } from "./jobs/maintenance";
import { SearchIndex } from "./integrations/search";
import { AdminService } from "./modules/admin/admin.service";
import { PrismaService } from "./prisma/prisma.service";

loadEnv();

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const prisma = app.get(PrismaService);
  const search = app.get(SearchIndex);
  const admin = app.get(AdminService);
  await search.ensureSettings();
  await startScheduler(prisma, search, (day) => admin.rollup(day));
  console.log("KRACS worker is running");
}

bootstrap();
