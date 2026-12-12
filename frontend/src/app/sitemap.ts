import type { MetadataRoute } from "next";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { getDistinctOutfitStyleTags } from "@/services/seo/CatalogPageData";
import { isSubstantialPinGuide } from "@/utils/seoQuality";
import { resolveCanonicalBaseUrl } from "@/utils/seoSchema";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = resolveCanonicalBaseUrl();

  const now = new Date();
  const categories = LocalConfigLoader.getCategoriesConfig().categories;
  const pins = LocalConfigLoader.getPinsSeedConfig().pins;
  const fashionCharacters = LocalConfigLoader.buildFallbackFashionCatalog().meta.characters;
  const fashionStyles = getDistinctOutfitStyleTags();
  const vehicleClasses = LocalConfigLoader.buildFallbackVehiclesCatalog().meta.classes;
  const easterEggCategories = LocalConfigLoader.buildFallbackEasterEggsCatalog().meta.categories;

  return [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/codigos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/outfits`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/veiculos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/veiculos/builds`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/veiculos/comparar`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/veiculos/melhor-carro-para`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/veiculos/carros-gratis`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/easter-eggs`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/progresso`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/colecionaveis`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/colecoes-veiculos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/animais`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/trofeus`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/desafios`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/historia`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/progresso/finais`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...fashionCharacters.map((ch) => ({
      url: `${baseUrl}/outfits/personagem/${encodeURIComponent(ch.code)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...fashionStyles.map((style) => ({
      url: `${baseUrl}/outfits/estilo/${encodeURIComponent(style)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...vehicleClasses.map((cls) => ({
      url: `${baseUrl}/veiculos/classe/${encodeURIComponent(cls.code)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...easterEggCategories.map((cat) => ({
      url: `${baseUrl}/easter-eggs/categoria/${encodeURIComponent(cat.code)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    {
      url: `${baseUrl}/sobre`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacidade`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/termos`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/diretrizes`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/cookies`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/creditos`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/dmca`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    ...categories.map((cat) => ({
      url: `${baseUrl}/categorias/${encodeURIComponent(cat.slug)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...pins
      .filter((pin) => isSubstantialPinGuide(pin))
      .map((pin) => ({
        url: `${baseUrl}/locais/${encodeURIComponent(pin.slug)}`,
        lastModified: now,
        changeFrequency: "monthly" as const,
        priority: 0.75,
      })),
  ];
}
