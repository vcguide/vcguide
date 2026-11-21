import { Redis } from "ioredis";

export const REDIS_PREFIX = "gta6maps:";

const CIRCUIT_BREAKER_THRESHOLD = 3;
const CIRCUIT_BREAKER_COOLDOWN_MS = 15_000;

const globalForRedis = globalThis as unknown as {
  gta6mapsRedis?: Redis;
  gta6mapsRedisBreaker?: {
    failures: number;
    openUntil: number;
  };
};

const breaker = (globalForRedis.gta6mapsRedisBreaker ??= {
  failures: 0,
  openUntil: 0,
});

function createRedisClient(): Redis {
  const url = process.env.REDIS_URL ?? "redis://127.0.0.1:6381";
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 2_000,
    retryStrategy(times) {
      if (times > 3) {
        return null;
      }
      return Math.min(times * 150, 1_000);
    },
  });

  client.on("error", () => {
    breaker.failures += 1;
    if (breaker.failures >= CIRCUIT_BREAKER_THRESHOLD) {
      breaker.openUntil = Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS;
    }
  });

  client.on("ready", () => {
    breaker.failures = 0;
    breaker.openUntil = 0;
  });

  return client;
}

export const redis = globalForRedis.gta6mapsRedis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.gta6mapsRedis = redis;
}

export function redisKey(...parts: Array<string | number>): string {
  return `${REDIS_PREFIX}${parts.join(":")}`;
}

export function isRedisCircuitOpen(): boolean {
  if (breaker.openUntil === 0) return false;
  if (Date.now() >= breaker.openUntil) {
    breaker.failures = 0;
    breaker.openUntil = 0;
    return false;
  }
  return true;
}

export async function pingRedis(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  if (isRedisCircuitOpen()) {
    return {
      ok: false,
      latencyMs: 0,
      error: "Circuit breaker open",
    };
  }

  const start = Date.now();
  try {
    if (redis.status === "wait") {
      await redis.connect();
    }
    const pong = await redis.ping();
    breaker.failures = 0;
    breaker.openUntil = 0;
    return {
      ok: pong === "PONG",
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    breaker.failures += 1;
    if (breaker.failures >= CIRCUIT_BREAKER_THRESHOLD) {
      breaker.openUntil = Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS;
    }
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : "Unknown Redis error",
    };
  }
}
