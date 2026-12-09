import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import type {
  EasterEggGuideDetailDto,
  EasterEggsMetaDto,
  FashionCharacterCode,
  FashionMetaDto,
  FashionStoreLocationDto,
  OutfitDetailDto,
  StoreItemDto,
  VehicleDto,
  VehicleMapLocationDto,
  VehiclesMetaDto,
} from "@/types/catalog";
import type { ApiEnvelopeDto } from "@/types/config";

const STORE_CATEGORY_SET = new Set([
  "clothing",
  "footwear",
  "salons",
  "tattoos",
]);

const VEHICLE_PIN_CATEGORIES = new Set([
  "unique-vehicles",
  "supercars",
  "mod-shops",
  "pay-n-spray",
  "garages",
  "vehicle-rentals",
  "car-washes",
]);

const STYLE_LABELS_PT: Record<string, { labelPt: string; descriptionPt: string }> = {
  beachwear: {
    labelPt: "Praia & Beachwear",
    descriptionPt:
      "Visuais leves de verão para Vice Beach, calçadões e passeios pelas ilhas de Leonida.",
  },
  luxury: {
    labelPt: "Luxo & Alta Costura",
    descriptionPt:
      "Alfaiataria italiana, grifes de Starfish Island e looks sofisticados para mansões e clubes VIP.",
  },
  streetwear: {
    labelPt: "Streetwear & Urbano",
    descriptionPt:
      "Jaquetas oversized, moletons, tênis colecionáveis e estilo das ruas de Vice City.",
  },
  outback: {
    labelPt: "Outback & Pântano",
    descriptionPt:
      "Botas resistentes, chapéus e jaquetas utilitárias ideais para Grassrivers e Port Gellhorn.",
  },
  tactical: {
    labelPt: "Tático & Operações",
    descriptionPt:
      "Coletes reforçados, botas de combate e conjuntos escuros para missões de alta intensidade.",
  },
  casual: {
    labelPt: "Casual do Dia a Dia",
    descriptionPt:
      "Combinações descontraídas e versáteis disponíveis nas principais redes de roupas de Leonida.",
  },
  nightlife: {
    labelPt: "Vida Noturna & Clubes",
    descriptionPt:
      "Looks vibrantes para boates neon, bares de Ocean Drive e festas em Ocean Beach.",
  },
  sportswear: {
    labelPt: "Esportivo & Sportswear",
    descriptionPt:
      "Regatas atléticas, shorts leves e conjuntos esportivos para corridas e treinos na praia.",
  },
  heist: {
    labelPt: "Assaltos & Heist",
    descriptionPt:
      "Visuais discretos e temáticos inspirados em grandes golpes e fugas rápidas em Leonida.",
  },
  biker: {
    labelPt: "Motoclube & Biker",
    descriptionPt:
      "Jaquetas de couro, coturnos e acessórios estradeiros para pilotar choppers em Leonida.",
  },
  thrift: {
    labelPt: "Brechó & Vintage",
    descriptionPt:
      "Peças retrô, camisas estampadas clássicas dos anos 80/90 e combinações econômicas.",
  },
  smart_casual: {
    labelPt: "Esporte Fino",
    descriptionPt:
      "Blazers leves, camisas sociais despojadas e calças alinhadas para encontros e negócios.",
  },
};

function resolveInternalApiBase(): string {
  return (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:3401"
  ).replace(/\/+$/, "");
}

export function getDistinctOutfitStyleTags(): string[] {
  const fallback = LocalConfigLoader.buildFallbackFashionCatalog();
  return Array.from(
    new Set(fallback.outfits.map((o) => o.styleTag.trim().toLowerCase()))
  ).filter(Boolean);
}

export function getStyleTagDisplayMeta(styleTag: string): {
  tag: string;
  labelPt: string;
  descriptionPt: string;
} {
  const normalized = styleTag.trim().toLowerCase();
  const known = STYLE_LABELS_PT[normalized];
  if (known) {
    return { tag: normalized, ...known };
  }
  const formatted = normalized.replace(/[_-]+/g, " ").toUpperCase();
  return {
    tag: normalized,
    labelPt: formatted,
    descriptionPt: `Outfits completos no estilo ${formatted} para Lucia e Jason em GTA 6 com peças, preços e rotas nas lojas de Leonida.`,
  };
}

