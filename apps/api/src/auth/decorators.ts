import { createParamDecorator, SetMetadata, UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import type { Role } from "@fixxy/shared";
import type { AuthenticatedRequest, AuthUser } from "./auth.types.js";

export const IS_PUBLIC_KEY = "auth:isPublic";
export const ROLES_KEY = "auth:roles";

/** Opt a route out of authentication. Everything else requires a valid bearer token (deny by default). */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/** Require one of the given roles (checked by RolesGuard after AuthGuard). */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);

/** Shorthand for admin-only routes. */
export const AdminOnly = (): MethodDecorator & ClassDecorator => Roles("admin");

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<AuthenticatedRequest>().user;
  if (!user) throw new UnauthorizedException();
  return user;
});
