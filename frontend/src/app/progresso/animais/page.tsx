import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Fauna, Avistamentos, Caça & Pesca (255 Espécies) — GTA 6",
  description:
    "Compêndio completo com 255 animais de Leonida e 35 espécies de pesca em GTA 6: habitats, horários ativos e progresso 100%.",
  canonicalPath: "/progresso/animais",
  keywords: [
    "animais gta 6",
    "fauna pesca leonida",
    "compendio caca gta 6",
  ],
});

export default function ProgressoAnimaisPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/animais",
    name: "Fauna, Caça & Pesca de Leonida — GTA 6",
    description:
      "Compêndio de 255 espécies de fauna selvagem e pesca em GTA 6.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "Fauna & Pesca", path: "/progresso/animais" },
    ],
    items: catalog.wildlife.map((w) => ({
      name: w.namePt,
      path: `/progresso/animais?q=${encodeURIComponent(w.namePt)}`,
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
            Carregando compêndio da fauna...
          </div>
        }
      >
        <ProgressHubClient activeSubTab="wildlife" catalog={catalog} />
      </Suspense>
    </>
  );
}
