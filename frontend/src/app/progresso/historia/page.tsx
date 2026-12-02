import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "História & Capítulos 1 a 5 (Missões e Pontos Sem Retorno) — GTA 6",
  description:
    "Guia completo dos capítulos de GTA 6 (Prólogo e Capítulos 1 a 5): missões perdíveis, pontos sem retorno, protagonistas Jason e Lucia e checklist por capítulo.",
  canonicalPath: "/progresso/historia",
  keywords: [
    "historia gta 6 capitulos",
    "capitulo 1 a 5 gta 6",
    "missoes perdiveis gta 6",
    "tourist trap sunset gta 6",
  ],
});

export default function ProgressoHistoriaPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();
  const totalTrackablePins = LocalConfigLoader.getPinsSeedConfig().pins.filter(
    (p) => p.isTrackable !== false
  ).length;

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/historia",
    name: "História & Capítulos 1–5 — GTA 6",
    description:
      "Acompanhe o Prólogo e todos os 5 capítulos da campanha de GTA 6 em Leonida com alertas de missões perdíveis e links no mapa.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "História", path: "/progresso/historia" },
    ],
    items: (catalog.storyChapters ?? []).map((chapter) => ({
      name: chapter.titlePt,
      path: `/progresso/historia#${chapter.anchorId}`,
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
            Carregando guia de história...
          </div>
        }
      >
        <ProgressHubClient
          activeSubTab="story"
          catalog={catalog}
          totalTrackablePins={totalTrackablePins}
        />
      </Suspense>
    </>
  );
}
