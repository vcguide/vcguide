import { ArrowLeft, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

interface PinPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PinPageProps): Promise<Metadata> {
  const { slug } = await params;
  const seed = LocalConfigLoader.getPinsSeedConfig();
  const pin = seed.pins.find((p) => p.slug === slug);
  if (!pin) {
    return { title: "Local não encontrado" };
  }
  return {
    title: `${pin.titlePt} — Onde Encontrar no GTA 6`,
    description: pin.descriptionPt,
  };
}

export default async function LocalDetailPage({ params }: PinPageProps) {
  const { slug } = await params;
  const seed = LocalConfigLoader.getPinsSeedConfig();
  const categories = LocalConfigLoader.getCategoriesConfig().categories;
  const regions = LocalConfigLoader.getRegionsConfig().regions;

  const pin = seed.pins.find((p) => p.slug === slug);
  if (!pin) notFound();

  const cat = categories.find((c) => c.slug === pin.categorySlug);
  const reg = regions.find((r) => r.slug === pin.regionSlug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Place",
    name: pin.titlePt,
    description: pin.descriptionPt,
    containedInPlace: {
      "@type": "Place",
      name: reg?.namePt ?? "Leonida",
    },
  };

  return (
    <div className="h-[100dvh] overflow-y-auto bg-zinc-950 text-zinc-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400 hover:text-pink-300"
        >
          <ArrowLeft className="size-3.5" />
          Voltar para o Mapa Interativo
        </Link>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/80 p-6 shadow-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-pink-400">
            <span className="rounded-full bg-pink-500/15 px-2.5 py-0.5 font-semibold">
              {cat?.namePt ?? pin.categorySlug}
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-400">
              <MapPin className="size-3.5" />
              {reg?.namePt ?? "Leonida"} • X:{pin.x} Y:{pin.y}
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-white md:text-3xl">
            {pin.titlePt}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-300">
            {pin.descriptionPt}
          </p>

          {pin.howToReachPt && (
            <div className="mt-4 rounded-xl border border-pink-500/25 bg-pink-500/5 p-4 text-xs text-zinc-200">
              <strong className="block text-pink-300">Como chegar:</strong>
              {pin.howToReachPt}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/?pin=${encodeURIComponent(pin.slug)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg hover:opacity-95"
            >
              Abrir este local no Mapa Interativo
            </Link>
            {cat && (
              <Link
                href={`/categorias/${encodeURIComponent(cat.slug)}`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/10"
              >
                Ver todos em {cat.namePt}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
