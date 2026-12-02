import type { Metadata } from "next";
import { Suspense } from "react";
import { MapWorkspace } from "@/components/map/MapWorkspace";
import { MapShellSkeleton } from "@/components/skeletons/MapShellSkeleton";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const appConfig = LocalConfigLoader.getAppConfig();
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const mapConfig = LocalConfigLoader.getMapConfig();
  const regionsConfig = LocalConfigLoader.getRegionsConfig();
  const categoriesConfig = LocalConfigLoader.getCategoriesConfig();
  const videoProvidersConfig = LocalConfigLoader.getVideoProvidersConfig();
  const initialPins = LocalConfigLoader.buildFallbackPinCollection();
  const initialNeighborhoods =
    LocalConfigLoader.buildFallbackNeighborhoodsGeoJson();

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
        initialNeighborhoods={initialNeighborhoods}
      />
    </Suspense>
  );
}
