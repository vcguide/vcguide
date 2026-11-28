import { describe, expect, it } from "vitest";
import { extractPgErrorCode } from "../../infrastructure/database/pgErrors.js";
import { SafeUrlValidator } from "./SafeUrlValidator.js";

describe("SafeUrlValidator", () => {
  it("accepts public HTTPS URLs and rejects javascript:, data:, credentials, and private/SSRF hosts", () => {
    expect(
      SafeUrlValidator.isSafeHttpUrl("https://cdn.example.com/photo.jpg")
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeHttpUrl("http://example.com/video", { allowHttp: true })
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeHttpUrl("http://example.com/video", { allowHttp: false })
    ).toBe(false);

    expect(SafeUrlValidator.isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://user:pass@cdn.example.com/a.jpg")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://localhost/admin")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://localhost./admin")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://sub.localhost/admin")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://gta6maps-redis:6379/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://127.0.0.1/secret")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://192.168.1.10/img")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://10.0.0.5/img")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://172.16.0.1/img")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://169.254.169.254/latest")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://198.18.0.1/bench")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://224.0.0.1/multicast")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[::]/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[::1]/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[::ffff:127.0.0.1]/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[::ffff:169.254.169.254]/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[fe90::1]/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[fc00::1]/")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://[64:ff9b::127.0.0.1]/")).toBe(false);
  });

  it("permits safe raster image sources, validates magic bytes, and blocks SVG/encoded traversal", () => {
    expect(
      SafeUrlValidator.isSafeImageSource("/api/photos/L12,ig.jpg")
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/png;base64,iVBORw0KGgo=")
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/jpeg;base64,/9j/4AAQSkZJRg==")
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/webp;base64,UklGRhY=")
    ).toBe(true);

    /* HTML/script disguised with raster mime type must fail magic-byte check */
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/png;base64,PHNjcmlwdD4=")
    ).toBe(false);
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/svg+xml;base64,PHN2Zz4=")
    ).toBe(false);
    expect(
      SafeUrlValidator.isSafeImageSource("/api/photos/../secret.txt")
    ).toBe(false);
    expect(
      SafeUrlValidator.isSafeImageSource("/api/photos/%2e%2e/secret.txt")
    ).toBe(false);
  });

  it("extracts PostgreSQL error codes from top-level and wrapped Drizzle cause errors", () => {
    expect(extractPgErrorCode({ code: "23505" })).toBe("23505");
    expect(extractPgErrorCode({ cause: { code: "23503" } })).toBe("23503");
    expect(extractPgErrorCode(new Error("generic"))).toBeUndefined();
    expect(extractPgErrorCode(null)).toBeUndefined();
  });
});
