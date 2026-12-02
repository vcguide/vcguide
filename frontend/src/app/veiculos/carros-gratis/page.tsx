import type { Metadata } from "next";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { loadVehiclesPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Carros Grátis no Mapa do GTA 6 — Spawns Secretos & Ruas de Leonida",
  description:
    "Todos os veículos e supercarros gratuitos espalhados pelo mapa de GTA 6 com fotos, requisitos de Key Cloner e oficinas para registro.",
  canonicalPath: "/veiculos/carros-gratis",
  keywords: [
    "carros gratis gta 6",
    "onde pegar carro gratis gta 6",
    "spawns supercarros leonida",
  ],
});

export default async function FreeCarsPage() {
  const data = await loadVehiclesPageData();
  const freeCars = data.vehicles.filter((v) => v.locations.length > 0);
  const jsonLd = buildCollectionJsonLd({
    path: "/veiculos/carros-gratis",
    name: "Carros Grátis no Mapa — GTA 6",
    description:
      "Lista completa de veículos gratuitos obtidos em spawns secretos e ruas de Leonida.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Veículos", path: "/veiculos" },
      { name: "Carros Grátis", path: "/veiculos/carros-gratis" },
    ],
    items: freeCars.slice(0, 30).map((v) => ({
      name: `${v.manufacturer} ${v.modelName}`,
      path: `/veiculos?aba=free&vehicle=${encodeURIComponent(v.slug)}`,
      image: v.imageUrl,
    })),
    totalItemsCount: freeCars.length,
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
        initialViewMode="free"
        basePath="/veiculos"
        seoHeading={{
          title: "Carros Grátis no Mapa — Leonida & Vice City",
          subtitle: `${freeCars.length} veículos com localização gratuita no mapa, requisitos de Key Cloner e dicas para salvar na garagem.`,
        }}
      />
    </>
  );
}
