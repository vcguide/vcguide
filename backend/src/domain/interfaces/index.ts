import type {
  AppConfig,
  AssetsConfig,
  CategoriesConfig,
  EnumsConfig,
  MapConfig,
  PublicConfigSnapshot,
  RegionsConfig,
  ThemeConfig,
  VideoProvidersConfig,
} from "../../config/ConfigSchemas.js";

export interface HealthProbeResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtEpochMs: number;
}

export interface IConfigProvider {
  getSnapshot(): PublicConfigSnapshot;
  getAppConfig(): AppConfig;
  getMapConfig(): MapConfig;
  getAssetsConfig(): AssetsConfig;
  getThemeConfig(): ThemeConfig;
  getRegionsConfig(): RegionsConfig;
  getCategoriesConfig(): CategoriesConfig;
  getVideoProvidersConfig(): VideoProvidersConfig;
  getEnumsConfig(): EnumsConfig;
  reload(): void;
}

export interface IDatabaseClient {
  ping(): Promise<HealthProbeResult>;
  close(): Promise<void>;
}

export interface ICacheService {
  key(...parts: Array<string | number>): string;
  isCircuitOpen(): boolean;
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown, ttlSeconds: number): Promise<void>;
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

export interface IHealthRepository {
  checkDependencies(): Promise<{
    postgres: HealthProbeResult;
    redis: HealthProbeResult;
  }>;
}

export interface ErrorAuditContext {
  userId?: string | null;
  requestUrl?: string;
  method?: string;
  statusCode?: number;
  code?: string;
  extra?: Record<string, unknown>;
}

export interface IErrorAuditor {
  logError(error: unknown, context?: ErrorAuditContext): Promise<string>;
}

export interface AuthenticatedUser {
  id: string;
  role: string;
  name?: string;
}

export interface ITokenVerifier {
  verifyRequest(authorizationHeader?: string): Promise<AuthenticatedUser | null>;
}
