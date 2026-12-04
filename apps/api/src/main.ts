import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import express from "express";
import path from "node:path";
import { AppModule } from "./app.module";
import { loadEnv } from "./common/env";
import { HttpExceptionFilter } from "./common/http.filter";

loadEnv();

/**
 * Builds the configured API app without listening.
 * `mount` runs after the API's own middleware and before its routes are registered,
 * so a host process (the single-server Hostinger build) can hand non-API paths to the web app.
 */
export async function createApp(options: { mount?: (app: NestExpressApplication) => void } = {}) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  app.enableCors({
    origin: (process.env.WEB_ORIGIN || "http://localhost:3000").split(","),
    credentials: true,
  });
  app.setGlobalPrefix("api/v1");
  app.useGlobalFilters(new HttpExceptionFilter());
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads", "public")));

  const config = new DocumentBuilder()
    .setTitle("KRACS API")
    .setDescription("Multi-vendor marketplace API")
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, config));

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

if (require.main === module) bootstrap();
