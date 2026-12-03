// Shared bootstrap for the operator scripts (seed, backfill). Never prints credentials.
import { existsSync } from "node:fs";
import { applicationDefault, deleteApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

export interface ScriptContext {
  db: Firestore;
  projectId: string;
  /** host:port of the Firestore emulator when FIRESTORE_EMULATOR_HOST is set, else null (= a REAL project) */
  emulator: string | null;
  close: () => Promise<void>;
}

/** `--apply` -> true. Scripts are dry-run unless it is passed. */
export const hasFlag = (args: readonly string[], name: string): boolean => args.includes(`--${name}`);

export function flagValue(args: readonly string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  return args.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

export async function openScriptContext(): Promise<ScriptContext> {
  // apps/api/.env (FIREBASE_PROJECT_ID, GOOGLE_APPLICATION_CREDENTIALS) when running from apps/api.
  if (existsSync(".env") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env");
  const projectId = process.env["FIREBASE_PROJECT_ID"] ?? process.env["GCLOUD_PROJECT"];
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is required (set it in apps/api/.env)");
  const emulator = process.env["FIRESTORE_EMULATOR_HOST"] ?? null;
  const app = getApps()[0] ?? initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });
  return { db: getFirestore(app), projectId, emulator, close: () => deleteApp(app) };
}

export function printBanner(script: string, ctx: ScriptContext, apply: boolean): void {
  const target = ctx.emulator ? `EMULATOR ${ctx.emulator}` : "REAL Firestore";
  console.log(`${script}: project=${ctx.projectId} target=${target} mode=${apply ? "APPLY (writes!)" : "DRY-RUN (no writes)"}`);
}
