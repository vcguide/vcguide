import type { Metadata } from "next";
import { CheatsClient } from "@/components/cheats/CheatsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import type { ApiEnvelopeDto, CheatCodeDto } from "@/types/config";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Códigos de Trapaça (Cheats) PS5 e Xbox Series X|S — GTA 6",
  description:
    "Sequências oficiais de códigos de trapaça do GTA 6 em português para PlayStation 5 e Xbox Series X|S no Modo História.",
  canonicalPath: "/codigos",
  keywords: [
    "codigos gta 6",
    "cheats gta 6 ps5",
    "cheats gta 6 xbox",
    "macetes gta 6",
  ],
});

export default async function CheatsPage() {
  const internalApi = (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:3401"
  ).replace(/\/+$/, "");

  let initialCheats: CheatCodeDto[] = [];
  try {
    const res = await fetch(`${internalApi}/v1/public/cheats`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<CheatCodeDto[]>;
      if (Array.isArray(json.data) && json.data.length > 0) {
        initialCheats = json.data;
      }
    }
  } catch {
    /* Fallback to local JSON config when backend is unreachable during build/SSR */
  }

  if (initialCheats.length === 0) {
    const seed = LocalConfigLoader.getCheatsSeedConfig();
    initialCheats = seed.cheats.map((c, idx) => ({
      id: idx + 1,
      ...c,
    }));
  }

  const jsonLd = buildCollectionJsonLd({
    path: "/codigos",
    name: "Códigos de Trapaça (Cheats) PS5 e Xbox Series X|S — GTA 6",
    description:
      "Lista completa de códigos de trapaça do GTA 6 para PlayStation 5 e Xbox Series X|S.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Códigos", path: "/codigos" },
    ],
    items: initialCheats.map((cheat) => ({
      name: cheat.titlePt,
      path: `/codigos?categoria=${encodeURIComponent(cheat.category)}`,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CheatsClient initialCheats={initialCheats} />
    </>
  );
}
