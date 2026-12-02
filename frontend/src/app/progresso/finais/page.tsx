import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Finais de GTA 6 & Como Desbloquear o Melhor Final — Guia Sem Spoiler",
  description:
    "Todos os finais de GTA 6 (A Ponte e A Cobertura), os 4 fatores determinantes ($2M, Relacionamento 4/4, Perfil e Protective Custody) e sistema Rewind pós-jogo.",
  canonicalPath: "/progresso/finais",
  keywords: [
    "finais gta 6",
    "melhor final gta 6",
    "happy ever after gta 6",
    "protective custody gta 6",
  ],
});

export default function ProgressoFinaisPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();
  const totalTrackablePins = LocalConfigLoader.getPinsSeedConfig().pins.filter(
    (p) => p.isTrackable !== false
  ).length;

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/finais",
    name: "Finais de GTA 6 & Requisitos — VC Guide",
    description:
      "Entenda os 4 fatores decisivos antes de Sunset e todas as ramificações de Protective Custody em GTA 6 com proteção anti-spoiler.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "Finais", path: "/progresso/finais" },
    ],
    items: (catalog.storyEndings?.endings ?? []).map((ending) => ({
      name: ending.titlePt,
      path: `/progresso/finais?rota=${encodeURIComponent(ending.pathKey)}`,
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
            Carregando guia de finais...
          </div>
        }
      >
        <ProgressHubClient
          activeSubTab="endings"
          catalog={catalog}
          totalTrackablePins={totalTrackablePins}
        />
      </Suspense>
    </>
  );
}
