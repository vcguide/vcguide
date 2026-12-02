import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { loadVehiclesPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

interface VehicleClassPageProps {
  params: Promise<{ vehicleClass: string }>;
}

export function generateStaticParams(): Array<{ vehicleClass: string }> {
  const meta = LocalConfigLoader.buildFallbackVehiclesCatalog().meta;
  return meta.classes.map((cls) => ({ vehicleClass: cls.code }));
}

export async function generateMetadata({
  params,
}: VehicleClassPageProps): Promise<Metadata> {
  const { vehicleClass } = await params;
  const normalized = decodeURIComponent(vehicleClass).toLowerCase();
  const meta = LocalConfigLoader.buildFallbackVehiclesCatalog().meta;
  const cls = meta.classes.find((c) => c.code === normalized);
  if (!cls) {
    return { title: "Classe de veículos não encontrada" };
  }

  return buildStandardMetadata({
    title: `Veículos ${cls.labelPt} no GTA 6 — Spawns, WAiNK & Oficinas`,
    description: `Catálogo completo da classe ${cls.labelPt} em Leonida: localização de spawns secretos, compatibilidade WAiNK e Key Cloner no GTA 6.`,
    canonicalPath: `/veiculos/classe/${encodeURIComponent(cls.code)}`,
    keywords: [
      `veiculos ${cls.labelPt.toLowerCase()} gta 6`,
      `carros ${cls.code} leonida`,
      "spawns gta 6",
      "garagem vc guide",
    ],
  });
}

export default async function VehicleClassPage({
  params,
}: VehicleClassPageProps) {
  const { vehicleClass } = await params;
  const normalized = decodeURIComponent(vehicleClass).toLowerCase();
  const data = await loadVehiclesPageData();
  const cls = data.meta.classes.find((c) => c.code === normalized);
  if (!cls) notFound();

  const matchingVehicles = data.vehicles.filter(
    (v) => v.vehicleClass === cls.code
  );
  const pagePath = `/veiculos/classe/${encodeURIComponent(cls.code)}`;
  const jsonLd = buildCollectionJsonLd({
    path: pagePath,
    name: `Veículos ${cls.labelPt} — GTA 6`,
    description: `Todos os veículos da classe ${cls.labelPt} em Leonida e Vice City com spawns e especificações.`,
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Veículos", path: "/veiculos" },
      { name: cls.labelPt, path: pagePath },
    ],
    items: matchingVehicles.map((v) => ({
      name: `${v.manufacturer} ${v.modelName}`,
      path: `/veiculos?vehicle=${encodeURIComponent(v.slug)}`,
      image: v.imageUrl,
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
        initialClasses={[cls.code]}
        basePath="/veiculos"
        seoHeading={{
          title: `Veículos ${cls.labelPt} em Leonida`,
          subtitle: `Spawns verificados, velocidade máxima, WAiNK, Key Cloner e oficinas recomendadas para a classe ${cls.labelPt}.`,
        }}
      />
    </>
  );
}
