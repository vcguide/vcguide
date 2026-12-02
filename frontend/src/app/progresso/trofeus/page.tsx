import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Troféus, Platina & Conquistas Perdíveis — GTA 6",
  description:
    "Guia de todos os 55 troféus e conquistas de GTA 6 com filtro anti-spoilers, alertas de troféus perdíveis e links no mapa.",
  canonicalPath: "/progresso/trofeus",
  keywords: [
    "trofeus gta 6",
    "platina gta 6",
    "conquistas perdiveis gta 6",
  ],
});

export default function ProgressoTrofeusPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/trofeus",
    name: "Troféus, Platina & Conquistas — GTA 6",
    description:
      "Lista completa de 55 troféus PlayStation 5 e conquistas Xbox Series do GTA 6 com guia de platina.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "Troféus", path: "/progresso/trofeus" },
    ],
    items: catalog.trophies.map((t) => ({
      name: t.titlePt,
      path: `/progresso/trofeus?q=${encodeURIComponent(t.titlePt)}`,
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
            Carregando troféus...
          </div>
        }
      >
        <ProgressHubClient activeSubTab="trophies" catalog={catalog} />
      </Suspense>
    </>
  );
}
