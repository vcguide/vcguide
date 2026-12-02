"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import React from "react";
import { useTranslation } from "@/context/TranslationContext";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  itemLabel?: string;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  pageSizeOptions = [12, 24, 48],
  onPageChange,
  onPageSizeChange,
  itemLabel = "itens",
}: PaginationBarProps) {
  const { t } = useTranslation();

  if (totalItems === 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, currentPage), safeTotalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);

  const buildPageTokens = (): Array<number | "ellipsis-left" | "ellipsis-right"> => {
    if (safeTotalPages <= 7) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }
    const tokens: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
    const windowStart = Math.max(2, safePage - 1);
    const windowEnd = Math.min(safeTotalPages - 1, safePage + 1);

    if (windowStart > 2) tokens.push("ellipsis-left");
    for (let p = windowStart; p <= windowEnd; p += 1) {
      tokens.push(p);
    }
    if (windowEnd < safeTotalPages - 1) tokens.push("ellipsis-right");
    tokens.push(safeTotalPages);
    return tokens;
  };

  const pageTokens = buildPageTokens();

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 px-4 py-3 text-xs text-white/80 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          {t("ui.pagination.showing", "Mostrando")}{" "}
          <strong className="text-white">
            {startItem}–{endItem}
          </strong>{" "}
          {t("ui.pagination.of", "de")}{" "}
          <strong className="text-white">
            {totalItems.toLocaleString("pt-BR")}
          </strong>{" "}
          {itemLabel}
        </span>

        {onPageSizeChange && pageSizeOptions.length > 1 && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-white/65">
            <span>{t("ui.pagination.per_page", "Por página")}:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded border border-white/20 bg-black/45 px-2 py-1 text-xs font-bold text-white focus:border-white/50 focus:outline-none"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[#141026]">
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {safeTotalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label={t("ui.pagination.prev", "Página anterior")}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-black/35 px-2.5 text-[11px] font-bold text-white/85 transition hover:border-white/45 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">
              {t("ui.pagination.prev_short", "Anterior")}
            </span>
          </button>

          {pageTokens.map((tok) =>
            typeof tok === "string" ? (
              <span key={tok} className="px-1.5 text-white/45 select-none">
                …
              </span>
            ) : (
              <button
                key={tok}
                type="button"
                onClick={() => onPageChange(tok)}
                aria-current={tok === safePage ? "page" : undefined}
                className={`font-gta h-8 min-w-8 cursor-pointer rounded-lg border px-2 text-xs font-extrabold transition ${
                  tok === safePage
                    ? "border-white bg-white text-[#141026] shadow"
                    : "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/45 hover:text-white"
                }`}
              >
                {tok}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= safeTotalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label={t("ui.pagination.next", "Próxima página")}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-black/35 px-2.5 text-[11px] font-bold text-white/85 transition hover:border-white/45 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="hidden sm:inline">
              {t("ui.pagination.next_short", "Próxima")}
            </span>
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
