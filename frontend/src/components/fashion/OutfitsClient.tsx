"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  Search,
  Shirt,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { CatalogMediaCarousel } from "@/components/common/CatalogMediaCarousel";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { OutfitBuilderModal } from "@/components/fashion/OutfitBuilderModal";
import { useTranslation } from "@/context/TranslationContext";
import { fashionApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import {
  canAdminEditClient,
  canAutoApproveClient,
} from "@/utils/staffPermissions";
import type {
  FashionCharacterCode,
  FashionMetaDto,
  OutfitDetailDto,
  OutfitSummaryDto,
  StoreItemDto,
} from "@/types/catalog";

interface OutfitsClientProps {
  initialMeta: FashionMetaDto;
  initialItems: StoreItemDto[];
  initialOutfits: OutfitDetailDto[];
}

export function OutfitsClient({
  initialMeta,
  initialItems,
  initialOutfits,
}: OutfitsClientProps) {
  const { language, t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const effectivePermissions = (role ?? user?.role)?.permissions;
  const isStaffAutoApprove = canAutoApproveClient(
    effectivePermissions,
    "outfits:moderate"
  );
  const canAdminEdit =
    Boolean(token) &&
    canAdminEditClient(effectivePermissions, "outfits:moderate");
  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const noteScope = getNoteScope(user?.id);

  const [query, setQuery] = useState("");
  const [character, setCharacter] = useState<"all" | FashionCharacterCode>("all");
  const [styleFilter, setStyleFilter] = useState<string>("all");
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [sort, setSort] = useState<"popular" | "recent">("popular");
  const [expandedSlug, setExpandedSlug] = useState<string | null>(
    initialOutfits[0]?.slug ?? null
  );
  const [builderOpen, setBuilderOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

  const fallbackDetailMap = useMemo(
    () => new Map(initialOutfits.map((o) => [o.slug, o])),
    [initialOutfits]
  );

  const { data: outfitsResponse } = useQuery({
    queryKey: ["outfits-catalog"],
    queryFn: async () => {
      try {
        return await fashionApi.listOutfits({ sort: "popular", limit: 100 });
      } catch {
        return {
          outfits: initialOutfits as OutfitSummaryDto[],
          totalCount: initialOutfits.length,
          pagination: {
            page: 1,
            limit: 100,
            total: initialOutfits.length,
            totalPages: 1,
            hasNext: false,
            hasPrev: false,
          },
        };
      }
    },
    initialData: {
      outfits: initialOutfits as OutfitSummaryDto[],
      totalCount: initialOutfits.length,
      pagination: {
        page: 1,
        limit: 100,
        total: initialOutfits.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    },
  });

  const { data: approvedItems = initialItems } = useQuery({
    queryKey: ["fashion-items-approved"],
    queryFn: async () => {
      try {
        return await fashionApi.listApprovedItems();
      } catch {
        return initialItems;
      }
    },
    initialData: initialItems,
  });

  const { data: myOutfits } = useQuery({
    queryKey: ["my-outfits", token],
    queryFn: () => fashionApi.listMyOutfits(token!),
    enabled: Boolean(token),
    retry: false,
  });

  const { data: expandedDetail } = useQuery({
    queryKey: ["outfit-detail", expandedSlug],
    queryFn: async () => {
      if (!expandedSlug) return null;
      try {
        return await fashionApi.getOutfitBySlug(expandedSlug);
      } catch {
        return fallbackDetailMap.get(expandedSlug) ?? null;
      }
    },
    enabled: Boolean(expandedSlug),
    initialData: expandedSlug
      ? (fallbackDetailMap.get(expandedSlug) ?? undefined)
      : undefined,
  });

  const savedSlugSet = useMemo(
    () => new Set((myOutfits?.saved ?? []).map((o) => o.slug)),
    [myOutfits]
  );

  const outfits = outfitsResponse?.outfits ?? initialOutfits;

  const availableStyles = useMemo(() => {
    const tags = Array.from(new Set(outfits.map((o) => o.styleTag)));
    return tags;
  }, [outfits]);

  const filteredOutfits = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = outfits.filter((o) => {
      if (character !== "all" && o.characterCode !== character) return false;
      if (styleFilter !== "all" && o.styleTag !== styleFilter) return false;
      if (
        onlyWithNotes &&
        !notesByKey[buildNoteScopeKey(noteScope, "outfit", o.slug)]
      ) {
        return false;
      }
      if (q) {
        const hay = `${o.titlePt} ${o.titleEn ?? ""} ${o.descriptionPt ?? ""} ${o.styleTag}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) =>
      sort === "recent"
        ? b.createdAt - a.createdAt || b.id - a.id
        : Number(b.featured) - Number(a.featured) ||
        b.votesCount - a.votesCount ||
        b.createdAt - a.createdAt
    );
  }, [outfits, character, styleFilter, onlyWithNotes, notesByKey, noteScope, query, sort]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    character !== "all" ||
    styleFilter !== "all" ||
    onlyWithNotes;

  const handleClearFilters = () => {
    setQuery("");
    setCharacter("all");
    setStyleFilter("all");
    setOnlyWithNotes(false);
  };

  const handleToggleVote = async (slug: string) => {
    if (!token) {
      router.push("/?auth=login");
      return;
    }
    try {
      await fashionApi.toggleVote(slug, token);
      await queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    }
  };

  const handleToggleSave = async (slug: string) => {
    if (!token) {
      router.push("/?auth=login");
      return;
    }
    try {
      if (savedSlugSet.has(slug)) {
        await fashionApi.unsaveOutfit(slug, token);
      } else {
        await fashionApi.saveOutfit(slug, token);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-outfits", token] }),
        queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
      ]);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    }
  };

  const characterColor = (code: FashionCharacterCode) =>
    initialMeta.characters.find((c) => c.code === code)?.colorHex ?? "#EC4899";

  const slotLabel = (code: string) => {
    const found = initialMeta.slots.find((s) => s.code === code);
    if (!found) return code;
    return language === "en-US" ? found.labelEn : found.labelPt;
  };

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="outfits" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <Shirt className="size-7 text-pink-400" />
              {t("ui.fashion.page_title", "Outfits & Lojas de Leonida")}
            </h1>
            <p className="mt-1 text-sm text-white/70">
              {t(
                "ui.fashion.page_subtitle",
                "Explore visuais completos para Lucia e Jason, veja o custo em cada loja e trace sua rota de compras no mapa."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!token) {
                router.push("/?auth=login");
                return;
              }
              setBuilderOpen(true);
            }}
            className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded bg-pink-500 px-4 py-2.5 text-xs font-extrabold tracking-wider text-white uppercase shadow-lg transition hover:bg-pink-400"
          >
            <Plus className="size-4" />
            {t("ui.fashion.create_outfit", "Criar Outfit")}
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-4 rounded border px-4 py-2.5 text-xs font-semibold ${feedback.kind === "error"
                ? "border-red-400/40 bg-red-500/15 text-red-200"
                : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
              }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Filter Bar */}
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  "ui.fashion.search_outfits_placeholder",
                  "Buscar outfit, estilo ou descrição..."
                )}
                className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-pink-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "lucia", "jason", "unisex"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={character === code}
                  onClick={() => setCharacter(code)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${character === code
                      ? "bg-pink-500 text-white shadow"
                      : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                >
                  {code === "all"
                    ? t("ui.fashion.all_characters", "Todos")
                    : code}
                </button>
              ))}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "popular" | "recent")}
              aria-label={t("ui.fashion.sort_label", "Ordenar outfits")}
              className="h-9 rounded border border-white/15 bg-black/50 px-3 text-xs text-white focus:border-pink-400 focus:outline-none"
            >
              <option value="popular">
                {t("ui.fashion.sort_popular", "Mais curtidos")}
              </option>
              <option value="recent">
                {t("ui.fashion.sort_recent", "Mais recentes")}
              </option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {availableStyles.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setStyleFilter("all")}
                  className={`cursor-pointer rounded px-2.5 py-0.5 text-[11px] font-semibold transition ${styleFilter === "all"
                      ? "bg-white/20 text-white"
                      : "bg-white/5 text-white/60 hover:text-white"
                    }`}
                >
                  {t("ui.fashion.all_styles", "Todos os estilos")}
                </button>
                {availableStyles.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setStyleFilter(tag)}
                    className={`cursor-pointer rounded px-2.5 py-0.5 text-[11px] font-semibold uppercase transition ${styleFilter === tag
                        ? "bg-pink-500/35 text-pink-200"
                        : "bg-white/5 text-white/65 hover:text-white"
                      }`}
                  >
                    {tag}
                  </button>
                ))}
              </>
            )}

            <button
              type="button"
              aria-pressed={onlyWithNotes}
              onClick={() => setOnlyWithNotes((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-0.5 text-[11px] font-semibold transition ${
                onlyWithNotes
                  ? "border border-amber-400/50 bg-amber-500/20 text-amber-200"
                  : "border border-white/15 bg-white/5 text-white/70 hover:text-white"
              }`}
            >
              <NotebookPen className="size-3" />
              {t("ui.notes.filter_only_notes", "Com Anotação")}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-white/75 hover:bg-white/15"
              >
                <RotateCcw className="size-3" />
                {t("ui.common.clear_filters", "Limpar filtros")}
              </button>
            )}
          </div>
        </div>

        {/* Outfits Grid */}
        {filteredOutfits.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center">
            <p className="text-sm text-white/70">
              {t("ui.fashion.empty_filtered", "Nenhum outfit encontrado com os filtros atuais.")}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="size-3.5" />
                {t("ui.common.clear_filters", "Limpar filtros")}
              </button>
            )}
          </div>
        ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredOutfits.map((outfit) => {
            const isExpanded = expandedSlug === outfit.slug;
            const detail =
              isExpanded && expandedDetail?.slug === outfit.slug
                ? expandedDetail
                : fallbackDetailMap.get(outfit.slug);
            const title =
              language === "en-US" && outfit.titleEn
                ? outfit.titleEn
                : outfit.titlePt;
            const desc =
              language === "en-US" && outfit.descriptionEn
                ? outfit.descriptionEn
                : outfit.descriptionPt;
            const isSaved = savedSlugSet.has(outfit.slug);
            const routeHref =
              outfit.storePinSlugs.length > 0
                ? `/?routeSlugs=${encodeURIComponent(
                  outfit.storePinSlugs.join(",")
                )}&routeLabel=${encodeURIComponent(title)}`
                : "/";

            return (
              <article
                key={outfit.slug}
                className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#141026]/85 p-5 shadow-xl backdrop-blur-md transition hover:border-pink-400/40"
              >
                <div>
                  {(outfit.coverImageUrl ||
                    (outfit.imageUrls && outfit.imageUrls.length > 0) ||
                    outfit.videoUrl) && (
                    <div className="mb-3 overflow-hidden rounded-lg border border-white/10">
                      <CatalogMediaCarousel
                        title={title}
                        primaryImageUrl={outfit.coverImageUrl}
                        imageUrls={outfit.imageUrls}
                        videoUrl={outfit.videoUrl}
                        aspectClass="h-44"
                      />
                    </div>
                  )}
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#141026] uppercase"
                        style={{
                          backgroundColor: characterColor(outfit.characterCode),
                        }}
                      >
                        {outfit.characterCode}
                      </span>
                      <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/80 uppercase">
                        {outfit.styleTag}
                      </span>
                      {outfit.verified && (
                        <BadgeCheck className="size-4 text-emerald-400" />
                      )}
                    </div>

                    <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                      ${outfit.totalPriceUsd.toLocaleString("en-US")}
                    </span>
                  </div>

                  <h2 className="font-gta text-lg font-extrabold tracking-wide text-white uppercase">
                    {title}
                  </h2>

                  {desc && (
                    <p className="mt-1 text-xs leading-relaxed text-white/75">
                      {desc}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-white/65">
                    <span>
                      {outfit.itemsCount}{" "}
                      {t("ui.fashion.pieces_unit", "peça(s)")}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Store className="size-3 text-pink-300" />
                      {outfit.storePinSlugs.length}{" "}
                      {t("ui.fashion.stores_unit", "loja(s)")}
                    </span>
                    {outfit.authorUsername && (
                      <>
                        <span>•</span>
                        <span>@{outfit.authorUsername}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Expandable Piece Breakdown */}
                {isExpanded && detail && (
                  <div className="mt-4 rounded-lg border border-white/10 bg-black/35 p-3">
                    <ul className="flex flex-col gap-2">
                      {detail.items.map((piece) => (
                        <li
                          key={piece.id}
                          className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5 text-xs last:border-b-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-white">
                              {language === "en-US" && piece.nameEn
                                ? piece.nameEn
                                : piece.namePt}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-white/60">
                              <span className="text-pink-300">
                                {slotLabel(piece.slotCode)}
                              </span>
                              <span>•</span>
                              <Link
                                href={`/?pin=${encodeURIComponent(piece.storePinSlug)}`}
                                className="inline-flex items-center gap-0.5 text-sky-300 hover:underline"
                              >
                                <MapPin className="size-2.5" />
                                {piece.storePinTitlePt}
                              </Link>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-300">
                            ${piece.priceUsd.toLocaleString("en-US")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Private Personal Note */}
                <div className="mt-3">
                  <PersonalNoteBox
                    targetType="outfit"
                    targetSlug={outfit.slug}
                    targetTitle={title}
                    compact
                  />
                </div>

                {/* Action Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleVote(outfit.slug)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-pink-300 transition hover:bg-pink-500/20"
                    >
                      <Heart className="size-3.5" />
                      {outfit.votesCount}
                    </button>

                    <button
                      type="button"
                      aria-pressed={isSaved}
                      onClick={() => void handleToggleSave(outfit.slug)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-bold transition ${isSaved
                          ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                          : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                        }`}
                    >
                      <Bookmark className="size-3.5" />
                      {outfit.savesCount}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSlug(isExpanded ? null : outfit.slug)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/15"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="size-3.5" />
                          {t("ui.fashion.hide_pieces", "Ocultar peças")}
                        </>
                      ) : (
                        <>
                          <ChevronDown className="size-3.5" />
                          {t("ui.fashion.view_pieces", "Ver peças")}
                        </>
                      )}
                    </button>

                    {canAdminEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdminEditTarget({ kind: "outfit", data: outfit })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        <Pencil className="size-3" />
                        {t("ui.common.edit", "Editar")}
                      </button>
                    )}
                  </div>

                  <Link
                    href={routeHref}
                    className="inline-flex items-center gap-1.5 rounded border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
                  >
                    <Route className="size-3.5" />
                    {t("ui.fashion.plot_shopping_route", "Traçar rota de compras")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </main>

      {token && (
        <OutfitBuilderModal
          open={builderOpen}
          meta={initialMeta}
          items={approvedItems}
          token={token}
          isStaffAutoApprove={isStaffAutoApprove}
          onClose={() => setBuilderOpen(false)}
          onCreated={(created) => {
            if (created.status === "approved") {
              setExpandedSlug(created.slug);
            }
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
              queryClient.invalidateQueries({ queryKey: ["fashion-items-approved"] }),
            ]);
          }}
          onNotify={(kind, text) => setFeedback({ kind, text })}
        />
      )}

      <AdminEntityEditorModal
        target={adminEditTarget}
        token={token}
        onClose={() => setAdminEditTarget(null)}
        onSaved={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
            queryClient.invalidateQueries({ queryKey: ["fashion-items-approved"] }),
          ]);
        }}
        onNotify={(kind, text) =>
          setFeedback({ kind: kind === "err" ? "error" : "success", text })
        }
      />

      <GtaFooter />
    </div>
  );
}
