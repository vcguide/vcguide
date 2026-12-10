export const CACHE_NAMESPACE = "gta6maps";
export const PINS_CACHE_KEY_VERSION = "v8";
export const NEIGHBORHOODS_CACHE_KEY_VERSION = "v2";
export const PROGRESS_CACHE_KEY_VERSION = "v1";
export const CHEATS_CACHE_KEY_VERSION = "v2";
export const FASHION_CACHE_KEY_VERSION = "v1";
export const OUTFITS_CACHE_KEY_VERSION = "v2";
export const VEHICLES_CACHE_KEY_VERSION = "v2";
export const EASTER_EGGS_CACHE_KEY_VERSION = "v2";

export const CacheKeys = {
  namespace: CACHE_NAMESPACE,
  prefixes: {
    session: `${CACHE_NAMESPACE}:session:`,
    pins: `${CACHE_NAMESPACE}:pins:`,
    pin: `${CACHE_NAMESPACE}:pin:`,
    neighborhoods: `${CACHE_NAMESPACE}:neighborhoods:`,
    progress: `${CACHE_NAMESPACE}:progress:`,
    catalog: `${CACHE_NAMESPACE}:catalog:`,
    public: `${CACHE_NAMESPACE}:public:`,
    cheats: `${CACHE_NAMESPACE}:cheats:`,
    fashion: `${CACHE_NAMESPACE}:fashion:`,
    outfits: `${CACHE_NAMESPACE}:outfits:`,
    vehicles: `${CACHE_NAMESPACE}:vehicles:`,
    easterEggs: `${CACHE_NAMESPACE}:eastereggs:`,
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
  userProgress(userId: number, saveSlotId: number | string = "default"): string {
    return `${CACHE_NAMESPACE}:user:${userId}:save:${saveSlotId}:progress`;
  },
  userPersonalNotes(userId: number): string {
    return `${CACHE_NAMESPACE}:user:${userId}:notes`;
  },
  pinsPublished(): string {
    return `${CACHE_NAMESPACE}:pins:published:${PINS_CACHE_KEY_VERSION}`;
  },
  pinsRarity(): string {
    return `${CACHE_NAMESPACE}:pin:rarity:${NEIGHBORHOODS_CACHE_KEY_VERSION}`;
  },
  neighborhoodsGeoJson(): string {
    return `${CACHE_NAMESPACE}:neighborhoods:geojson:${NEIGHBORHOODS_CACHE_KEY_VERSION}`;
  },
  progressCatalog(): string {
    return `${CACHE_NAMESPACE}:progress:catalog:${PROGRESS_CACHE_KEY_VERSION}`;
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
  fashionStoreItems(pinSlug: string): string {
    return `${CACHE_NAMESPACE}:fashion:store:${FASHION_CACHE_KEY_VERSION}:${pinSlug}`;
  },
  outfitsFeed(filterHash: string): string {
    return `${CACHE_NAMESPACE}:outfits:list:${OUTFITS_CACHE_KEY_VERSION}:${filterHash}`;
  },
  outfitDetail(slug: string): string {
    return `${CACHE_NAMESPACE}:outfits:detail:${OUTFITS_CACHE_KEY_VERSION}:${slug}`;
  },
  vehiclesCatalog(filterHash: string): string {
    return `${CACHE_NAMESPACE}:vehicles:list:${VEHICLES_CACHE_KEY_VERSION}:${filterHash}`;
  },
  vehicleDetail(slug: string): string {
    return `${CACHE_NAMESPACE}:vehicles:detail:${VEHICLES_CACHE_KEY_VERSION}:${slug}`;
  },
  easterEggsCatalog(filterHash: string): string {
    return `${CACHE_NAMESPACE}:eastereggs:list:${EASTER_EGGS_CACHE_KEY_VERSION}:${filterHash}`;
  },
  easterEggByPin(pinSlug: string): string {
    return `${CACHE_NAMESPACE}:eastereggs:pin:${EASTER_EGGS_CACHE_KEY_VERSION}:${pinSlug}`;
  },
  geoIp(ip: string): string {
    return `${CACHE_NAMESPACE}:geoip:${ip}`;
  },
  idempotency(scope: string, actorKey: string, keyHash: string): string {
    return `${CACHE_NAMESPACE}:idempotency:${scope}:${actorKey}:${keyHash}`;
  },
  abuseLockout(scope: string, ip: string): string {
    return `${CACHE_NAMESPACE}:abuse:${scope}:${ip}`;
  },
  authCodeCooldown(purpose: string, targetKey: string): string {
    return `${CACHE_NAMESPACE}:auth:cooldown:${purpose}:${targetKey}`;
  },
} as const;
