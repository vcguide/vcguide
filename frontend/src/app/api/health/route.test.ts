import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/health (frontend)", () => {
  it("returns ok liveness payload", async () => {
    const response = await GET(new Request("http://localhost:3400/api/health"));
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("gta6maps-frontend");
    expect(typeof body.timestamp).toBe("number");
  });
});
