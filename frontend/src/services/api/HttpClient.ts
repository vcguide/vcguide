import type { ApiEnvelopeDto, ProblemDetailsDto } from "@/types/config";

export class ApiProblemError extends Error {
  public readonly problem: ProblemDetailsDto;

  constructor(problem: ProblemDetailsDto) {
    super(problem.detail || problem.title);
    this.name = "ApiProblemError";
    this.problem = problem;
  }
}

export interface HttpRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  bearerToken?: string;
  timeoutMs?: number;
  suppressUnauthorizedHandler?: boolean;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_COOKIE_NAMES = ["__Host-vcg_csrf", "vcg_csrf"] as const;

export function readBrowserCookie(name: string): string | null {
  if (typeof document === "undefined" || typeof document.cookie !== "string") {
    return null;
  }
  const cookies = document.cookie.split(";");
  for (const part of cookies) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    if (key === name) {
      const rawValue = trimmed.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}

/**
 * POO REST client shared between Server Components and Client Components.
 * Enforces HttpOnly cookie transport (`credentials: "include"`), Double-Submit
 * CSRF headers on mutating requests, request timeouts, and centralized 401 cleanup.
 */
export class HttpClient {
  private readonly baseUrl: string;
  private onUnauthorizedHandler: ((problem: ProblemDetailsDto) => void) | null =
    null;
  private csrfBootstrapPromise: Promise<string | null> | null = null;

  constructor(baseUrl?: string) {
    const resolved =
      baseUrl ??
      (typeof window === "undefined"
        ? process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL
        : process.env.NEXT_PUBLIC_API_URL) ??
      "http://localhost:3401";

    let clean = resolved.replace(/\/+$/, "");

    /* Prevent Mixed Content on HTTPS origins: route API calls via same-origin Nginx proxy */
    if (
      !baseUrl &&
      typeof window !== "undefined" &&
      window.location?.protocol === "https:" &&
      clean.startsWith("http://")
    ) {
      clean = "";
    }

    this.baseUrl = clean;
  }

  public setOnUnauthorized(
    handler: ((problem: ProblemDetailsDto) => void) | null
  ): void {
    this.onUnauthorizedHandler = handler;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public getCsrfTokenFromCookie(): string | null {
    for (const cookieName of CSRF_COOKIE_NAMES) {
      const val = readBrowserCookie(cookieName);
      if (val) return val;
    }
    return null;
  }

  private async ensureCsrfToken(): Promise<string | null> {
    const existing = this.getCsrfTokenFromCookie();
    if (existing) return existing;
    if (typeof window === "undefined") return null;

    if (!this.csrfBootstrapPromise) {
      this.csrfBootstrapPromise = (async () => {
        try {
          const res = await fetch(`${this.baseUrl}/v1/public/auth/csrf`, {
            method: "GET",
            credentials: "include",
          });
          const fromCookie = this.getCsrfTokenFromCookie();
          if (fromCookie) return fromCookie;
          if (res.ok) {
            const body = (await res.json()) as ApiEnvelopeDto<{
              csrfToken?: string;
            }>;
            return body?.data?.csrfToken ?? null;
          }
          return null;
        } catch {
          return null;
        } finally {
          this.csrfBootstrapPromise = null;
        }
      })();
    }

    return this.csrfBootstrapPromise;
  }

  public async get<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  public async post<T>(
    path: string,
    body?: unknown,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  public async put<T>(
    path: string,
    body?: unknown,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "PUT", body });
  }

  public async patch<T>(
    path: string,
    body?: unknown,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "PATCH", body });
  }

  public async delete<T>(
    path: string,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "DELETE" });
  }

  public async request<T>(
    path: string,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const {
      body,
      bearerToken,
      timeoutMs = DEFAULT_TIMEOUT_MS,
      suppressUnauthorizedHandler = false,
      signal: userSignal,
      headers: userHeaders,
      credentials: userCredentials,
      ...restInit
    } = options;

    const method = (restInit.method ?? "GET").toUpperCase();
    const isBrowser = typeof window !== "undefined";
    const headers = new Headers(userHeaders);

    if (body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (bearerToken) {
      headers.set("Authorization", `Bearer ${bearerToken}`);
    } else if (isBrowser && MUTATING_METHODS.has(method)) {
      if (!headers.has("X-Requested-With")) {
        headers.set("X-Requested-With", "VCGuide");
      }
      if (!headers.has("X-CSRF-Token")) {
        let csrfToken = this.getCsrfTokenFromCookie();
        if (!csrfToken && !normalizedPath.startsWith("/v1/public/")) {
          csrfToken = await this.ensureCsrfToken();
        }
        if (csrfToken) {
          headers.set("X-CSRF-Token", csrfToken);
        }
      }
    }

    const timeoutSignal =
      timeoutMs > 0 &&
      typeof AbortSignal !== "undefined" &&
      typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(timeoutMs)
        : undefined;

    let signal: AbortSignal | undefined = userSignal ?? timeoutSignal;
    if (
      userSignal &&
      timeoutSignal &&
      typeof AbortSignal.any === "function"
    ) {
      signal = AbortSignal.any([userSignal, timeoutSignal]);
    }

    const response = await fetch(url, {
      ...restInit,
      method,
      headers,
      signal,
      ...(isBrowser
        ? { credentials: userCredentials ?? "include" }
        : userCredentials
          ? { credentials: userCredentials }
          : {}),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const contentType = response.headers.get("content-type") ?? "";
      let problem: ProblemDetailsDto;
      if (contentType.includes("json")) {
        const parsed = (await response.json()) as Partial<ProblemDetailsDto>;
        problem = {
          type: parsed.type ?? "about:blank",
          title: parsed.title ?? response.statusText,
          status: parsed.status ?? response.status,
          detail: parsed.detail ?? `HTTP ${response.status}`,
          code: parsed.code ?? "HTTP_ERROR",
          messageKey: parsed.messageKey,
          instance: parsed.instance ?? normalizedPath,
          incidentId: parsed.incidentId ?? "unknown",
          timestamp: parsed.timestamp ?? Date.now(),
          invalidParams: parsed.invalidParams,
          context: parsed.context,
          errors: parsed.errors,
        };
      } else {
        problem = {
          type: "about:blank",
          title: response.statusText || "Erro HTTP",
          status: response.status,
          detail: `Falha na requisição para ${normalizedPath} (HTTP ${response.status})`,
          code: "HTTP_ERROR",
          instance: normalizedPath,
          incidentId: "unknown",
          timestamp: Date.now(),
        };
      }

      if (
        problem.status === 401 &&
        !suppressUnauthorizedHandler &&
        !normalizedPath.startsWith("/v1/public/")
      ) {
        this.onUnauthorizedHandler?.(problem);
      }

      throw new ApiProblemError(problem);
    }

    if (
      response.status === 204 ||
      response.headers.get("content-length") === "0"
    ) {
      return undefined as T;
    }

    const text = await response.text();
    if (!text) {
      return undefined as T;
    }

    return JSON.parse(text) as T;
  }
}
