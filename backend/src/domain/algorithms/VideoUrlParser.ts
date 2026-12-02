import type { VideoProvidersConfig } from "../../config/ConfigSchemas.js";

export interface ParsedVideoGuide {
  provider: string;
  videoId: string;
  originalUrl: string;
  startSeconds: number;
}

const MAX_VIDEO_START_SECONDS = 86_400;

function canonicalizeHttpsUrl(parsed: URL): string {
  const clone = new URL(parsed.toString());
  clone.protocol = "https:";
  clone.username = "";
  clone.password = "";
  return clone.toString();
}

/**
 * Pure deterministic parser for community video guide URLs validated strictly
 * against `config/video-providers.config.json` host whitelists.
 */
export class VideoUrlParser {
  public static parse(
    rawUrl: string,
    providersConfig: VideoProvidersConfig,
    explicitStartSeconds?: number
  ): ParsedVideoGuide | null {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return null;
    }

    if (parsed.username || parsed.password) {
      return null;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    const startSeconds =
      explicitStartSeconds !== undefined &&
      Number.isFinite(explicitStartSeconds) &&
      explicitStartSeconds >= 0 &&
      explicitStartSeconds <= MAX_VIDEO_START_SECONDS
        ? Math.floor(explicitStartSeconds)
        : VideoUrlParser.extractStartSeconds(parsed);

    const canonicalUrl = canonicalizeHttpsUrl(parsed);

    for (const provider of providersConfig.providers) {
      if (!provider.allowedHosts.some((h) => h.toLowerCase() === host)) {
        continue;
      }

      if (provider.id === "youtube_shorts") {
        const shortsMatch = parsed.pathname.match(
          /^\/shorts\/([a-zA-Z0-9_-]{6,20})\/?(?:$|[?#])/
        );
        if (shortsMatch?.[1]) {
          return {
            provider: "youtube_shorts",
            videoId: shortsMatch[1],
            originalUrl: canonicalUrl,
            startSeconds,
          };
        }
        continue;
      }

      if (provider.id === "youtube") {
        if (parsed.pathname.startsWith("/shorts/")) continue;
        if (host === "youtu.be") {
          const id = parsed.pathname.replace(/^\/+/, "").split("/")[0];
          if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
            return {
              provider: "youtube",
              videoId: id,
              originalUrl: canonicalUrl,
              startSeconds,
            };
          }
        }
        const vParam = parsed.searchParams.get("v");
        if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
          return {
            provider: "youtube",
            videoId: vParam,
            originalUrl: canonicalUrl,
            startSeconds,
          };
        }
        const embedMatch = parsed.pathname.match(
          /^\/embed\/([a-zA-Z0-9_-]{6,20})\/?(?:$|[?#])/
        );
        if (embedMatch?.[1]) {
          return {
            provider: "youtube",
            videoId: embedMatch[1],
            originalUrl: canonicalUrl,
            startSeconds,
          };
        }
      }

      if (provider.id === "tiktok") {
        const tiktokMatch = parsed.pathname.match(
          /\/video\/(\d{6,25})\/?(?:$|[?#])/
        );
        if (tiktokMatch?.[1]) {
          return {
            provider: "tiktok",
            videoId: tiktokMatch[1],
            originalUrl: canonicalUrl,
            startSeconds: 0,
          };
        }
      }

      if (provider.id === "instagram_reels") {
        const reelMatch = parsed.pathname.match(
          /^\/(?:reel|reels)\/([a-zA-Z0-9_-]{5,30})\/?(?:$|[?#])/
        );
        if (reelMatch?.[1]) {
          return {
            provider: "instagram_reels",
            videoId: reelMatch[1],
            originalUrl: canonicalUrl,
            startSeconds: 0,
          };
        }
      }

      if (provider.id === "x_twitter") {
        const xMatch = parsed.pathname.match(
          /^\/[a-zA-Z0-9_]{1,30}\/status\/(\d{6,25})(?:\/(?:video|photo)\/\d+)?\/?(?:$|[?#])/
        );
        if (xMatch?.[1]) {
          return {
            provider: "x_twitter",
            videoId: xMatch[1],
            originalUrl: canonicalUrl,
            startSeconds: 0,
          };
        }
      }
    }

    return null;
  }

  private static extractStartSeconds(url: URL): number {
    const raw = (url.searchParams.get("t") ?? url.searchParams.get("start") ?? "").trim();
    if (!raw) return 0;
    if (/^\d+$/.test(raw)) {
      const secs = Number(raw);
      return Number.isFinite(secs)
        ? Math.min(MAX_VIDEO_START_SECONDS, Math.max(0, secs))
        : 0;
    }

    const match = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (!match || (!match[1] && !match[2] && !match[3])) return 0;
    const h = Number(match[1] ?? 0);
    const m = Number(match[2] ?? 0);
    const s = Number(match[3] ?? 0);
    const total = h * 3600 + m * 60 + s;
    return Number.isFinite(total)
      ? Math.min(MAX_VIDEO_START_SECONDS, Math.max(0, total))
      : 0;
  }
}
