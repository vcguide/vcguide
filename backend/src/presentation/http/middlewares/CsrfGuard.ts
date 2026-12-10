import { timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { ForbiddenError } from "../../../domain/errors/AppError.js";
import type { AuthCookieManager } from "../../../infrastructure/http/AuthCookieManager.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ALLOWED_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);

function extractOrigin(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin.toLowerCase();
  } catch {
    return null;
  }
}

function timingSafeEqualsUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Defense-in-depth CSRF protection for cookie-authenticated mutations:
 * 1) Origin / Referer allowlist check
 * 2) Sec-Fetch-Site validation
 * 3) Custom header (`X-Requested-With: VCGuide`)
 * 4) Timing-safe Double-Submit CSRF token (`__Host-vcg_csrf` / `vcg_csrf` == `X-CSRF-Token`)
 */
export class CsrfGuard {
  private readonly cookieManager: AuthCookieManager;
  private readonly allowedOrigins: Set<string>;

  constructor(deps: {
    cookieManager: AuthCookieManager;
    allowedOrigins: string[];
  }) {
    this.cookieManager = deps.cookieManager;
    this.allowedOrigins = new Set(
      deps.allowedOrigins
        .map((origin) => origin.trim().replace(/\/+$/, "").toLowerCase())
        .filter(Boolean)
    );
  }

  private buildAllowedOrigins(request: FastifyRequest): Set<string> {
    const allowed = new Set(this.allowedOrigins);
    const rawHost =
      (request.headers["x-forwarded-host"] as string | undefined) ??
      request.headers.host;
    if (typeof rawHost === "string" && rawHost.trim().length > 0) {
      const host = rawHost.split(",")[0]!.trim().toLowerCase();
      allowed.add(`https://${host}`);
      allowed.add(`http://${host}`);
    }
    return allowed;
  }

  private assertOriginAllowed(request: FastifyRequest): void {
    const allowed = this.buildAllowedOrigins(request);
    if (allowed.size === 0) return;

    const rawOrigin = request.headers.origin;
    if (typeof rawOrigin === "string" && rawOrigin.trim().length > 0) {
      const normalized = rawOrigin.trim().replace(/\/+$/, "").toLowerCase();
      if (!allowed.has(normalized)) {
        throw new ForbiddenError(
          "security.error.csrf_invalid",
          "Origem da requisição não autorizada para esta operação."
        );
      }
      return;
    }

    const rawReferer = request.headers.referer;
    if (typeof rawReferer === "string" && rawReferer.trim().length > 0) {
      const refOrigin = extractOrigin(rawReferer);
      if (!refOrigin || !allowed.has(refOrigin)) {
        throw new ForbiddenError(
          "security.error.csrf_invalid",
          "Cabeçalho Referer não autorizado para esta operação."
        );
      }
    }
  }

  public enforce = async (request: FastifyRequest): Promise<void> => {
    if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
      return;
    }

    const routePath =
      request.routeOptions?.url ?? request.url.split("?")[0] ?? "/";
    if (routePath === "/v1/public/telemetry/events") {
      return;
    }

    const authHeader = request.headers.authorization;
    const hasBearer =
      typeof authHeader === "string" && authHeader.startsWith("Bearer ");
    const hasSessionCookie = Boolean(
      this.cookieManager.readSessionCookie(request)
    );

    if (hasBearer && !hasSessionCookie) {
      return;
    }

    this.assertOriginAllowed(request);

    if (!hasSessionCookie || hasBearer) {
      return;
    }

    const fetchSite = request.headers["sec-fetch-site"];
    if (typeof fetchSite === "string" && fetchSite.trim().length > 0) {
      if (!ALLOWED_FETCH_SITES.has(fetchSite.trim().toLowerCase())) {
        throw new ForbiddenError(
          "security.error.csrf_invalid",
          "Política Sec-Fetch-Site bloqueou requisição cross-site."
        );
      }
    }

    const requestedWith = request.headers["x-requested-with"];
    if (requestedWith !== "VCGuide") {
      throw new ForbiddenError(
        "security.error.csrf_invalid",
        "Cabeçalho de segurança ausente na requisição autenticada."
      );
    }

    const csrfCookie = this.cookieManager.readCsrfCookie(request);
    const rawHeader = request.headers["x-csrf-token"];
    const csrfHeader = typeof rawHeader === "string" ? rawHeader.trim() : "";

    if (
      !csrfCookie ||
      !csrfHeader ||
      !timingSafeEqualsUtf8(csrfCookie, csrfHeader)
    ) {
      throw new ForbiddenError(
        "security.error.csrf_invalid",
        "Token anti-CSRF ausente ou expirado. Recarregue a página e tente novamente."
      );
    }
  };
}
