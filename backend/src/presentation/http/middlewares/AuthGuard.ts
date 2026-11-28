import type { FastifyRequest } from "fastify";
import { ForbiddenError, UnauthorizedError } from "../../../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ITokenVerifier,
} from "../../../domain/interfaces/index.js";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
  }
}

/**
 * Guards private `/v1/*` routes by verifying JWT + Redis/Postgres session
 * and enforcing permission RBAC. Also exposes `optionalAuth` for public routes
 * that enrich behavior when a valid Bearer session is present.
 */
export class AuthGuard {
  private readonly tokenVerifier: ITokenVerifier;

  constructor(tokenVerifier: ITokenVerifier) {
    this.tokenVerifier = tokenVerifier;
  }

  public requireAuth = async (request: FastifyRequest): Promise<void> => {
    const user = await this.tokenVerifier.verifyRequest(request.headers.authorization);
    if (!user) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    request.authUser = user;
  };

  public optionalAuth = async (request: FastifyRequest): Promise<void> => {
    if (!request.headers.authorization) return;
    try {
      const user = await this.tokenVerifier.verifyRequest(
        request.headers.authorization
      );
      if (user) {
        request.authUser = user;
      }
    } catch {
      /* Public endpoints ignore malformed/expired optional credentials */
    }
  };

  public requirePermission = (permission: string) => {
    return async (request: FastifyRequest): Promise<void> => {
      await this.requireAuth(request);
      const perms = request.authUser?.permissions ?? [];
      if (!perms.includes("*") && !perms.includes(permission)) {
        throw new ForbiddenError("auth.error.forbidden");
      }
    };
  };
}
