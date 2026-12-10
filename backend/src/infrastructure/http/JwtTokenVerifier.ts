import type {
  AuthenticatedUser,
  IAuthService,
  ITokenVerifier,
} from "../../domain/interfaces/index.js";

export interface JwtTokenDecoder {
  verify<T extends object = Record<string, unknown>>(token: string): T;
}

/**
 * Verifies Bearer JWT tokens via `JwtTokenDecoder` and validates the session
 * against Redis/PostgreSQL via `IAuthService.validateSession`.
 */
export class JwtTokenVerifier implements ITokenVerifier {
  private readonly jwtDecoder: JwtTokenDecoder;
  private readonly sessionValidator: Pick<IAuthService, "validateSession">;

  constructor(
    jwtDecoder: JwtTokenDecoder,
    sessionValidator: Pick<IAuthService, "validateSession">
  ) {
    this.jwtDecoder = jwtDecoder;
    this.sessionValidator = sessionValidator;
  }

  public async verifyToken(
    rawToken: string
  ): Promise<AuthenticatedUser | null> {
    const token = rawToken.trim();
    if (!token) return null;

    try {
      const decoded = this.jwtDecoder.verify<{ jti?: string }>(token);
      if (!decoded.jti) return null;
      return this.sessionValidator.validateSession(decoded.jti);
    } catch {
      return null;
    }
  }

  public async verifyRequest(
    authorizationHeader?: string
  ): Promise<AuthenticatedUser | null> {
    if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
      return null;
    }
    return this.verifyToken(authorizationHeader.slice(7));
  }
}
