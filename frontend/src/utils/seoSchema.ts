import type { Metadata } from "next";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export interface BreadcrumbEntry {
  name: string;
  path: string;
}

export interface CollectionItemEntry {
  name: string;
  path: string;
  image?: string | null;
}

/**
 * Resolves the normalized canonical site origin from env or external app config.
 */
export function resolveCanonicalBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    LocalConfigLoader.getAppConfig().operationalUrls?.canonicalUrl ??
    "https://vcguide.com.br"
  ).replace(/\/+$/, "");
}

function toAbsoluteUrl(baseUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${baseUrl}${cleanPath}`;
}

/**
 * Builds consistent Schema.org `@graph` JSON-LD (`BreadcrumbList`, `CollectionPage`,
 * `ItemList`) for catalog and programmatic SEO pages without deprecated rich-result types.
 */
export function buildCollectionJsonLd(input: {
  path: string;
  name: string;
  description: string;
  breadcrumbs: BreadcrumbEntry[];
  items: CollectionItemEntry[];
  totalItemsCount?: number;
}): Record<string, unknown> {
  const baseUrl = resolveCanonicalBaseUrl();
  const pageUrl = toAbsoluteUrl(baseUrl, input.path);
  const itemListId = `${pageUrl}#itemlist`;
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const cappedItems = input.items.slice(0, 30);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": breadcrumbId,
        itemListElement: input.breadcrumbs.map((crumb, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: crumb.name,
          item: toAbsoluteUrl(baseUrl, crumb.path),
        })),
      },
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: input.name,
        description: input.description,
        inLanguage: "pt-BR",
        isPartOf: { "@id": `${baseUrl}/#website` },
        breadcrumb: { "@id": breadcrumbId },
        mainEntity: { "@id": itemListId },
      },
      {
        "@type": "ItemList",
        "@id": itemListId,
        name: input.name,
        numberOfItems: input.totalItemsCount ?? input.items.length,
        itemListElement: cappedItems.map((entry, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: entry.name,
          url: toAbsoluteUrl(baseUrl, entry.path),
          ...(entry.image
            ? { image: toAbsoluteUrl(baseUrl, entry.image) }
            : {}),
        })),
      },
    ],
  };
}

/**
 * Generates clean Next.js Metadata with self-referencing canonical, OpenGraph,
 * Twitter Card, and robots settings for Google & smart search discovery.
 */
export function buildStandardMetadata(input: {
  title: string;
  description: string;
  canonicalPath: string;
  keywords?: string[];
  image?: string;
}): Metadata {
  const baseUrl = resolveCanonicalBaseUrl();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();
  const ogImage = input.image ?? assetsConfig.branding.ogFallbackImage;
  const fullTitle = `${input.title} | VC Guide`;
  const canonicalUrl = toAbsoluteUrl(baseUrl, input.canonicalPath);

  return {
    title: input.title,
    description: input.description,
    ...(input.keywords && input.keywords.length > 0
      ? { keywords: input.keywords }
      : {}),
    alternates: {
      canonical: input.canonicalPath,
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: canonicalUrl,
      title: fullTitle,
      description: input.description,
      images: [
        {
          url: toAbsoluteUrl(baseUrl, ogImage),
          alt: input.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: input.description,
      images: [toAbsoluteUrl(baseUrl, ogImage)],
    },
  };
}
