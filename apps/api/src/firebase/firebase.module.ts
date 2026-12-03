import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import type { EnvVars } from "../config/env.js";
import { FIRESTORE, type Firestore } from "./firestore.js";

/**
 * Initialises the default firebase-admin app once. Credentials: Application Default Credentials, i.e.
 * GOOGLE_APPLICATION_CREDENTIALS=<path to service account JSON> locally, or the runtime identity in Cloud Functions.
 * With FIRESTORE_EMULATOR_HOST set (tests, `firebase emulators:start`) no credentials are needed.
 */
@Global()
@Module({
  providers: [
    {
      provide: FIRESTORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>): Firestore => {
        const projectId = config.get("FIREBASE_PROJECT_ID", { infer: true }) ?? config.get("GCLOUD_PROJECT", { infer: true });
        const app = getApps()[0] ?? initializeApp({ projectId, credential: applicationDefault() });
        const db = getFirestore(app);
        return db;
      },
    },
  ],
  exports: [FIRESTORE],
})
export class FirebaseModule {}
