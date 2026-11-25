import type { Metadata } from "next";
import { CheatsClient } from "@/components/cheats/CheatsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import type { ApiEnvelopeDto, CheatCodeDto } from "@/types/config";

export const metadata: Metadata = {
  title: "Códigos de Trapaça (Cheats) PS5 e Xbox Series X|S",
  description:
    "Sequências oficiais de códigos de trapaça do GTA 6 em português para PlayStation 5 e Xbox Series X|S.",
  alternates: { canonical: "/codigos" },
};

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

  return <CheatsClient initialCheats={initialCheats} />;
}
