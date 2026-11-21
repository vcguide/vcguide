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
 * Guards private `/v1/*` routes by verifying authentication credentials via `ITokenVerifier`.
 */
export class AuthGuard {
  private readonly tokenVerifier: ITokenVerifier;

  constructor(tokenVerifier: ITokenVerifier) {
    this.tokenVerifier = tokenVerifier;
  }

  public requireAuth = async (request: FastifyRequest): Promise<void> => {
    const user = await this.tokenVerifier.verifyRequest(request.headers.authorization);
    if (!user) {
      throw new UnauthorizedError();
    }
    request.authUser = user;
  };

  public requireRoles = (allowedRoles: readonly string[]) => {
    return async (request: FastifyRequest): Promise<void> => {
      await this.requireAuth(request);
      if (!request.authUser || !allowedRoles.includes(request.authUser.role)) {
        throw new ForbiddenError();
      }
    };
  };
}
