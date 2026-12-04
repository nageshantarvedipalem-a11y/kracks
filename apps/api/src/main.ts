import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import express from "express";
import path from "node:path";
import { AppModule } from "./app.module";
import { loadEnv } from "./common/env";
import { HttpExceptionFilter } from "./common/http.filter";

loadEnv();

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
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

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`KRACS API listening on http://localhost:${port}/api/v1`);
  console.log(`Swagger at http://localhost:${port}/docs`);
}

bootstrap();
