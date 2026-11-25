const PRIVATE_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^\[?::1\]?$/i,
  /^\[?fe80:/i,
  /^\[?fc[0-9a-f]{2}:/i,
  /^\[?fd[0-9a-f]{2}:/i,
];

const RASTER_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Validates external URLs and inline image uploads against XSS (`javascript:`,
 * `data:image/svg+xml`) and SSRF targets (loopback / RFC1918 / link-local hosts).
 */
export class SafeUrlValidator {
  public static isSafeHttpUrl(
    raw: string,
    options: { allowHttp?: boolean; maxLength?: number } = {}
  ): boolean {
    const trimmed = raw.trim();
    const maxLen = options.maxLength ?? 2048;
    if (!trimmed || trimmed.length > maxLen) return false;

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return false;
    }

    const protocol = parsed.protocol.toLowerCase();
    const allowedProtocols = options.allowHttp ? ["https:", "http:"] : ["https:"];
    if (!allowedProtocols.includes(protocol)) {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();
    if (!hostname) return false;

    for (const pattern of PRIVATE_HOST_PATTERNS) {
      if (pattern.test(hostname)) {
        return false;
      }
    }

    return true;
  }

  public static isSafeImageSource(
    raw: string,
    options: { allowHttp?: boolean; maxDataUrlChars?: number } = {}
  ): boolean {
    const trimmed = raw.trim();
    if (!trimmed) return false;

    /* Internal static or API photo paths */
    if (/^\/(api\/photos|assets)\/[A-Za-z0-9._,%/-]+$/.test(trimmed)) {
      return !trimmed.includes("..");
    }

    /* Inline base64 raster images only — explicitly forbids SVG (`image/svg+xml`) */
    if (trimmed.toLowerCase().startsWith("data:")) {
      const maxChars = options.maxDataUrlChars ?? 3_500_000;
      if (trimmed.length > maxChars) return false;
      return RASTER_DATA_URL_REGEX.test(trimmed);
    }

    return SafeUrlValidator.isSafeHttpUrl(trimmed, {
      allowHttp: options.allowHttp ?? true,
      maxLength: 2048,
    });
  }
}

/**
 * Extracts PostgreSQL SQLSTATE error code directly or via Drizzle ORM v0.45 `cause`.
 */
export function extractPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const direct = (error as { code?: unknown }).code;
  if (typeof direct === "string") return direct;
  const cause = (error as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    const nested = (cause as { code?: unknown }).code;
    if (typeof nested === "string") return nested;
  }
  return undefined;
}
