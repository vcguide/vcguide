"use client";

import { Car, Info, KeyRound, MapPin, Radio, Sparkles } from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import type { VehicleDto, VehiclesMetaDto } from "@/types/catalog";
import { toggleMultiFilterValue } from "@/utils/urlFilters";

interface FreeCarsPanelProps {
  vehicles: VehicleDto[];
  meta: VehiclesMetaDto;
  onOpenVehicle: (slug: string) => void;
}

export function FreeCarsPanel({
  vehicles,
  meta,
  onOpenVehicle,
}: FreeCarsPanelProps) {
  const { language } = useTranslation();
  const isEn = language === "en-US";
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [noKeyClonerOnly, setNoKeyClonerOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);

  const freeVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          v.acquisitionMethod === "secret_spawn" ||
          v.acquisitionMethod === "street_steal" ||
          v.acquisitionMethod === "mission_reward" ||
          v.locations.length > 0
      ),
    [vehicles]
  );

  const filtered = useMemo(() => {
    return freeVehicles
      .filter((v) => {
        if (
          selectedClasses.length > 0 &&
          !selectedClasses.includes(v.vehicleClass)
        ) {
          return false;
        }
        if (noKeyClonerOnly && v.keyClonerRequired) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (b.priceUsd ?? 0) - (a.priceUsd ?? 0) ||
          (b.topSpeedMph ?? 0) - (a.topSpeedMph ?? 0)
      );
  }, [freeVehicles, selectedClasses, noKeyClonerOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const classLabel = (code: string) => {
    const cls = meta.classes.find((c) => c.code === code);
    return (isEn ? cls?.labelEn : cls?.labelPt) ?? code;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-xs text-emerald-100">
        <Info className="mt-0.5 size-4 shrink-0 text-emerald-300" />
        <div>
          <p className="font-bold text-white">
            {isEn
              ? "How to Keep Free Street Cars & Secret Spawns in Your Garage"
              : "Como manter carros grátis da rua ou spawns secretos na sua Garagem"}
          </p>
          <p className="mt-1 text-white/75">
            {isEn ? (
              <>
                Find the spawn below, use the <strong>Key Cloner</strong> if the
                alarm/immobilizer is active, and take it to{" "}
                <strong>Moses / Pay &apos;n&apos; Spray</strong> to register the
                vehicle for a fraction of the store price.
              </>
            ) : (
              <>
                Encontre o spawn abaixo, utilize o <strong>Key Cloner</strong>{" "}
                caso o alarme/imobilizador esteja ativo e leve até a oficina do{" "}
                <strong>Moses / Pay &apos;n&apos; Spray</strong> para registrar o
                veículo pagando apenas uma fração do valor de loja.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#141026]/85 p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedClasses([]);
              setPage(1);
            }}
            className={`font-gta cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
              selectedClasses.length === 0
                ? "bg-emerald-400 text-[#141026]"
                : "border border-white/15 bg-white/5 text-white/75"
            }`}
          >
            {isEn ? "All" : "Todos"} ({freeVehicles.length})
          </button>
          {meta.classes.map((cls) => {
            const active = selectedClasses.includes(cls.code);
            return (
              <button
                key={cls.code}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedClasses((prev) =>
                    toggleMultiFilterValue(prev, cls.code)
                  );
                  setPage(1);
                }}
                className={`font-gta cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                  active
                    ? "bg-white text-[#141026]"
                    : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                }`}
              >
                {cls.labelPt}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={noKeyClonerOnly}
            onClick={() => {
              setNoKeyClonerOnly((p) => !p);
              setPage(1);
            }}
            className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold ${
              noKeyClonerOnly
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                : "border-white/15 bg-white/5 text-white/75"
            }`}
          >
            Sem Key Cloner
          </button>
        </div>

        <ShareFilterLinkButton />
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {paged.map((v) => {
          const cover = v.imageUrls?.[0] ?? v.imageUrl ?? null;
          const loc = v.locations[0];
          return (
            <article
              key={v.slug}
              className="flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#141026]/90 shadow-lg"
            >
              <div
                onClick={() => onOpenVehicle(v.slug)}
                className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-[#0c0918]"
              >
                {cover ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={cover}
                    alt={`${v.manufacturer} ${v.modelName}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-emerald-300/60">
                    <Car className="size-8" />
                  </div>
                )}
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[10px] font-extrabold text-[#141026] uppercase">
                  <Sparkles className="size-2.5" />
                  {isEn ? "Free" : "Grátis"} ({v.locations.length}x)
                </span>
                {v.priceUsd && (
                  <span className="absolute right-2 bottom-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                    {isEn ? "Save" : "Economia"} ${v.priceUsd.toLocaleString("en-US")}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
                <div>
                  <div className="text-[10px] font-bold text-white/55 uppercase">
                    {classLabel(v.vehicleClass)} • {v.topSpeedMph ?? "?"} mph
                  </div>
                  <h3 className="font-gta mt-0.5 truncate text-sm font-extrabold text-white uppercase">
                    {v.manufacturer} {v.modelName}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {v.keyClonerRequired && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        <KeyRound className="size-2.5" /> Key Cloner
                      </span>
                    )}
                    {v.wainkCompatible && (
                      <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                        <Radio className="size-2.5" /> WAiNK
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenVehicle(v.slug)}
                    className="cursor-pointer text-[11px] font-bold text-white/80 hover:text-white"
                  >
                    {isEn ? "View specs" : "Ver ficha"}
                  </button>
                  {loc && (
                    <Link
                      href={`/?pin=${encodeURIComponent(loc.pinSlug)}`}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-400 hover:text-[#141026]"
                    >
                      <MapPin className="size-3" />
                      {isEn ? "View Spawn" : "Ver Spawn"}
                    </Link>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        pageSizeOptions={[12, 24, 48]}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(1);
        }}
        itemLabel={isEn ? "free vehicles" : "veículos grátis"}
      />
    </div>
  );
}
