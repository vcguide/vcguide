import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapWorkspace } from "@/components/map/MapWorkspace";
import { MapShellSkeleton } from "@/components/skeletons/MapShellSkeleton";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

interface MapPinPageProps {
  params: Promise<{ region: string; category: string; slug: string }>;
}

export async function generateMetadata({
  params,
}: MapPinPageProps): Promise<Metadata> {
  const { slug } = await params;
  const seed = LocalConfigLoader.getPinsSeedConfig();
  const pin = seed.pins.find((p) => p.slug === slug);
  if (!pin) {
    return { title: "Local não encontrado" };
  }
  return {
    title: `${pin.titlePt} — Mapa Interativo do GTA 6`,
    description: pin.descriptionPt,
  };
}

export default async function MapPinCanonicalPage({ params }: MapPinPageProps) {
  const { slug } = await params;
  const appConfig = LocalConfigLoader.getAppConfig();
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const mapConfig = LocalConfigLoader.getMapConfig();
  const regionsConfig = LocalConfigLoader.getRegionsConfig();
  const categoriesConfig = LocalConfigLoader.getCategoriesConfig();
  const videoProvidersConfig = LocalConfigLoader.getVideoProvidersConfig();
  const initialPins = LocalConfigLoader.buildFallbackPinCollection();

  const exists = initialPins.features.some((f) => f.properties.slug === slug);
  if (!exists) notFound();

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
        initialSelectedPinSlug={slug}
      />
    </Suspense>
  );
}
