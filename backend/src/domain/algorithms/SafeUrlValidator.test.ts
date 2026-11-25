import { describe, expect, it } from "vitest";
import {
  extractPgErrorCode,
  SafeUrlValidator,
} from "./SafeUrlValidator.js";

describe("SafeUrlValidator", () => {
  it("accepts public HTTPS URLs and rejects javascript:, data:, and private hosts", () => {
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
    expect(SafeUrlValidator.isSafeHttpUrl("https://localhost/admin")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://127.0.0.1/secret")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://192.168.1.10/img")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://10.0.0.5/img")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://172.16.0.1/img")).toBe(false);
    expect(SafeUrlValidator.isSafeHttpUrl("https://169.254.169.254/latest")).toBe(false);
  });

  it("permits safe raster image sources and blocks SVG data URLs or traversal", () => {
    expect(
      SafeUrlValidator.isSafeImageSource("/api/photos/L12,ig.jpg")
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/png;base64,iVBORw0KGgo=")
    ).toBe(true);
    expect(
      SafeUrlValidator.isSafeImageSource("data:image/webp;base64,UklGRhY=")
    ).toBe(true);

    expect(
      SafeUrlValidator.isSafeImageSource("data:image/svg+xml;base64,PHN2Zz4=")
    ).toBe(false);
    expect(
      SafeUrlValidator.isSafeImageSource("/api/photos/../secret.txt")
    ).toBe(false);
  });

  it("extracts PostgreSQL error codes from top-level and wrapped Drizzle cause errors", () => {
    expect(extractPgErrorCode({ code: "23505" })).toBe("23505");
    expect(extractPgErrorCode({ cause: { code: "23503" } })).toBe("23503");
    expect(extractPgErrorCode(new Error("generic"))).toBeUndefined();
    expect(extractPgErrorCode(null)).toBeUndefined();
  });
});
