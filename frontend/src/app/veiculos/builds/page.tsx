import type { Metadata } from "next";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { loadVehiclesPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Builds & Tuning de Veículos no GTA 6 — Pista, Drift, Fuga & Off-Road",
  description:
    "Melhores configurações de tuning e peças em oficinas de Leonida para pista, drift, fuga policial e trilhas em Grassrivers.",
  canonicalPath: "/veiculos/builds",
  keywords: [
    "builds gta 6",
    "tuning carros gta 6",
    "melhor setup drift fuga leonida",
  ],
});

export default async function VehicleBuildsPage() {
  const data = await loadVehiclesPageData();
  const builds = data.meta.builds ?? [];
  const jsonLd = buildCollectionJsonLd({
    path: "/veiculos/builds",
    name: "Builds & Tuning de Veículos — GTA 6",
    description:
      "Setups recomendados de peças e oficinas para os principais carros de Leonida.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Veículos", path: "/veiculos" },
      { name: "Builds & Tuning", path: "/veiculos/builds" },
    ],
    items: builds.map((b) => ({
      name: b.titlePt,
      path: `/veiculos?aba=builds&vehicle=${encodeURIComponent(b.vehicleSlug)}`,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <VehiclesClient
        initialMeta={data.meta}
        initialVehicles={data.vehicles}
        initialMapLocations={data.mapLocations}
        initialViewMode="builds"
        basePath="/veiculos"
        seoHeading={{
          title: "Builds & Tuning de Leonida — GTA 6",
          subtitle:
            "Setups completos de motor, suspensão, blindagem e pneus com custo exato e oficinas recomendadas no mapa.",
        }}
      />
    </>
  );
}
