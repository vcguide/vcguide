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
            type: "https://gta6maps.com.br/errors/unauthorized",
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
});
