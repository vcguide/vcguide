import type { HealthProbeResult } from "./database.js";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtEpochMs: number;
}

export interface ICacheService {
  key(...parts: Array<string | number>): string;
  isCircuitOpen(): boolean;
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  setIfNotExists(key: string, value: unknown, ttlSeconds: number): Promise<boolean>;
  del(key: string): Promise<void>;
  deleteByPrefix(prefix: string): Promise<number>;
  checkRateLimit(
    scope: string,
    identifier: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult>;
  ping(): Promise<HealthProbeResult>;
  close(): Promise<void>;
}

export interface IRedisInspector {
  getAdminStats(): Promise<{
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
  }>;
  scanKeys(
    pattern?: string,
    limit?: number
  ): Promise<Array<{ key: string; ttlSeconds: number; type: string }>>;
}
