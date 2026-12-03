// Cloud Functions (2nd gen) entry point: exports the whole Nest app as the HTTPS function `api`, in the same
// region as the legacy Express function. Hosting rewrites `/api/**` to it, and the Nest global prefix is `/api`.
// Built by `pnpm --filter @fixxy/api build` into dist/functions/ (see scripts/bundle-functions.ts).
import "reflect-metadata";
import type { RequestListener } from "node:http";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { onRequest } from "firebase-functions/v2/https";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";

let handler: Promise<RequestListener> | undefined;

/** Boots Nest once per function instance (cold start) and reuses it for every request. */
function getHandler(): Promise<RequestListener> {
  handler ??= (async () => {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ["log", "warn", "error"] });
    configureApp(app);
    await app.init();
    return app.getHttpAdapter().getInstance() as RequestListener;
  })();
  return handler;
}

export const api = onRequest(
  {
    region: "asia-southeast1", // Singapore: closest to Thailand (same as the legacy function)
    memory: "256MiB",
    timeoutSeconds: 60,
  },
  async (req, res) => {
    const listener = await getHandler();
    listener(req, res);
  },
);
