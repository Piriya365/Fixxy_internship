import { type CanActivate, type ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { toProfile } from "../profiles/profile.mapper.js";
import { ProfilesService } from "../profiles/profiles.service.js";
import type { AuthenticatedRequest } from "./auth.types.js";
import { IS_PUBLIC_KEY } from "./decorators.js";
import { ID_TOKEN_VERIFIER, type IdTokenVerifier } from "./token-verifier.js";

function bearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer" || !token || rest.length > 0) return null;
  return token;
}

/** Verifies the Firebase ID token, upserts `users/{uid}`, and sets `req.user` (role comes from Firestore, never from the token). Global; `@Public()` opts out. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ID_TOKEN_VERIFIER) private readonly verifier: IdTokenVerifier,
    private readonly profiles: ProfilesService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(req.headers.authorization);
    if (!token) throw new UnauthorizedException("Missing bearer token");

    const claims = await this.verifier.verify(token);
    const profile = await this.profiles.ensureProfile(claims);
    const user = toProfile(profile);
    req.user = { id: user.id, email: user.email, role: user.role };
    return true;
  }
}
