import type { Metadata } from "next";
import { EasterEggsClient } from "@/components/easter-eggs/EasterEggsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import type { EasterEggGuideDetailDto } from "@/types/catalog";
import type { ApiEnvelopeDto } from "@/types/config";

export const metadata: Metadata = {
  title: "Guias de Easter Eggs & Mistérios em Leonida — GTA 6",
  description:
    "Passos verificados, horários, clima, itens necessários e modo anti-spoiler para todos os Easter Eggs e mistérios do GTA 6.",
  alternates: { canonical: "/easter-eggs" },
};

export default async function EasterEggsPage() {
  const fallback = LocalConfigLoader.buildFallbackEasterEggsCatalog();

  const internalApi = (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:3401"
  ).replace(/\/+$/, "");

  let liveGuides: EasterEggGuideDetailDto[] | null = null;
  try {
    const res = await fetch(`${internalApi}/v1/public/easter-eggs?limit=100`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<{
        guides: EasterEggGuideDetailDto[];
      }>;
      if (Array.isArray(json.data?.guides) && json.data.guides.length > 0) {
        const bySlug = new Map(fallback.guides.map((g) => [g.slug, g]));
        liveGuides = json.data.guides.map((g) => ({
          ...g,
          steps: g.steps ?? bySlug.get(g.slug)?.steps ?? [],
        }));
      }
    }
  } catch {
    /* Fallback to local JSON easter eggs catalog */
  }

  return (
    <EasterEggsClient
      initialMeta={fallback.meta}
      initialGuides={liveGuides ?? fallback.guides}
    />
  );
}
