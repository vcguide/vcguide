import type { Metadata } from "next";
import { MapWorkspace } from "@/components/map/MapWorkspace";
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
  const totalPinsCount = LocalConfigLoader.getPinsSeedConfig().pins.length;

  return (
    <MapWorkspace
      appConfig={appConfig}
      themeConfig={themeConfig}
      mapConfig={mapConfig}
      regions={regionsConfig.regions}
      categories={categoriesConfig.categories}
      videoProviders={videoProvidersConfig}
      initialTotalPinsCount={totalPinsCount}
      showEditorialGuide
    />
  );
}
