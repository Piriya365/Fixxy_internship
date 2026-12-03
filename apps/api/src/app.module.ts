import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AdminModule } from "./admin/admin.module.js";
import { AppointmentsModule } from "./appointments/appointments.module.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AuthModule } from "./auth/auth.module.js";
import { RolesGuard } from "./auth/roles.guard.js";
import { CommonModule } from "./common/common.module.js";
import {
  DEFAULT_THROTTLE_LIMIT,
  DEFAULT_THROTTLE_TTL_SECONDS,
  parsePositiveInt,
  type EnvVars,
} from "./config/env.js";
import { FirebaseModule } from "./firebase/firebase.module.js";
import { HealthModule } from "./health/health.module.js";
import { OrdersModule } from "./orders/orders.module.js";
import { ProductsModule } from "./products/products.module.js";
import { ProfilesModule } from "./profiles/profiles.module.js";

// apps/api/.env, picked up from the working directory (the pnpm scripts run in apps/api). Absent in Cloud Functions.
const envFile = ".env";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: envFile }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>) => ({
        // By default the throttler keeps a separate counter per route handler; share one counter per client IP
        // across all throttled routes instead (like the old express-rate-limit setup).
        generateKey: (_context, tracker, throttlerName) => `${throttlerName}:${tracker}`,
        throttlers: [
          {
            ttl: parsePositiveInt(config.get("THROTTLE_TTL_SECONDS", { infer: true }), DEFAULT_THROTTLE_TTL_SECONDS) * 1000,
            limit: parsePositiveInt(config.get("THROTTLE_LIMIT", { infer: true }), DEFAULT_THROTTLE_LIMIT),
          },
        ],
      }),
    }),
    CommonModule,
    FirebaseModule,
    AuthModule,
    ProfilesModule,
    ProductsModule,
    OrdersModule,
    AppointmentsModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    // Order matters: rate limit first, then authenticate, then authorise.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
