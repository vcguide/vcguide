"use client";

import { useQuery } from "@tanstack/react-query";
import { MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { mapApi } from "@/services/api/clients";

interface MapPinSelectProps {
  value: string;
  onChange: (slug: string) => void;
  label?: string;
  placeholder?: string;
  preferredCategories?: string[];
  allowEmpty?: boolean;
  emptyLabel?: string;
  required?: boolean;
}

/**
 * Reusable searchable dropdown backed by `GET /v1/public/pins` so community
 * outfit, vehicle, and easter egg forms share one pin selection control.
 */
export function MapPinSelect({
  value,
  onChange,
  label,
  placeholder,
  preferredCategories,
  allowEmpty = false,
  emptyLabel,
  required = false,
}: MapPinSelectProps) {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
  const resolvedPlaceholder =
    placeholder ??
    t(
      "ui.common.filter_pin_placeholder",
      isEn ? "Filter location on map..." : "Filtrar local no mapa..."
    );
  const resolvedEmptyLabel =
    emptyLabel ??
    t("ui.common.none_optional", isEn ? "None / Optional" : "Nenhum / Opcional");
  const [filter, setFilter] = useState("");
  const { data } = useQuery({
    queryKey: ["map-pins-all"],
    queryFn: () => mapApi.getPins(),
    staleTime: 300_000,
  });

  const options = useMemo(() => {
    const features = data?.features ?? [];
    const q = filter.trim().toLowerCase();
    const prefSet = preferredCategories?.length
      ? new Set(preferredCategories)
      : null;

    const matching = features
      .map((f) => f.properties)
      .filter((p) => {
        if (!q) return true;
        const hay = `${p.titlePt} ${p.slug} ${p.categoryNamePt} ${p.regionNamePt ?? ""}`.toLowerCase();
        return hay.includes(q);
      });

    matching.sort((a, b) => {
      if (prefSet) {
        const aPref = prefSet.has(a.categorySlug) ? 0 : 1;
        const bPref = prefSet.has(b.categorySlug) ? 0 : 1;
        if (aPref !== bPref) return aPref - bPref;
      }
      return a.titlePt.localeCompare(b.titlePt);
    });

    return matching.slice(0, 120);
  }, [data, filter, preferredCategories]);

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="flex items-center gap-1 text-[11px] font-bold tracking-wider text-white/75 uppercase">
          <MapPin className="size-3 text-sky-400" />
          {label}
        </label>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/40" />
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={resolvedPlaceholder}
          className="h-8 w-full rounded border border-white/15 bg-black/40 pr-2.5 pl-8 text-xs text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
        />
      </div>
      <select
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded border border-white/15 bg-black/50 px-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
      >
        {allowEmpty && <option value="">{resolvedEmptyLabel}</option>}
        {!allowEmpty && !value && <option value="">{resolvedPlaceholder}</option>}
        {options.map((pin) => (
          <option key={pin.slug} value={pin.slug}>
            {isEn && pin.titleEn ? pin.titleEn : pin.titlePt} ({pin.categoryNamePt}
            {pin.regionNamePt ? ` • ${pin.regionNamePt}` : ""})
          </option>
        ))}
      </select>
    </div>
  );
}
