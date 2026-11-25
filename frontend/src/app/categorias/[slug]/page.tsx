import { MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const categories = LocalConfigLoader.getCategoriesConfig().categories;
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return { title: "Categoria não encontrada" };
  return {
    title: `${cat.namePt} no GTA 6 — Todas as Localizações em Leonida`,
    description: `Encontre todos os pontos de ${cat.namePt} no mapa interativo brasileiro do GTA 6 em Leonida e Vice City.`,
    alternates: {
      canonical: `/categorias/${encodeURIComponent(cat.slug)}`,
    },
  };
}

export default async function CategoryDetailPage({
  params,
}: CategoryPageProps) {
  const { slug } = await params;
  const categories = LocalConfigLoader.getCategoriesConfig().categories;
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const pins = LocalConfigLoader.getPinsSeedConfig().pins.filter(
    (p) => p.categorySlug === slug
  );

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="map" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <h1 className="font-gta text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
          {cat.namePt} ({pins.length} locais)
        </h1>
        <p className="mt-1 text-sm text-white/65">
          Grupo: {cat.groupLabelPt} • Clique em qualquer local para abrir direto
          no mapa.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pins.map((pin) => (
            <Link
              key={pin.slug}
              href={`/locais/${encodeURIComponent(pin.slug)}`}
              className="flex flex-col justify-between gap-2 rounded border border-white/15 bg-[#141026]/85 p-3.5 transition hover:border-sky-300/50 hover:bg-[#1c163a]"
            >
              <div className="text-sm font-bold text-white">{pin.titlePt}</div>
              <div className="line-clamp-2 text-xs text-white/65">
                {pin.descriptionPt}
              </div>
              <div className="flex items-center gap-1 font-mono text-[11px] text-sky-300">
                <MapPin className="size-3" />
                X:{pin.x} Y:{pin.y}
              </div>
            </Link>
          ))}
        </div>
      </main>
      <GtaFooter />
    </div>
  );
}
