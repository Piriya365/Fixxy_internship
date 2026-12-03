import type { Request } from "express";
import type { Role } from "@fixxy/shared";

/** Set on `req.user` by AuthGuard after the token is verified and the profile row is upserted. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}
