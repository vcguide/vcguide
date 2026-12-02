import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Progresso 100%, Missões Perdíveis & Checklist — GTA 6",
  description:
    "Checklist interativo de 100% de conclusão em GTA 6 (Leonida): 35 objetivos principais, missões perdíveis por capítulo e extras com links no mapa.",
  canonicalPath: "/progresso",
  keywords: [
    "progresso 100 gta 6",
    "missoes perdiveis gta 6",
    "checklist gta 6 leonida",
  ],
});

export default function ProgressoPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();
  const totalTrackablePins = LocalConfigLoader.getPinsSeedConfig().pins.filter(
    (p) => p.isTrackable !== false
  ).length;

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso",
    name: "Checklist 100% & Missões Perdíveis — GTA 6",
    description:
      "Acompanhe os 35 requisitos do 100%, missões perdíveis por capítulo e extras sincronizados com seu progresso no mapa.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
    ],
    items: catalog.tracks.map((t) => ({
      name: t.titlePt,
      path: `/progresso?q=${encodeURIComponent(t.titlePt)}`,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
            Carregando guia de progresso...
          </div>
        }
      >
        <ProgressHubClient
          activeSubTab="checklist"
          catalog={catalog}
          totalTrackablePins={totalTrackablePins}
        />
      </Suspense>
    </>
  );
}
