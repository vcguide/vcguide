import { describe, expect, it } from "vitest";
import { ApiProblemError } from "@/services/api/HttpClient";
import { ErrorMapper } from "./ErrorMapper";

describe("ErrorMapper", () => {
  it("normalizes ApiProblemError with translation lookup and incidentId", () => {
    const err = new ApiProblemError({
      type: "https://gta6maps.com.br/errors/unauthorized",
      title: "Unauthorized",
      status: 401,
      detail: "Authentication required",
      code: "UNAUTHORIZED",
      messageKey: "auth.error.unauthorized",
      instance: "/v1/me",
      incidentId: "inc-999",
      timestamp: Date.now(),
    });

    const mapped = ErrorMapper.normalize(err, (key, fallback) =>
      key === "auth.error.unauthorized"
        ? "Autenticação obrigatória ou sessão expirada."
        : fallback ?? key
    );

    expect(mapped.status).toBe(401);
    expect(mapped.code).toBe("UNAUTHORIZED");
    expect(mapped.incidentId).toBe("inc-999");
    expect(mapped.message).toBe("Autenticação obrigatória ou sessão expirada.");
  });
});
