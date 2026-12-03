import { Logger, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import { parseOrigins, parseTrustProxy, type EnvVars } from "./config/env.js";

/** Global HTTP setup shared by main.ts and the e2e tests, so tests exercise the real pipeline. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<EnvVars, true>>(ConfigService);

  app.setGlobalPrefix("api");
  // The web app lives on another origin and reads JSON via CORS, so don't send CORP: same-origin.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.enableCors({ origin: parseOrigins(config.get("ALLOWED_ORIGINS", { infer: true })) });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // Behind nginx the rate limiter must see the real client IP: TRUST_PROXY=<number of proxy hops>.
  const rawTrustProxy = config.get("TRUST_PROXY", { infer: true });
  const hops = parseTrustProxy(rawTrustProxy); // throws on an invalid value
  if (hops > 0) app.set("trust proxy", hops);
  else if (config.get("NODE_ENV", { infer: true }) === "production" && (rawTrustProxy ?? "").trim() === "") {
    new Logger("Bootstrap").warn(
      "TRUST_PROXY is not set in production. Behind nginx every client shares the proxy's IP, so the rate limit " +
        "counts everyone together. Set TRUST_PROXY=1 (number of proxy hops).",
    );
  }
}
