import { afterEach, describe, expect, it, vi } from "vitest";
import { createInMemoryCache } from "../test-utils/inMemoryRepos.js";
import { GeoIpResolver } from "./GeoIpResolver.js";

describe("GeoIpResolver", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ignores private/loopback/invalid IPs and resolves cached public ISO-2 codes", async () => {
    const { cache } = createInMemoryCache();
    const resolver = new GeoIpResolver(cache, false);

    expect(await resolver.resolve("127.0.0.1")).toEqual({
      countryCode: null,
      city: null,
      lat: null,
      lon: null,
    });
    expect(await resolver.resolve("::ffff:192.168.1.5")).toEqual({
      countryCode: null,
      city: null,
      lat: null,
      lon: null,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            country_code: "br",
            city: "São Paulo",
            latitude: "-23.55",
            longitude: "-46.63",
          }),
          { status: 200 }
        )
      )
    );

    /* Non-blocking warm-up returns null immediately, then caches result */
    const first = await resolver.resolve("8.8.8.8");
    expect(first.countryCode).toBeNull();
    await new Promise((r) => setTimeout(r, 25));

    const second = await resolver.resolve("8.8.8.8");
    expect(second.countryCode).toBe("BR");
    expect(second.city).toBe("São Paulo");
    expect(second.lat).toBe(-23.55);
  });
});
