import type { ICacheService } from "../domain/interfaces/index.js";

export interface GeoIpLocation {
  countryCode: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
}

const GEO_TTL_SECONDS = 86_400; // 24h cache per IP

function isPrivateIp(ip: string): boolean {
  return (
    !ip ||
    ip === "::1" ||
    ip.startsWith("127.") ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("172.16.") ||
    ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") ||
    ip.startsWith("172.19.") ||
    ip.startsWith("172.2") ||
    ip.startsWith("172.3") ||
    ip.startsWith("fc") ||
    ip.startsWith("fd")
  );
}

/**
 * Redis-cached IP geolocation resolver for Grafana World Map (geomap).
 * Never blocks or throws: falls back gracefully to null if offline or private IP.
 */
export class GeoIpResolver {
  private readonly cache: ICacheService;

  constructor(cache: ICacheService) {
    this.cache = cache;
  }

  public async resolve(rawIp?: string | null): Promise<GeoIpLocation> {
    const ip = (rawIp ?? "").split(",")[0]?.trim().replace(/^::ffff:/, "") ?? "";
    if (!ip || isPrivateIp(ip) || process.env.NODE_ENV === "test") {
      return { countryCode: null, city: null, lat: null, lon: null };
    }

    const cacheKey = this.cache.key("geoip", ip);
    const cached = await this.cache.getJson<GeoIpLocation>(cacheKey);
    if (cached) return cached;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1400);
      const res = await fetch(
        `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode,city,lat,lon`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);

      if (!res.ok) {
        return { countryCode: null, city: null, lat: null, lon: null };
      }

      const data = (await res.json()) as {
        status?: string;
        countryCode?: string;
        city?: string;
        lat?: number;
        lon?: number;
      };

      if (data.status !== "success") {
        return { countryCode: null, city: null, lat: null, lon: null };
      }

      const resolved: GeoIpLocation = {
        countryCode: data.countryCode ? data.countryCode.slice(0, 8).toUpperCase() : null,
        city: data.city ? data.city.slice(0, 100) : null,
        lat: typeof data.lat === "number" && Number.isFinite(data.lat) ? data.lat : null,
        lon: typeof data.lon === "number" && Number.isFinite(data.lon) ? data.lon : null,
      };

      await this.cache.setJson(cacheKey, resolved, GEO_TTL_SECONDS);
      return resolved;
    } catch {
      return { countryCode: null, city: null, lat: null, lon: null };
    }
  }
}
