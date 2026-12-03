import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

/** What the guards need to know about a verified Firebase ID token. */
export interface VerifiedToken {
  uid: string;
  email: string;
  name: string;
}

/** Injection token; tests override it with a fake verifier (and one test group uses the real one on the Auth emulator). */
export const ID_TOKEN_VERIFIER = Symbol("ID_TOKEN_VERIFIER");

export interface IdTokenVerifier {
  /** Resolves a verified token or throws UnauthorizedException. */
  verify(idToken: string): Promise<VerifiedToken>;
}

/** Firebase sign-in provider of anonymous sessions (Firebase Auth `signInAnonymously`). */
export const ANONYMOUS_PROVIDER = "anonymous";

@Injectable()
export class FirebaseIdTokenVerifier implements IdTokenVerifier {
  private readonly logger = new Logger(FirebaseIdTokenVerifier.name);

  async verify(idToken: string): Promise<VerifiedToken> {
    let decoded;
    try {
      // checkRevoked = false: revocation checks cost an extra Auth round trip per request.
      decoded = await getAuth(getApps()[0]).verifyIdToken(idToken, false);
    } catch (err) {
      const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "";
      // Expected for bad/expired tokens; anything else (network, misconfiguration) deserves a log line.
      if (!code.startsWith("auth/id-token") && !code.startsWith("auth/argument-error")) {
        this.logger.error(`ID token verification failed unexpectedly: ${String(err)}`);
      }
      throw new UnauthorizedException("Invalid or expired token");
    }
    // Anonymous sessions have a valid token but no identity; they must not place orders or bookings.
    if (decoded.firebase?.sign_in_provider === ANONYMOUS_PROVIDER) {
      throw new UnauthorizedException("Anonymous sessions are not allowed");
    }
    return {
      uid: decoded.uid,
      email: typeof decoded.email === "string" ? decoded.email : "",
      name: typeof decoded["name"] === "string" ? decoded["name"] : "",
    };
  }
}
