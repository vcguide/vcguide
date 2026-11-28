export const CACHE_NAMESPACE = "gta6maps";
export const PINS_CACHE_KEY_VERSION = "v5";
export const CHEATS_CACHE_KEY_VERSION = "v2";

export const CacheKeys = {
  namespace: CACHE_NAMESPACE,
  prefixes: {
    session: `${CACHE_NAMESPACE}:session:`,
    pins: `${CACHE_NAMESPACE}:pins:`,
    pin: `${CACHE_NAMESPACE}:pin:`,
    catalog: `${CACHE_NAMESPACE}:catalog:`,
    public: `${CACHE_NAMESPACE}:public:`,
    cheats: `${CACHE_NAMESPACE}:cheats:`,
    geoip: `${CACHE_NAMESPACE}:geoip:`,
    idempotency: `${CACHE_NAMESPACE}:idempotency:`,
    rateLimit: `${CACHE_NAMESPACE}:ratelimit:`,
  },
  session(sessionUuid: string): string {
    return `${CACHE_NAMESPACE}:session:${sessionUuid}`;
  },
  userChecklist(userId: number): string {
    return `${CACHE_NAMESPACE}:user:${userId}:checklist`;
  },
  pinsPublished(): string {
    return `${CACHE_NAMESPACE}:pins:published:${PINS_CACHE_KEY_VERSION}`;
  },
  pinDetail(slug: string): string {
    return `${CACHE_NAMESPACE}:pin:${slug}`;
  },
  catalogSummary(): string {
    return `${CACHE_NAMESPACE}:catalog:summary:${PINS_CACHE_KEY_VERSION}`;
  },
  cheatsAll(): string {
    return `${CACHE_NAMESPACE}:cheats:all:${CHEATS_CACHE_KEY_VERSION}`;
  },
  geoIp(ip: string): string {
    return `${CACHE_NAMESPACE}:geoip:${ip}`;
  },
  idempotency(scope: string, actorKey: string, keyHash: string): string {
    return `${CACHE_NAMESPACE}:idempotency:${scope}:${actorKey}:${keyHash}`;
  },
} as const;
