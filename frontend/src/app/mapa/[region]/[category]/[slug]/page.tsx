import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { MapWorkspace } from "@/components/map/MapWorkspace";
import { MapShellSkeleton } from "@/components/skeletons/MapShellSkeleton";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { MapApiService } from "@/services/api/MapApiService";
import type { PinDetailDto, PinFeatureDto } from "@/types/config";

interface MapPinPageProps {
  params: Promise<{ region: string; category: string; slug: string }>;
}

const resolveLivePin = cache(
  async (slug: string): Promise<PinDetailDto | null> => {
    try {
      const mapApi = new MapApiService();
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
    return {
      title,
      description,
      alternates: {
        canonical: `/mapa/${encodeURIComponent(canonicalRegion)}/${encodeURIComponent(canonicalCategory)}/${encodeURIComponent(livePin.slug)}`,
      },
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
  return {
    title: `${pin.titlePt} — Mapa Interativo do GTA 6`,
    description: pin.descriptionPt,
    alternates: {
      canonical: `/mapa/${encodeURIComponent(pin.regionSlug)}/${encodeURIComponent(pin.categorySlug)}/${encodeURIComponent(pin.slug)}`,
    },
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
  const initialPins = LocalConfigLoader.buildFallbackPinCollection();

  const existingFeature = initialPins.features.find(
    (f) => f.properties.slug === decodedSlug
  );
  const livePin = await resolveLivePin(decodedSlug);

  if (!existingFeature && !livePin) notFound();

  const canonicalRegion =
    livePin?.regionSlug ?? existingFeature?.properties.regionSlug ?? decodedRegion;
  const canonicalCategory =
    livePin?.categorySlug ??
    existingFeature?.properties.categorySlug ??
    decodedCategory;

  if (
    canonicalRegion !== decodedRegion ||
    canonicalCategory !== decodedCategory
  ) {
    permanentRedirect(
      `/mapa/${encodeURIComponent(canonicalRegion)}/${encodeURIComponent(canonicalCategory)}/${encodeURIComponent(decodedSlug)}`
    );
  }

  if (!existingFeature && livePin) {
    initialPins.features.push(pinDetailToFeature(livePin));
    initialPins.totalCount = initialPins.features.length;
  }

  return (
    <Suspense fallback={<MapShellSkeleton />}>
      <MapWorkspace
        appConfig={appConfig}
        themeConfig={themeConfig}
        mapConfig={mapConfig}
        regions={regionsConfig.regions}
        categories={categoriesConfig.categories}
        videoProviders={videoProvidersConfig}
        initialPins={initialPins}
        initialSelectedPinSlug={decodedSlug}
      />
    </Suspense>
  );
}
