import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";
import { DEFAULT_PORT, parsePositiveInt, type EnvVars } from "./config/env.js";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  app.enableShutdownHooks();

  const config = app.get<ConfigService<EnvVars, true>>(ConfigService);
  const port = parsePositiveInt(config.get("PORT", { infer: true }), DEFAULT_PORT);
  const host = config.get("HOST", { infer: true });
  if (host) await app.listen(port, host);
  else await app.listen(port);
  new Logger("Bootstrap").log(`FIXXY API listening on port ${port} (prefix /api)`);
}

void bootstrap();
