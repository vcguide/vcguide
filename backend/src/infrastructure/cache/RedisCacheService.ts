import { Redis } from "ioredis";
import type {
  HealthProbeResult,
  ICacheService,
  IRedisInspector,
  RateLimitResult,
} from "../../domain/interfaces/index.js";

const REDIS_PREFIX = "gta6maps:";
const CIRCUIT_BREAKER_THRESHOLD = 3;
const CIRCUIT_BREAKER_COOLDOWN_MS = 15_000;

const RATE_LIMIT_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[1]))
  return { current, tonumber(ARGV[1]) }
end
local ttl = redis.call("TTL", KEYS[1])
if ttl < 0 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

/**
 * POO Redis cache & rate-limit adapter implementing non-blocking circuit breaker,
 * strict `gta6maps:*` namespacing, and `SCAN + PIPELINE DEL` prefix invalidation.
 */
export class RedisCacheService implements ICacheService, IRedisInspector {
  private readonly client: Redis;
  private connectingPromise: Promise<void> | null = null;
  private failures = 0;
  private openUntil = 0;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 2_000,
      retryStrategy(times) {
        return Math.min(times * 500, 10_000);
      },
    });

    this.client.on("error", () => {
      this.recordFailure();
    });

    this.client.on("ready", () => {
      this.resetBreaker();
    });
  }

  public key(...parts: Array<string | number>): string {
    return `${REDIS_PREFIX}${parts.join(":")}`;
  }

  public isCircuitOpen(): boolean {
    if (this.openUntil === 0) return false;
    if (Date.now() >= this.openUntil) {
      this.resetBreaker();
      return false;
    }
    return true;
  }

  public async getJson<T>(key: string): Promise<T | null> {
    if (this.isCircuitOpen()) return null;

    try {
      await this.ensureConnected();
      const raw = await this.client.get(key);
      this.resetBreaker();
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      this.recordFailure();
      return null;
    }
  }

  public async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (this.isCircuitOpen()) return;

    try {
      await this.ensureConnected();
      await this.client.set(key, JSON.stringify(value), "EX", ttlSeconds);
      this.resetBreaker();
    } catch {
      this.recordFailure();
    }
  }

  public async del(key: string): Promise<void> {
    if (this.isCircuitOpen()) return;

    try {
      await this.ensureConnected();
      await this.client.del(key);
      this.resetBreaker();
    } catch {
      this.recordFailure();
    }
  }

  public async deleteByPrefix(prefix: string): Promise<number> {
    if (this.isCircuitOpen()) return 0;

    let deleted = 0;
    let cursor = "0";
    try {
      await this.ensureConnected();
      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          "MATCH",
          `${prefix}*`,
          "COUNT",
          100
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          const pipeline = this.client.pipeline();
          for (const k of keys) {
            pipeline.del(k);
          }
          await pipeline.exec();
          deleted += keys.length;
        }
      } while (cursor !== "0");
      this.resetBreaker();
    } catch {
      this.recordFailure();
    }
    return deleted;
  }

  public async checkRateLimit(
    scope: string,
    identifier: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult> {
    const fallbackReset = Date.now() + windowSeconds * 1000;
    if (this.isCircuitOpen()) {
      return { allowed: true, remaining: limit, resetAtEpochMs: fallbackReset };
    }

    const fullKey = this.key("ratelimit", identifier, scope);
    try {
      await this.ensureConnected();
      const rawResult = (await this.client.eval(
        RATE_LIMIT_LUA,
        1,
        fullKey,
        String(windowSeconds)
      )) as [number | string, number | string];

      const count = Number(rawResult?.[0] ?? 1);
      const ttl = Number(rawResult?.[1] ?? windowSeconds);
      const effectiveTtl = ttl > 0 ? ttl : windowSeconds;
      this.resetBreaker();
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetAtEpochMs: Date.now() + effectiveTtl * 1000,
      };
    } catch {
      this.recordFailure();
      return { allowed: true, remaining: limit, resetAtEpochMs: fallbackReset };
    }
  }

  public async ping(): Promise<HealthProbeResult> {
    if (this.isCircuitOpen()) {
      return { ok: false, latencyMs: 0, error: "Circuit breaker open" };
    }

    const start = Date.now();
    try {
      await this.ensureConnected();
      const pong = await this.client.ping();
      this.resetBreaker();
      return {
        ok: pong === "PONG",
        latencyMs: Date.now() - start,
      };
    } catch (error) {
      this.recordFailure();
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : "Unknown Redis error",
      };
    }
  }

  public async getAdminStats(): Promise<{
    connected: boolean;
    circuitOpen: boolean;
    latencyMs: number;
    version: string;
    uptimeSeconds: number;
    usedMemoryHuman: string;
    usedMemoryPeakHuman: string;
    connectedClients: number;
    totalKeys: number;
    keyspaceHits: number;
    keyspaceMisses: number;
    hitRatePercent: number;
  }> {
    const probe = await this.ping();
    if (!probe.ok) {
      return {
        connected: false,
        circuitOpen: this.isCircuitOpen(),
        latencyMs: probe.latencyMs,
        version: "offline",
        uptimeSeconds: 0,
        usedMemoryHuman: "0B",
        usedMemoryPeakHuman: "0B",
        connectedClients: 0,
        totalKeys: 0,
        keyspaceHits: 0,
        keyspaceMisses: 0,
        hitRatePercent: 0,
      };
    }

    try {
      const [infoRaw, dbSize] = await Promise.all([
        this.client.info(),
        this.client.dbsize(),
      ]);
      const map = new Map<string, string>();
      for (const line of infoRaw.split(/\r?\n/)) {
        const idx = line.indexOf(":");
        if (idx > 0 && !line.startsWith("#")) {
          map.set(line.slice(0, idx), line.slice(idx + 1));
        }
      }
      const hits = Number(map.get("keyspace_hits") ?? 0);
      const misses = Number(map.get("keyspace_misses") ?? 0);
      const total = hits + misses;
      const hitRatePercent =
        total > 0 ? Math.round((hits / total) * 1000) / 10 : 100;

      return {
        connected: true,
        circuitOpen: false,
        latencyMs: probe.latencyMs,
        version: map.get("redis_version") ?? "7.x",
        uptimeSeconds: Number(map.get("uptime_in_seconds") ?? 0),
        usedMemoryHuman: map.get("used_memory_human") ?? "0B",
        usedMemoryPeakHuman: map.get("used_memory_peak_human") ?? "0B",
        connectedClients: Number(map.get("connected_clients") ?? 0),
        totalKeys: dbSize,
        keyspaceHits: hits,
        keyspaceMisses: misses,
        hitRatePercent,
      };
    } catch {
      this.recordFailure();
      return {
        connected: false,
        circuitOpen: this.isCircuitOpen(),
        latencyMs: probe.latencyMs,
        version: "error",
        uptimeSeconds: 0,
        usedMemoryHuman: "0B",
        usedMemoryPeakHuman: "0B",
        connectedClients: 0,
        totalKeys: 0,
        keyspaceHits: 0,
        keyspaceMisses: 0,
        hitRatePercent: 0,
      };
    }
  }

  public async scanKeys(
    pattern = "gta6maps:*",
    limit = 60
  ): Promise<Array<{ key: string; ttlSeconds: number; type: string }>> {
    if (this.isCircuitOpen()) return [];
    const safePattern = pattern.startsWith(REDIS_PREFIX)
      ? pattern
      : `${REDIS_PREFIX}${pattern.replace(/^\*+/, "")}*`;
    const maxKeys = Math.min(Math.max(limit, 1), 150);

    try {
      await this.ensureConnected();
      const collected: string[] = [];
      let cursor = "0";
      let guard = 0;
      do {
        const [nextCursor, batch] = await this.client.scan(
          cursor,
          "MATCH",
          safePattern,
          "COUNT",
          100
        );
        cursor = nextCursor;
        for (const k of batch) {
          collected.push(k);
          if (collected.length >= maxKeys) break;
        }
        guard += 1;
      } while (cursor !== "0" && collected.length < maxKeys && guard < 25);

      if (collected.length === 0) return [];
      const pipeline = this.client.pipeline();
      for (const k of collected) {
        pipeline.ttl(k);
        pipeline.type(k);
      }
      const res = await pipeline.exec();
      const items: Array<{ key: string; ttlSeconds: number; type: string }> = [];
      for (let i = 0; i < collected.length; i += 1) {
        const ttlVal = Number(res?.[i * 2]?.[1] ?? -1);
        const typeVal = String(res?.[i * 2 + 1]?.[1] ?? "string");
        items.push({
          key: collected[i]!,
          ttlSeconds: Number.isFinite(ttlVal) ? ttlVal : -1,
          type: typeVal,
        });
      }
      this.resetBreaker();
      return items;
    } catch {
      this.recordFailure();
      return [];
    }
  }

  public async close(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  private async ensureConnected(): Promise<void> {
    const st = this.client.status;
    if (st === "ready" || st === "connect") return;

    if (!this.connectingPromise && (st === "wait" || st === "close" || st === "end")) {
      this.connectingPromise = this.client
        .connect()
        .catch((err) => {
          throw err;
        })
        .finally(() => {
          this.connectingPromise = null;
        });
    }

    if (this.connectingPromise) {
      await this.connectingPromise;
    }
  }

  private recordFailure(): void {
    this.failures += 1;
    if (this.failures >= CIRCUIT_BREAKER_THRESHOLD) {
      this.openUntil = Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS;
    }
  }

  private resetBreaker(): void {
    this.failures = 0;
    this.openUntil = 0;
  }
}
