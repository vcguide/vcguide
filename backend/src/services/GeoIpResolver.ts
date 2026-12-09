import type { IncomingHttpHeaders } from "node:http";
import { isIP } from "node:net";
import { CacheKeys } from "../config/CacheKeys.js";
import type {
  GeoIpLocationDto,
  ICacheService,
  IGeoIpResolver,
} from "../domain/interfaces/index.js";

export type GeoIpLocation = GeoIpLocationDto;

const GEO_TTL_SECONDS = 86_400; // 24h cache per IP
const GEO_NEGATIVE_TTL_SECONDS = 300; // 5m negative cache on failed/empty lookup
const PROVIDER_TIMEOUT_MS = 850;
const RESOLVE_WAIT_CAP_MS = 900;
const ISO2_REGEX = /^[A-Z]{2}$/;
const EMPTY_GEO: GeoIpLocation = {
  countryCode: null,
  city: null,
  lat: null,
  lon: null,
};

function normalizeCandidateIp(raw?: string | null): string {
  if (!raw) return "";
  let clean = raw.trim().replace(/^::ffff:/i, "");
  // Strip port on IPv4 like 1.2.3.4:12345 or bracketed IPv6 [::1]:1234
  if (clean.startsWith("[")) {
    const endBracket = clean.indexOf("]");
    if (endBracket > 0) {
      clean = clean.slice(1, endBracket);
    }
  } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(clean)) {
    clean = clean.split(":")[0] ?? clean;
  }
  return clean;
}

export function isPrivateIp(rawIp: string): boolean {
  const ip = normalizeCandidateIp(rawIp);
  const version = isIP(ip);
  if (version === 0) return true;

  const lower = ip.toLowerCase();
  if (
    lower === "::" ||
    lower === "::1" ||
    lower.startsWith("127.") ||
    lower.startsWith("10.") ||
    lower.startsWith("192.168.") ||
    lower.startsWith("169.254.") ||
    lower.startsWith("0.") ||
    /^fe[89ab][0-9a-f]:/i.test(lower) ||
    /^fc/i.test(lower) ||
    /^fd/i.test(lower) ||
    /^ff/i.test(lower)
  ) {
    return true;
  }

  const ipv4Parts = ip.split(".");
  if (ipv4Parts.length === 4) {
    const o1 = Number(ipv4Parts[0]);
    const o2 = Number(ipv4Parts[1]);
    if (o1 === 172 && o2 >= 16 && o2 <= 31) return true;
    if (o1 === 100 && o2 >= 64 && o2 <= 127) return true;
    if (o1 === 198 && (o2 === 18 || o2 === 19)) return true;
    if (o1 >= 224) return true;
  }

  return false;
}

/**
 * Extracts the leftmost trustworthy public client IP across CDN/reverse-proxy headers.
 */
export function extractClientIp(
  headers: IncomingHttpHeaders,
  fallbackIp?: string | null
): string {
  const readHeaderFirst = (name: string): string | null => {
    const val = headers[name];
    const str = Array.isArray(val) ? val[0] : val;
    if (!str) return null;
    for (const part of str.split(",")) {
      const candidate = normalizeCandidateIp(part);
      if (candidate && !isPrivateIp(candidate)) {
        return candidate;
      }
    }
    return null;
  };

  const fromHeaders =
    readHeaderFirst("cf-connecting-ip") ??
    readHeaderFirst("true-client-ip") ??
    readHeaderFirst("x-real-ip") ??
    readHeaderFirst("x-forwarded-for");

  if (fromHeaders) {
    return fromHeaders;
  }

  const fallbackClean = normalizeCandidateIp(fallbackIp);
  return fallbackClean && !isPrivateIp(fallbackClean) ? fallbackClean : "";
}

/**
 * Detects Apple iCloud Private Relay / Safari Privacy Proxy egress IP ranges and ISP metadata.
 */
export function isApplePrivateRelayIp(
  ip: string,
  ispOrOrg?: string | null
): boolean {
  const meta = (ispOrOrg ?? "").toLowerCase();
  if (
    meta.includes("icloud private relay") ||
    meta.includes("apple private relay")
  ) {
    return true;
  }

  const parts = normalizeCandidateIp(ip).split(".");
  if (parts.length !== 4) return false;
  const o1 = Number(parts[0]);
  const o2 = Number(parts[1]);

  // Known Apple iCloud Private Relay / Fastly-Cloudflare Apple egress CIDR blocks
  if (o1 === 172 && o2 >= 224 && o2 <= 239) return true;
  if (o1 === 104 && o2 === 28) return true;
  if (o1 === 146 && o2 === 75) return true;
  return false;
}

function formatResolvedCity(
  city: string | null | undefined,
  ip: string,
  ispOrOrg?: string | null
): string | null {
  const clean = city?.trim();
  if (!clean) return null;
  if (isApplePrivateRelayIp(ip, ispOrOrg)) {
    const suffix = " (iCloud Relay)";
    const maxBase = Math.max(1, 100 - suffix.length);
    return `${clean.slice(0, maxBase)}${suffix}`;
  }
  return clean.slice(0, 100);
}

/**
 * Redis-cached multi-provider IP geolocation resolver for Grafana World Map & Live View.
 * Coalesces concurrent misses and bounds lookup latency within 900ms.
 */
