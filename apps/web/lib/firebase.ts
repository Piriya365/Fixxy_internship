import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { AUTH_CONFIGURED, FIREBASE_CONFIG } from "./config";

/**
 * Firebase Auth for the browser, or null when the public NEXT_PUBLIC_FIREBASE_* variables are missing.
 * Only `firebase/app` and `firebase/auth` are used: the web app never reads Firestore, everything goes through the API.
 */
export function getFirebaseAuth(): Auth | null {
  if (!AUTH_CONFIGURED) return null;
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getAuth(app);
}
