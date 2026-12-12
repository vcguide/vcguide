import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { MapWorkspace } from "@/components/map/MapWorkspace";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { mapApi } from "@/services/api/clients";
import type { PinDetailDto, PinFeatureDto } from "@/types/config";
import { projectPointToPlanarIdentity } from "@/data/planarProjection";
import { isSubstantialPinGuide } from "@/utils/seoQuality";

interface MapPinPageProps {
  params: Promise<{ region: string; category: string; slug: string }>;
}

const resolveLivePin = cache(
  async (slug: string): Promise<PinDetailDto | null> => {
    try {
      return await mapApi.getPinDetail(slug);
    } catch {
      return null;
    }
  }
);

function pinDetailToFeature(pin: PinDetailDto): PinFeatureDto {
  return {
    type: "Feature",
    id: pin.id,
    geometry: {
      type: "Point",
      coordinates: pin.coordinates,
    },
    properties: {
      id: pin.id,
      slug: pin.slug,
      titlePt: pin.titlePt,
      titleEn: pin.titleEn,
      descriptionPt: pin.descriptionPt,
      categorySlug: pin.categorySlug,
      categoryNamePt: pin.categoryNamePt,
      iconKey: pin.iconKey,
      colorHex: pin.colorHex,
      regionSlug: pin.regionSlug,
      regionNamePt: pin.regionNamePt,
      x: pin.x,
      y: pin.y,
      elevationHint: pin.elevationHint,
      verified: pin.verified,
      hasVideo: pin.hasVideo,
      videoCount: pin.videoCount,
    },
  };
}

export async function generateMetadata({
  params,
}: MapPinPageProps): Promise<Metadata> {
  const { region, category, slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const livePin = await resolveLivePin(decodedSlug);
  if (livePin) {
    const title = `${livePin.titlePt} — Mapa Interativo do GTA 6`;
    const description =
      livePin.descriptionPt ??
      `Localização de ${livePin.titlePt} em ${livePin.regionNamePt ?? "Leonida"} no mapa interativo do GTA 6.`;
    const canonicalRegion = livePin.regionSlug ?? decodeURIComponent(region);
    const canonicalCategory = livePin.categorySlug || decodeURIComponent(category);
    const substantial = isSubstantialPinGuide(livePin);
    return {
      title,
      description,
      alternates: {
        canonical: `/mapa/${encodeURIComponent(canonicalRegion)}/${encodeURIComponent(canonicalCategory)}/${encodeURIComponent(livePin.slug)}`,
      },
      ...(substantial ? {} : { robots: { index: false, follow: true } }),
      openGraph: {
        title,
        description,
        type: "article",
      },
    };
  }

  const seed = LocalConfigLoader.getPinsSeedConfig();
  const pin = seed.pins.find((p) => p.slug === decodedSlug);
  if (!pin) {
    return { title: "Local não encontrado" };
  }
  const substantial = isSubstantialPinGuide(pin);
  return {
    title: `${pin.titlePt} — Mapa Interativo do GTA 6`,
    description: pin.descriptionPt,
    alternates: {
      canonical: `/mapa/${encodeURIComponent(pin.regionSlug)}/${encodeURIComponent(pin.categorySlug)}/${encodeURIComponent(pin.slug)}`,
    },
    ...(substantial ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function MapPinCanonicalPage({ params }: MapPinPageProps) {
  const { region, category, slug } = await params;
  const decodedRegion = decodeURIComponent(region);
  const decodedCategory = decodeURIComponent(category);
  const decodedSlug = decodeURIComponent(slug);
  const appConfig = LocalConfigLoader.getAppConfig();
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const mapConfig = LocalConfigLoader.getMapConfig();
  const regionsConfig = LocalConfigLoader.getRegionsConfig();
  const categoriesConfig = LocalConfigLoader.getCategoriesConfig();
  const videoProvidersConfig = LocalConfigLoader.getVideoProvidersConfig();
  const seedConfig = LocalConfigLoader.getPinsSeedConfig();

  const seedIdx = seedConfig.pins.findIndex((p) => p.slug === decodedSlug);
  const seedPin = seedIdx >= 0 ? seedConfig.pins[seedIdx] : undefined;
  const livePin = await resolveLivePin(decodedSlug);

  if (!seedPin && !livePin) notFound();

  const canonicalRegion =
    livePin?.regionSlug ?? seedPin?.regionSlug ?? decodedRegion;
  const canonicalCategory =
    livePin?.categorySlug ?? seedPin?.categorySlug ?? decodedCategory;

  if (
    canonicalRegion !== decodedRegion ||
    canonicalCategory !== decodedCategory
  ) {
    permanentRedirect(
      `/mapa/${encodeURIComponent(canonicalRegion)}/${encodeURIComponent(canonicalCategory)}/${encodeURIComponent(decodedSlug)}`
    );
  }

  let initialSelectedPinFeature: PinFeatureDto | null = null;
  if (livePin) {
    initialSelectedPinFeature = pinDetailToFeature(livePin);
  } else if (seedPin) {
    const categoryMeta = categoriesConfig.categories.find(
      (c) => c.slug === seedPin.categorySlug
    );
    const regionMeta = regionsConfig.regions.find(
      (r) => r.slug === seedPin.regionSlug
    );
    const coordinates = projectPointToPlanarIdentity(
      seedPin.x,
      seedPin.y,
      mapConfig.bounds,
      mapConfig.planarExtent
    );
    const videoCount = seedPin.videos?.length ?? 0;
    initialSelectedPinFeature = {
      type: "Feature",
      id: seedIdx + 1,
      geometry: { type: "Point", coordinates },
      properties: {
        id: seedIdx + 1,
        slug: seedPin.slug,
        titlePt: seedPin.titlePt,
        titleEn: seedPin.titleEn ?? null,
        descriptionPt: seedPin.descriptionPt,
        categorySlug: seedPin.categorySlug,
        categoryNamePt: categoryMeta?.namePt ?? seedPin.categorySlug,
        iconKey: categoryMeta?.iconKey ?? "map-pin",
        colorHex: categoryMeta?.colorHex ?? "#38bdf8",
        regionSlug: seedPin.regionSlug,
        regionNamePt: regionMeta?.namePt ?? null,
        x: seedPin.x,
        y: seedPin.y,
        elevationHint: seedPin.elevationHint ?? null,
        verified: seedPin.verified ?? true,
        hasVideo: videoCount > 0,
        videoCount,
      },
    };
  }

  return (
    <MapWorkspace
      appConfig={appConfig}
      themeConfig={themeConfig}
      mapConfig={mapConfig}
      regions={regionsConfig.regions}
      categories={categoriesConfig.categories}
      videoProviders={videoProvidersConfig}
      initialSelectedPinFeature={initialSelectedPinFeature}
      initialTotalPinsCount={seedConfig.pins.length}
      initialSelectedPinSlug={decodedSlug}
    />
  );
}
