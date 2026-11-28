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
const ISO2_REGEX = /^[A-Z]{2}$/;

function isPrivateIp(ip: string): boolean {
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
 * Redis-cached IP geolocation resolver for Grafana World Map (geomap).
 * Never blocks or throws: falls back gracefully to null if offline or private IP.
 */
export class GeoIpResolver implements IGeoIpResolver {
  private readonly cache: ICacheService;
  private readonly isTestEnv: boolean;
  private readonly inflightLookups = new Set<string>();

  constructor(cache: ICacheService, isTestEnv = false) {
    this.cache = cache;
    this.isTestEnv = isTestEnv;
  }

  /**
   * Returns cached location immediately and populates cache in the background on miss
   * so telemetry endpoints respond in <5ms without blocking on external HTTP calls.
   */
  public async resolve(rawIp?: string | null): Promise<GeoIpLocation> {
    const ip = (rawIp ?? "")
      .split(",")[0]
      ?.trim()
      .replace(/^::ffff:/i, "") ?? "";
    if (!ip || isPrivateIp(ip) || this.isTestEnv) {
      return { countryCode: null, city: null, lat: null, lon: null };
    }

    const cacheKey = CacheKeys.geoIp(ip);
    const cached = await this.cache.getJson<GeoIpLocation>(cacheKey);
    if (cached) return cached;

    if (!this.inflightLookups.has(ip) && this.inflightLookups.size < 25) {
      this.inflightLookups.add(ip);
      void this.fetchAndCache(ip, cacheKey).finally(() => {
        this.inflightLookups.delete(ip);
      });
    }

    return { countryCode: null, city: null, lat: null, lon: null };
  }

  private async fetchAndCache(ip: string, cacheKey: string): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1400);
    try {
      const res = await fetch(
        `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`,
        { signal: controller.signal }
      );
      if (!res.ok) {
        await this.cache.setJson(
          cacheKey,
          { countryCode: null, city: null, lat: null, lon: null },
          GEO_NEGATIVE_TTL_SECONDS
        );
        return;
      }

      const data = (await res.json()) as {
        country_code?: string;
        country?: string;
        city?: string;
        latitude?: string | number;
        longitude?: string | number;
      };
      const latNum =
        data.latitude !== undefined ? Number(data.latitude) : Number.NaN;
      const lonNum =
        data.longitude !== undefined ? Number(data.longitude) : Number.NaN;

      const rawCode = (data.country_code ?? "").trim().toUpperCase();
      const countryCode = ISO2_REGEX.test(rawCode) ? rawCode : null;

      const resolved: GeoIpLocation = {
        countryCode,
        city: data.city ? data.city.slice(0, 100) : null,
        lat: Number.isFinite(latNum) ? latNum : null,
        lon: Number.isFinite(lonNum) ? lonNum : null,
      };
      if (resolved.countryCode || resolved.city) {
        await this.cache.setJson(cacheKey, resolved, GEO_TTL_SECONDS);
      } else {
        await this.cache.setJson(
          cacheKey,
          { countryCode: null, city: null, lat: null, lon: null },
          GEO_NEGATIVE_TTL_SECONDS
        );
      }
    } catch {
      await this.cache.setJson(
        cacheKey,
        { countryCode: null, city: null, lat: null, lon: null },
        GEO_NEGATIVE_TTL_SECONDS
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
