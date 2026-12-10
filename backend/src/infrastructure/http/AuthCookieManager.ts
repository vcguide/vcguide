import { randomBytes } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { EnvConfig } from "../../config/EnvConfig.js";

export const SECURE_SESSION_COOKIE = "__Host-vcg_session";
export const DEV_SESSION_COOKIE = "vcg_session";
export const SECURE_CSRF_COOKIE = "__Host-vcg_csrf";
export const DEV_CSRF_COOKIE = "vcg_csrf";

const CSRF_TTL_SECONDS = 60 * 60 * 24 * 30;

/**
 * Manages `HttpOnly` session cookies and Double-Submit CSRF cookies.
 * Uses `__Host-` cookie prefixes over HTTPS/production to block subdomain cookie
 * tossing and guarantees `SameSite=Lax` + `Path=/` with no `Domain` attribute.
 */
export class AuthCookieManager {
  private readonly env: EnvConfig;

  constructor(env: EnvConfig) {
    this.env = env;
  }

  public isSecureRequest(request: FastifyRequest): boolean {
    if (this.env.values.NODE_ENV === "production") {
      return true;
    }
    if (request.protocol === "https") {
      return true;
    }
    const rawProto = request.headers["x-forwarded-proto"];
    const firstProto = (Array.isArray(rawProto) ? rawProto[0] : rawProto)
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    return firstProto === "https";
  }

  public isBrowserClient(platform?: string | null): boolean {
    return platform !== "ios" && platform !== "android" && platform !== "api";
  }

  public readSessionCookie(request: FastifyRequest): string | null {
    const cookies = (
      request as FastifyRequest & { cookies?: Record<string, string | undefined> }
    ).cookies;
    if (!cookies) return null;
    const raw = cookies[SECURE_SESSION_COOKIE] ?? cookies[DEV_SESSION_COOKIE];
    return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
  }

  public readCsrfCookie(request: FastifyRequest): string | null {
    const cookies = (
      request as FastifyRequest & { cookies?: Record<string, string | undefined> }
    ).cookies;
    if (!cookies) return null;
    const raw = cookies[SECURE_CSRF_COOKIE] ?? cookies[DEV_CSRF_COOKIE];
    return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
  }

  public setSessionCookie(
    reply: FastifyReply,
    request: FastifyRequest,
    token: string,
    maxAgeSeconds: number
  ): void {
    const isSecure = this.isSecureRequest(request);
    const cookieName = isSecure ? SECURE_SESSION_COOKIE : DEV_SESSION_COOKIE;
    reply.setCookie(cookieName, token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      path: "/",
      maxAge: Math.max(60, Math.floor(maxAgeSeconds)),
    });
  }

  public clearSessionCookie(reply: FastifyReply, request: FastifyRequest): void {
    reply.clearCookie(DEV_SESSION_COOKIE, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
    });
    if (this.isSecureRequest(request)) {
      reply.clearCookie(SECURE_SESSION_COOKIE, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
      });
    }
  }

  public ensureCsrfCookie(reply: FastifyReply, request: FastifyRequest): string {
    const existing = this.readCsrfCookie(request);
    if (existing && existing.length >= 16) {
      return existing;
    }

    const isSecure = this.isSecureRequest(request);
    const cookieName = isSecure ? SECURE_CSRF_COOKIE : DEV_CSRF_COOKIE;
    const token = randomBytes(32).toString("base64url");
    reply.setCookie(cookieName, token, {
      httpOnly: false,
      secure: isSecure,
      sameSite: "lax",
      path: "/",
      maxAge: CSRF_TTL_SECONDS,
    });
    return token;
  }
}
