import { afterEach, describe, expect, it, vi } from "vitest";
import { createInMemoryCache } from "../test-utils/inMemoryRepos.js";
import {
  extractClientIp,
  GeoIpResolver,
  isApplePrivateRelayIp,
} from "./GeoIpResolver.js";

describe("GeoIpResolver", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("extracts trustworthy public client IPs across proxy headers", () => {
    expect(
      extractClientIp(
        {
          "x-forwarded-for": "127.0.0.1, 189.4.120.204, 172.18.0.5",
          "x-real-ip": "10.0.0.1",
        },
        "127.0.0.1"
      )
    ).toBe("189.4.120.204");

    expect(
      extractClientIp(
        {
          "cf-connecting-ip": "191.244.197.60",
          "x-forwarded-for": "104.28.63.137",
        },
        "127.0.0.1"
      )
    ).toBe("191.244.197.60");
  });

  it("identifies Apple iCloud Private Relay egress ranges and ISP metadata", () => {
    expect(isApplePrivateRelayIp("172.225.209.11")).toBe(true);
    expect(isApplePrivateRelayIp("104.28.63.137")).toBe(true);
    expect(
      isApplePrivateRelayIp("200.150.10.20", "iCloud Private Relay")
    ).toBe(true);
    expect(
      isApplePrivateRelayIp("189.4.120.204", "Claro NXT Telecomunicacoes")
    ).toBe(false);
  });

  it("ignores private IPs, resolves primary provider immediately, and tags iCloud Relay", async () => {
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

    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("ip-api.com") && url.includes("189.4.120.204")) {
        return new Response(
          JSON.stringify({
            status: "success",
            countryCode: "BR",
            city: "Florianópolis",
            lat: -27.5969,
            lon: -48.5495,
            isp: "Vivo Fibra",
          }),
          { status: 200 }
        );
      }
      if (url.includes("ip-api.com") && url.includes("172.225.209.11")) {
        return new Response(
          JSON.stringify({
            status: "success",
            countryCode: "BR",
            city: "Curitiba",
            lat: -25.4202,
            lon: -49.2762,
            isp: "Cloudflare",
          }),
          { status: 200 }
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    /* Concurrent cache-miss lookups share a single in-flight fetch */
    const [a, b] = await Promise.all([
      resolver.resolve("189.4.120.204"),
      resolver.resolve("189.4.120.204"),
    ]);
    expect(a).toEqual({
      countryCode: "BR",
      city: "Florianópolis",
      lat: -27.5969,
      lon: -48.5495,
    });
    expect(b).toEqual(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const relayResult = await resolver.resolve("172.225.209.11");
    expect(relayResult.city).toBe("Curitiba (iCloud Relay)");
  });

  it("falls back to secondary providers when primary lookup fails", async () => {
    const { cache } = createInMemoryCache();
    const resolver = new GeoIpResolver(cache, false);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("ip-api.com")) {
          return new Response("rate limited", { status: 429 });
        }
        if (url.includes("ipwho.is")) {
          return new Response(
            JSON.stringify({
              success: true,
              country_code: "BR",
              city: "São Paulo",
              latitude: -23.5475,
              longitude: -46.6361,
            }),
            { status: 200 }
          );
        }
        return new Response("not found", { status: 404 });
      })
    );

    const result = await resolver.resolve("200.147.35.149");
    expect(result).toEqual({
      countryCode: "BR",
      city: "São Paulo",
      lat: -23.5475,
      lon: -46.6361,
    });
  });
});
