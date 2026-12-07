import { afterEach, describe, expect, it } from "vitest";
import { resolveCanonicalBaseUrl } from "./seoSchema";

describe("resolveCanonicalBaseUrl", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("ignores raw IPv4 NEXT_PUBLIC_APP_URL values and falls back to canonical domain", () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://198.89.99.42:3400";
    expect(resolveCanonicalBaseUrl()).toBe("https://vcguide.com.br");
  });

  it("ignores temporary sslip.io hosts and falls back to canonical domain", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://gta6maps.198.89.99.42.sslip.io";
    expect(resolveCanonicalBaseUrl()).toBe("https://vcguide.com.br");
  });

  it("accepts and trims trailing slash from valid canonical URL", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://vcguide.com.br/";
    expect(resolveCanonicalBaseUrl()).toBe("https://vcguide.com.br");
  });
});
