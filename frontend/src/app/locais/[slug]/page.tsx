import { MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { mapApi } from "@/services/api/clients";
import { isSubstantialPinGuide } from "@/utils/seoQuality";

interface PinPageProps {
  params: Promise<{ slug: string }>;
}

interface ResolvedLocalPin {
  slug: string;
  titlePt: string;
  descriptionPt: string;
  howToReachPt: string | null;
  categorySlug: string;
  categoryNamePt: string | null;
  regionSlug: string | null;
  regionNamePt: string | null;
  x: number;
  y: number;
}

const resolveLocalPin = cache(
  async (slug: string): Promise<ResolvedLocalPin | null> => {
    const decodedSlug = decodeURIComponent(slug);
    try {
      const live = await mapApi.getPinDetail(decodedSlug);
      return {
        slug: live.slug,
        titlePt: live.titlePt,
        descriptionPt: live.descriptionPt ?? "",
        howToReachPt: live.howToReachPt,
        categorySlug: live.categorySlug,
        categoryNamePt: live.categoryNamePt,
        regionSlug: live.regionSlug,
        regionNamePt: live.regionNamePt,
        x: live.x,
        y: live.y,
      };
    } catch {
      const seed = LocalConfigLoader.getPinsSeedConfig();
      const fallback = seed.pins.find((p) => p.slug === decodedSlug);
      if (!fallback) return null;
      return {
        slug: fallback.slug,
        titlePt: fallback.titlePt,
        descriptionPt: fallback.descriptionPt,
        howToReachPt: fallback.howToReachPt ?? null,
        categorySlug: fallback.categorySlug,
        categoryNamePt: null,
        regionSlug: fallback.regionSlug,
        regionNamePt: null,
        x: fallback.x,
        y: fallback.y,
      };
    }
  }
);

export async function generateMetadata({
  params,
}: PinPageProps): Promise<Metadata> {
  const { slug } = await params;
  const pin = await resolveLocalPin(slug);
  if (!pin) {
    return { title: "Local não encontrado" };
  }
  const substantial = isSubstantialPinGuide(pin);
  return {
    title: `${pin.titlePt} — Onde Encontrar no GTA 6`,
    description: pin.descriptionPt,
    alternates: {
      canonical: `/locais/${encodeURIComponent(pin.slug)}`,
    },
    ...(substantial ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function LocalDetailPage({ params }: PinPageProps) {
  const { slug } = await params;
  const categories = LocalConfigLoader.getCategoriesConfig().categories;
  const regions = LocalConfigLoader.getRegionsConfig().regions;

  const pin = await resolveLocalPin(slug);
  if (!pin) notFound();

  const cat = categories.find((c) => c.slug === pin.categorySlug);
  const reg = regions.find((r) => r.slug === pin.regionSlug);
  const regionLabel = pin.regionNamePt ?? reg?.namePt ?? "Leonida";
  const categoryLabel = pin.categoryNamePt ?? cat?.namePt ?? pin.categorySlug;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Place",
    name: pin.titlePt,
    description: pin.descriptionPt,
    containedInPlace: {
      "@type": "Place",
      name: regionLabel,
    },
  };

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <GtaTopBar activeTab="map" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <div className="rounded border border-white/15 bg-[#141026]/90 p-6 shadow-2xl backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2 text-xs text-sky-300">
            <span className="font-gta rounded bg-white/10 px-2.5 py-0.5 font-bold tracking-wider uppercase">
              {categoryLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-white/65">
              <MapPin className="size-3.5" />
              {regionLabel} • X:{pin.x} Y:{pin.y}
            </span>
          </div>

          <h1 className="font-gta mt-3 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
            {pin.titlePt}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            {pin.descriptionPt}
          </p>

          {pin.howToReachPt && (
            <div className="mt-4 rounded border border-sky-400/25 bg-sky-400/10 p-4 text-xs text-white/85">
              <strong className="font-gta block tracking-wider text-sky-300 uppercase">
                Como chegar
              </strong>
              {pin.howToReachPt}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/mapa/${encodeURIComponent(pin.regionSlug ?? "leonida")}/${encodeURIComponent(pin.categorySlug)}/${encodeURIComponent(pin.slug)}`}
              className="font-gta inline-flex items-center gap-2 rounded bg-white px-5 py-2.5 text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow-lg transition hover:bg-sky-200"
            >
              Abrir este local no Mapa
            </Link>
            {cat && (
              <Link
                href={`/categorias/${encodeURIComponent(cat.slug)}`}
                className="inline-flex items-center gap-2 rounded border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white"
              >
                Ver todos em {cat.namePt}
              </Link>
            )}
          </div>
        </div>
      </main>
      <GtaFooter />
    </div>
  );
}