export async function loadOutfitsPageData(filters?: {
  characters?: FashionCharacterCode[];
  styles?: string[];
  limit?: number;
}): Promise<{
  meta: FashionMetaDto;
  items: StoreItemDto[];
  outfits: OutfitDetailDto[];
  totalCount: number;
  styleTags: string[];
  storeLocations: FashionStoreLocationDto[];
}> {
  const fallback = LocalConfigLoader.buildFallbackFashionCatalog();
  const regions = LocalConfigLoader.getRegionsConfig().regions;
  const regionNameBySlug = new Map(regions.map((r) => [r.slug, r.namePt]));
  const storeLocations: FashionStoreLocationDto[] =
    LocalConfigLoader.getPinsSeedConfig()
      .pins.filter((p) => STORE_CATEGORY_SET.has(p.categorySlug))
      .map((p) => ({
        slug: p.slug,
        titlePt: p.titlePt,
        titleEn: p.titleEn ?? null,
        categorySlug: p.categorySlug as FashionStoreLocationDto["categorySlug"],
        regionSlug: p.regionSlug ?? null,
        regionNamePt: p.regionSlug
          ? (regionNameBySlug.get(p.regionSlug) ?? null)
          : null,
        x: p.x,
        y: p.y,
        descriptionPt: p.descriptionPt ?? null,
        gamePhotoUrl: p.gamePhotoUrl ?? p.screenshotUrl ?? null,
      }));

  const limit = filters?.limit ?? 24;
  const chars = filters?.characters ?? [];
  const styles = filters?.styles ?? [];

  const filteredFallback = fallback.outfits.filter((o) => {
    if (chars.length > 0 && !chars.includes(o.characterCode)) return false;
    if (styles.length > 0 && !styles.includes(o.styleTag.toLowerCase())) {
      return false;
    }
    return true;
  });

  let liveOutfits: OutfitDetailDto[] | null = null;
  let liveTotalCount: number | null = null;

  try {
    const params = new URLSearchParams({
      limit: String(limit),
      page: "1",
    });
    if (chars.length > 0) params.set("character", chars.join(","));
    if (styles.length > 0) params.set("style", styles.join(","));

    const res = await fetch(
      `${resolveInternalApiBase()}/v1/public/outfits?${params.toString()}`,
      { next: { revalidate: 300 } }
    );
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<{
        outfits: OutfitDetailDto[];
        totalCount?: number;
        pagination?: { totalItems?: number };
      }>;
      if (Array.isArray(json.data?.outfits) && json.data.outfits.length > 0) {
        const fallbackBySlug = new Map(fallback.outfits.map((o) => [o.slug, o]));
        liveOutfits = json.data.outfits.map((o) => ({
          ...o,
          items: o.items ?? fallbackBySlug.get(o.slug)?.items ?? [],
          shoppingStops:
            o.shoppingStops ??
            fallbackBySlug.get(o.slug)?.shoppingStops ??
            [],
        }));
        liveTotalCount =
          json.data.pagination?.totalItems ??
          json.data.totalCount ??
          filteredFallback.length;
      }
    }
  } catch {
    /* Fallback cleanly to LocalConfigLoader JSON catalog during build/SSR */
  }

  const styleTags = Array.from(
    new Set(fallback.outfits.map((o) => o.styleTag))
  );

  return {
    meta: fallback.meta,
    items: fallback.items,
    outfits: liveOutfits ?? filteredFallback.slice(0, limit),
    totalCount: liveTotalCount ?? filteredFallback.length,
    styleTags,
    storeLocations,
  };
}

export async function loadVehiclesPageData(): Promise<{
  meta: VehiclesMetaDto;
  vehicles: VehicleDto[];
  mapLocations: VehicleMapLocationDto[];
}> {
  const fallback = LocalConfigLoader.buildFallbackVehiclesCatalog();
  const regions = LocalConfigLoader.getRegionsConfig().regions;
  const regionNameBySlug = new Map(regions.map((r) => [r.slug, r.namePt]));
  const mapLocations: VehicleMapLocationDto[] =
    LocalConfigLoader.getPinsSeedConfig()
      .pins.filter((p) => VEHICLE_PIN_CATEGORIES.has(p.categorySlug))
      .map((p) => ({
        slug: p.slug,
        titlePt: p.titlePt,
        titleEn: p.titleEn ?? null,
        categorySlug: p.categorySlug as VehicleMapLocationDto["categorySlug"],
        regionSlug: p.regionSlug ?? null,
        regionNamePt: p.regionSlug
          ? (regionNameBySlug.get(p.regionSlug) ?? null)
          : null,
        x: p.x,
        y: p.y,
        descriptionPt: p.descriptionPt ?? null,
        gamePhotoUrl: p.gamePhotoUrl ?? p.screenshotUrl ?? null,
      }));

  let liveVehicles: VehicleDto[] | null = null;
  try {
    const res = await fetch(
      `${resolveInternalApiBase()}/v1/public/vehicles?limit=200`,
      { next: { revalidate: 300 } }
    );
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<{
        vehicles: VehicleDto[];
      }>;
      if (Array.isArray(json.data?.vehicles) && json.data.vehicles.length > 0) {
        liveVehicles = json.data.vehicles;
      }
    }
  } catch {
    /* Fallback to local JSON vehicles config */
  }

  return {
    meta: fallback.meta,
    vehicles: liveVehicles ?? fallback.vehicles,
    mapLocations,
  };
}

export async function loadEasterEggsPageData(): Promise<{
  meta: EasterEggsMetaDto;
  guides: EasterEggGuideDetailDto[];
}> {
  const fallback = LocalConfigLoader.buildFallbackEasterEggsCatalog();
  let liveGuides: EasterEggGuideDetailDto[] | null = null;

  try {
    const res = await fetch(
      `${resolveInternalApiBase()}/v1/public/easter-eggs?limit=100`,
      { next: { revalidate: 300 } }
    );
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<{
        guides: EasterEggGuideDetailDto[];
      }>;
      if (Array.isArray(json.data?.guides) && json.data.guides.length > 0) {
        const bySlug = new Map(fallback.guides.map((g) => [g.slug, g]));
        liveGuides = json.data.guides.map((g) => ({
          ...g,
          steps: g.steps ?? bySlug.get(g.slug)?.steps ?? [],
        }));
      }
    }
  } catch {
    /* Fallback to local JSON easter eggs catalog */
  }

  return {
    meta: fallback.meta,
    guides: liveGuides ?? fallback.guides,
  };
}