export class GeoIpResolver implements IGeoIpResolver {
  private readonly cache: ICacheService;
  private readonly isTestEnv: boolean;
  private readonly inflightLookups = new Map<string, Promise<GeoIpLocation>>();

  constructor(cache: ICacheService, isTestEnv = false) {
    this.cache = cache;
    this.isTestEnv = isTestEnv;
  }

  public async resolve(rawIp?: string | null): Promise<GeoIpLocation> {
    const ip =
      rawIp
        ?.split(",")
        .map((part) => normalizeCandidateIp(part))
        .find((part) => part.length > 0 && !isPrivateIp(part)) ?? "";

    if (!ip || isPrivateIp(ip) || this.isTestEnv) {
      return EMPTY_GEO;
    }

    const cacheKey = CacheKeys.geoIp(ip);
    const cached = await this.cache.getJson<GeoIpLocation>(cacheKey);
    if (cached) return cached;

    let lookupPromise = this.inflightLookups.get(ip);
    if (!lookupPromise) {
      if (this.inflightLookups.size >= 40) {
        return EMPTY_GEO;
      }
      lookupPromise = this.fetchAndCache(ip, cacheKey).finally(() => {
        this.inflightLookups.delete(ip);
      });
      this.inflightLookups.set(ip, lookupPromise);
    }

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        lookupPromise,
        new Promise<GeoIpLocation>((resolve) => {
          timeoutId = setTimeout(() => resolve(EMPTY_GEO), RESOLVE_WAIT_CAP_MS);
        }),
      ]);
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  }

  private async fetchWithTimeout(url: string): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryIpApi(ip: string): Promise<GeoIpLocation | null> {
    try {
      const res = await this.fetchWithTimeout(
        `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode,region,regionName,city,lat,lon,isp,org,proxy,hosting&lang=pt-BR`
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        status?: string;
        countryCode?: string;
        city?: string;
        lat?: number;
        lon?: number;
        isp?: string;
        org?: string;
      };
      if (data.status && data.status !== "success") return null;
      const rawCode = (data.countryCode ?? "").trim().toUpperCase();
      const countryCode = ISO2_REGEX.test(rawCode) ? rawCode : null;
      const city = formatResolvedCity(
        data.city,
        ip,
        `${data.isp ?? ""} ${data.org ?? ""}`
      );
      if (!countryCode && !city) return null;
      return {
        countryCode,
        city,
        lat: typeof data.lat === "number" && Number.isFinite(data.lat) ? data.lat : null,
        lon: typeof data.lon === "number" && Number.isFinite(data.lon) ? data.lon : null,
      };
    } catch {
      return null;
    }
  }

  private async tryIpWhoIs(ip: string): Promise<GeoIpLocation | null> {
    try {
      const res = await this.fetchWithTimeout(
        `https://ipwho.is/${encodeURIComponent(ip)}`
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        success?: boolean;
        country_code?: string;
        city?: string;
        latitude?: number;
        longitude?: number;
        connection?: { isp?: string; org?: string };
      };
      if (data.success === false) return null;
      const rawCode = (data.country_code ?? "").trim().toUpperCase();
      const countryCode = ISO2_REGEX.test(rawCode) ? rawCode : null;
      const city = formatResolvedCity(
        data.city,
        ip,
        `${data.connection?.isp ?? ""} ${data.connection?.org ?? ""}`
      );
      if (!countryCode && !city) return null;
      return {
        countryCode,
        city,
        lat:
          typeof data.latitude === "number" && Number.isFinite(data.latitude)
            ? data.latitude
            : null,
        lon:
          typeof data.longitude === "number" && Number.isFinite(data.longitude)
            ? data.longitude
            : null,
      };
    } catch {
      return null;
    }
  }

  private async tryGeoJs(ip: string): Promise<GeoIpLocation | null> {
    try {
      const res = await this.fetchWithTimeout(
        `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        country_code?: string;
        city?: string;
        latitude?: string | number;
        longitude?: string | number;
        organization_name?: string;
      };
      const rawCode = (data.country_code ?? "").trim().toUpperCase();
      const countryCode = ISO2_REGEX.test(rawCode) ? rawCode : null;
      const latNum =
        data.latitude !== undefined ? Number(data.latitude) : Number.NaN;
      const lonNum =
        data.longitude !== undefined ? Number(data.longitude) : Number.NaN;
      const city = formatResolvedCity(data.city, ip, data.organization_name);
      if (!countryCode && !city) return null;
      return {
        countryCode,
        city,
        lat: Number.isFinite(latNum) ? latNum : null,
        lon: Number.isFinite(lonNum) ? lonNum : null,
      };
    } catch {
      return null;
    }
  }

  private async fetchAndCache(
    ip: string,
    cacheKey: string
  ): Promise<GeoIpLocation> {
    const resolved =
      (await this.tryIpApi(ip)) ??
      (await this.tryIpWhoIs(ip)) ??
      (await this.tryGeoJs(ip));

    if (resolved && (resolved.countryCode || resolved.city)) {
      await this.cache.setJson(cacheKey, resolved, GEO_TTL_SECONDS);
      return resolved;
    }

    await this.cache.setJson(cacheKey, EMPTY_GEO, GEO_NEGATIVE_TTL_SECONDS);
    return EMPTY_GEO;
  }
}
