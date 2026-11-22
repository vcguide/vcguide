import type { MetadataRoute } from "next";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "http://198.89.99.42:3400"
  ).replace(/\/+$/, "");

  const categories = LocalConfigLoader.getCategoriesConfig().categories;
  const pins = LocalConfigLoader.getPinsSeedConfig().pins.slice(0, 250);

  return [
    {
      url: `${baseUrl}/`,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/codigos`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...categories.map((cat) => ({
      url: `${baseUrl}/categorias/${encodeURIComponent(cat.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...pins.map((pin) => ({
      url: `${baseUrl}/mapa/${encodeURIComponent(pin.regionSlug || "leonida")}/${encodeURIComponent(pin.categorySlug)}/${encodeURIComponent(pin.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
