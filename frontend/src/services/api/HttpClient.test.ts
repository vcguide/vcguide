import { describe, expect, it, vi, afterEach } from "vitest";
import { ApiProblemError, HttpClient } from "./HttpClient";

describe("HttpClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses RFC 9457 Problem Details errors cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            type: "https://vcguide.com.br/errors/unauthorized",
            title: "Não autenticado",
            status: 401,
            detail: "Autenticação obrigatória para acessar este recurso.",
            code: "UNAUTHORIZED",
            instance: "/v1/me",
            incidentId: "inc-123",
            timestamp: 1795278000000,
          }),
          {
            status: 401,
            headers: { "content-type": "application/problem+json" },
          }
        )
      )
    );

    const client = new HttpClient("http://localhost:3401");

    await expect(client.get("/v1/me")).rejects.toMatchObject({
      name: "ApiProblemError",
      problem: {
        status: 401,
        code: "UNAUTHORIZED",
        incidentId: "inc-123",
      },
    });
  });

  it("preserves messageKey and invalidParams from Problem Details and supports 204 responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              type: "https://vcguide.com.br/errors/validation",
              title: "Erro de Validação",
              status: 422,
              detail: "Dados inválidos",
              code: "VALIDATION_ERROR",
              messageKey: "error.validation.detail",
              invalidParams: [{ name: "password", reason: "Min 8 chars" }],
              instance: "/v1/public/auth/register",
              incidentId: "inc-val",
              timestamp: 1795278000000,
            }),
            {
              status: 422,
              headers: { "content-type": "application/problem+json" },
            }
          )
        )
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
    );

    const client = new HttpClient("http://localhost:3401");

    await expect(client.post("/v1/public/auth/register", {})).rejects.toMatchObject({
      name: "ApiProblemError",
      problem: {
        status: 422,
        messageKey: "error.validation.detail",
        invalidParams: [{ name: "password", reason: "Min 8 chars" }],
      },
    });

    await expect(client.delete("/v1/admin/redis/key")).resolves.toBeUndefined();
  });

  it("sends Bearer authorization header and parses JSON payloads", async () => {
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    const client = new HttpClient("http://localhost:3401/");
    const result = await client.get<{ status: string }>("/v1/public/status", {
      bearerToken: "abc",
    });

    expect(result.status).toBe("ok");
    const [, init] = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer abc");
  });

  it("exposes ApiProblemError class instance checks", () => {
    const err = new ApiProblemError({
      type: "about:blank",
      title: "Erro",
      status: 400,
      detail: "Inválido",
      code: "VALIDATION_ERROR",
      instance: "/test",
      incidentId: "id",
      timestamp: Date.now(),
    });
    expect(err).toBeInstanceOf(Error);
    expect(err.problem.status).toBe(400);
  });

  it("triggers onUnauthorized only on 401 when bearerToken is present and attaches timeout signal", async () => {
    const unauthorizedHandler = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 401,
            title: "Não autenticado",
            detail: "Sessão expirada.",
            code: "UNAUTHORIZED",
          }),
          { status: 401, headers: { "content-type": "application/problem+json" } }
        )
      )
    );

    const client = new HttpClient("http://localhost:3401");
    client.setOnUnauthorized(unauthorizedHandler);

    await expect(client.post("/v1/public/auth/login", {})).rejects.toBeInstanceOf(
      ApiProblemError
    );
    expect(unauthorizedHandler).not.toHaveBeenCalled();

    await expect(
      client.get("/v1/me", { bearerToken: "expired-jwt", timeoutMs: 5000 })
    ).rejects.toBeInstanceOf(ApiProblemError);
    expect(unauthorizedHandler).toHaveBeenCalledTimes(1);

    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(init.signal).toBeDefined();
  });

  it("propagates TimeoutError cleanly without invoking onUnauthorized", async () => {
    const unauthorizedHandler = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException(
          "The operation was aborted due to timeout",
          "TimeoutError"
        );
      })
    );

    const client = new HttpClient("http://localhost:3401");
    client.setOnUnauthorized(unauthorizedHandler);

    await expect(
      client.get("/v1/public/status", { timeoutMs: 25 })
    ).rejects.toMatchObject({ name: "TimeoutError" });
    expect(unauthorizedHandler).not.toHaveBeenCalled();
  });

  it("sends credentials=include, X-Requested-With, and X-CSRF-Token in browser mutations", async () => {
    vi.stubGlobal("window", {
      location: { protocol: "https:" },
    });
    vi.stubGlobal("document", {
      cookie: "__Host-vcg_csrf=csrf_secret_token_123456; other=val",
    });
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    const client = new HttpClient("https://vcguide.com.br");
    await client.patch("/v1/me/preferences", { hideFoundPins: true });

    const [, init] = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(init.credentials).toBe("include");
    expect(headers.get("X-Requested-With")).toBe("VCGuide");
    expect(headers.get("X-CSRF-Token")).toBe("csrf_secret_token_123456");
  });
});
