import type { FastifyRequest } from "fastify";
import type { RequestClientMeta } from "../../../domain/interfaces/index.js";

const ALLOWED_PLATFORMS = new Set([
  "web_desktop",
  "web_mobile",
  "ios",
  "android",
  "api",
]);

/**
 * Unified HTTP device/platform parser shared across Auth and Telemetry flows.
 */
export class ClientMetadataParser {
  public static classifyDevice(
    userAgent?: string
  ): "mobile" | "tablet" | "desktop" {
    const ua = (userAgent ?? "").toLowerCase();
    if (/ipad|tablet|playbook|silk/.test(ua)) return "tablet";
    if (/mobile|iphone|ipod|android|blackberry|opera mini/.test(ua)) {
      return "mobile";
    }
    return "desktop";
  }

  public static extractClientMeta(
    request: FastifyRequest,
    defaultVersion: string,
    bodyVersion?: string,
    bodyPlatform?: string
  ): RequestClientMeta {
    const proxyHeader =
      (request.headers["x-proxy-id"] as string | undefined) ??
      (request.headers["cf-ray"] as string | undefined) ??
      null;
    const versionHeader = request.headers["x-app-version"] as string | undefined;
    const platformHeader = request.headers["x-platform"] as string | undefined;
    const userAgent =
      typeof request.headers["user-agent"] === "string"
        ? request.headers["user-agent"].slice(0, 250)
        : null;

    const inferredPlatform =
      userAgent && ClientMetadataParser.classifyDevice(userAgent) !== "desktop"
        ? "web_mobile"
        : "web_desktop";
    const rawPlatform = bodyPlatform ?? platformHeader ?? inferredPlatform;
    const safePlatform = ALLOWED_PLATFORMS.has(rawPlatform)
      ? rawPlatform
      : "web_desktop";

    const safeProxy = proxyHeader ? proxyHeader.trim().slice(0, 120) : null;
    const safeVersion =
      (bodyVersion ?? versionHeader ?? defaultVersion).trim().slice(0, 32) ||
      defaultVersion;

    return {
      ip: (request.ip || "127.0.0.1").slice(0, 45),
      proxy: safeProxy,
      version: safeVersion,
      platform: safePlatform,
      userAgent,
    };
  }
}
