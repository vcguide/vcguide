import type { MetadataRoute } from "next";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export default function manifest(): MetadataRoute.Manifest {
  const appConfig = LocalConfigLoader.getAppConfig();
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();

  return {
    id: "/",
    scope: "/",
    name: `${appConfig.brand.name} — ${appConfig.brand.tagline}`,
    short_name: appConfig.brand.shortName,
    description: appConfig.seo.description,
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: themeConfig.tokens.backgroundDark,
    theme_color: themeConfig.tokens.backgroundDark,
    lang: appConfig.locale,
    categories: ["games", "navigation", "entertainment"],
    icons: [
      {
        src: assetsConfig.branding.favicon,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/assets/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/assets/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/assets/brand/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/assets/brand/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
