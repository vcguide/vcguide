import type { ICacheService } from "../domain/interfaces/index.js";

export interface GeoIpLocation {
  countryCode: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
}

const GEO_TTL_SECONDS = 86_400; // 24h cache per IP

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  if (
    ip === "::1" ||
    ip.startsWith("127.") ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("169.254.") ||
    ip.startsWith("0.") ||
    /^fe80:/i.test(ip) ||
    /^fc/i.test(ip) ||
    /^fd/i.test(ip)
  ) {
    return true;
  }

  const ipv4Parts = ip.split(".");
  if (ipv4Parts.length === 4) {
    const o1 = Number(ipv4Parts[0]);
    const o2 = Number(ipv4Parts[1]);
    if (o1 === 172 && o2 >= 16 && o2 <= 31) return true;
    if (o1 === 100 && o2 >= 64 && o2 <= 127) return true;
  }

  return false;
}

/**
 * Redis-cached IP geolocation resolver for Grafana World Map (geomap).
 * Never blocks or throws: falls back gracefully to null if offline or private IP.
 */
export class GeoIpResolver {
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
    const ip = (rawIp ?? "").split(",")[0]?.trim().replace(/^::ffff:/, "") ?? "";
    if (!ip || isPrivateIp(ip) || this.isTestEnv) {
      return { countryCode: null, city: null, lat: null, lon: null };
    }

    const cacheKey = this.cache.key("geoip", ip);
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
      if (!res.ok) return;

      const data = (await res.json()) as {
        country?: string;
        city?: string;
        latitude?: string | number;
        longitude?: string | number;
      };
      const latNum =
        data.latitude !== undefined ? Number(data.latitude) : Number.NaN;
      const lonNum =
        data.longitude !== undefined ? Number(data.longitude) : Number.NaN;

      const resolved: GeoIpLocation = {
        countryCode: data.country ? data.country.slice(0, 8).toUpperCase() : null,
        city: data.city ? data.city.slice(0, 100) : null,
        lat: Number.isFinite(latNum) ? latNum : null,
        lon: Number.isFinite(lonNum) ? lonNum : null,
      };
      if (resolved.countryCode || resolved.city) {
        await this.cache.setJson(cacheKey, resolved, GEO_TTL_SECONDS);
      }
    } catch {
      /* Ignore transient GeoIP lookup failures */
    } finally {
      clearTimeout(timeout);
    }
  }
}
