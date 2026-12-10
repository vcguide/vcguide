import type { FastifyRequest } from "fastify";
import { ForbiddenError, UnauthorizedError } from "../../../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ITokenVerifier,
} from "../../../domain/interfaces/index.js";
import type { AuthCookieManager } from "../../../infrastructure/http/AuthCookieManager.js";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
    authTransport?: "cookie" | "bearer";
  }
}

/**
 * Guards private `/v1/*` routes by verifying JWT + Redis/Postgres session
 * (via Authorization Bearer header or `HttpOnly` session cookie) and enforcing RBAC.
 * Also exposes `optionalAuth` for public routes that enrich behavior when authenticated.
 */
export class AuthGuard {
  private readonly tokenVerifier: ITokenVerifier;
  private readonly cookieManager?: AuthCookieManager;

  constructor(tokenVerifier: ITokenVerifier, cookieManager?: AuthCookieManager) {
    this.tokenVerifier = tokenVerifier;
    this.cookieManager = cookieManager;
  }

  private async authenticateRequest(request: FastifyRequest): Promise<{
    user: AuthenticatedUser | null;
    transport?: "cookie" | "bearer";
  }> {
    const authHeader = request.headers.authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      const user = await this.tokenVerifier.verifyRequest(authHeader);
      return { user, transport: user ? "bearer" : undefined };
    }

    const cookieToken = this.cookieManager?.readSessionCookie(request);
    if (cookieToken) {
      const user = await this.tokenVerifier.verifyToken(cookieToken);
      return { user, transport: user ? "cookie" : undefined };
    }

    return { user: null };
  }

  public requireAuth = async (request: FastifyRequest): Promise<void> => {
    const { user, transport } = await this.authenticateRequest(request);
    if (!user) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    request.authUser = user;
    request.authTransport = transport;
  };

  public optionalAuth = async (request: FastifyRequest): Promise<void> => {
    const hasBearer = Boolean(request.headers.authorization);
    const hasCookie = Boolean(this.cookieManager?.readSessionCookie(request));
    if (!hasBearer && !hasCookie) return;
    try {
      const { user, transport } = await this.authenticateRequest(request);
      if (user) {
        request.authUser = user;
        request.authTransport = transport;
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
