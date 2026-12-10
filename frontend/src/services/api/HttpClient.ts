import type { ProblemDetailsDto } from "@/types/config";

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
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * POO REST client shared between Server Components and Client Components.
 * Enforces strict separation between Frontend and Backend APIs, request timeouts,
 * and centralized authenticated 401 session expiration handling.
 */
export class HttpClient {
  private readonly baseUrl: string;
  private onUnauthorizedHandler: ((problem: ProblemDetailsDto) => void) | null =
    null;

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
      signal: userSignal,
      headers: userHeaders,
      ...restInit
    } = options;

    const headers = new Headers(userHeaders);
    if (body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (bearerToken) {
      headers.set("Authorization", `Bearer ${bearerToken}`);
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
      headers,
      signal,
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

      if (problem.status === 401 && Boolean(bearerToken)) {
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
