"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Bookmark,
  Camera,
  Film,
  Heart,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  Search,
  Shirt,
  ShoppingBag,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { OutfitBuilderModal } from "@/components/fashion/OutfitBuilderModal";
import { OutfitDetailModal } from "@/components/fashion/OutfitDetailModal";
import { StoresDirectoryPanel } from "@/components/fashion/StoresDirectoryPanel";
import { AdSlot } from "@/components/monetization/AdSlot";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { fashionApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import type {
  FashionCharacterCode,
  FashionMetaDto,
  FashionStoreLocationDto,
  OutfitDetailDto,
  OutfitSummaryDto,
  StoreItemDto,
} from "@/types/catalog";
import {
  canAdminEditClient,
  canAutoApproveClient,
} from "@/utils/staffPermissions";
import {
  parseBoolFilterParam,
  parseMultiFilterParam,
  parsePositiveIntParam,
  parseSingleFilterParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

const CHARACTER_CODES_SET = new Set<string>(["lucia", "jason", "unisex"]);

interface OutfitsClientProps {
  initialMeta: FashionMetaDto;
  initialItems: StoreItemDto[];
  initialOutfits: OutfitDetailDto[];
  initialTotalCount?: number;
  initialStyleTags?: string[];
  initialStoreLocations?: FashionStoreLocationDto[];
  initialCharacters?: FashionCharacterCode[];
  initialStyles?: string[];
  basePath?: string;
  seoHeading?: {
    title: string;
    subtitle: string;
  };
}

export function OutfitsClient({
  initialMeta,
  initialItems,
  initialOutfits,
  initialTotalCount,
  initialStyleTags = [],
  initialStoreLocations = [],
  initialCharacters = [],
  initialStyles = [],
  basePath = "/outfits",
  seoHeading,
}: OutfitsClientProps) {
  const { language, t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const effectiveRole = role ?? user?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions;
  const isStaffAutoApprove = canAutoApproveClient(
    effectivePermissions,
    "outfits:moderate",
    effectiveRole
  );
  const canAdminEdit =
    isAuthenticated &&
    canAdminEditClient(effectivePermissions, "outfits:moderate", effectiveRole);
  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const noteScope = getNoteScope(user?.id);

  const [viewMode, setViewMode] = useState<"outfits" | "stores">("outfits");
  const [query, setQuery] = useState("");
  const [selectedCharacters, setSelectedCharacters] = useState<
    FashionCharacterCode[]
  >(initialCharacters);
  const [selectedStyles, setSelectedStyles] = useState<string[]>(initialStyles);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [sort, setSort] = useState<"popular" | "recent">("popular");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const hasUserInteractedRef = useRef(false);
  const hasSelectionInteractedRef = useRef(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const handleSelectOutfit = (slug: string | null) => {
    hasSelectionInteractedRef.current = true;
    setSelectedSlug(slug);
  };
  const [builderOpen, setBuilderOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

  useUrlParamsHydration((params) => {
    const outfitParam = params.get("outfit")?.trim();
    if (outfitParam) setSelectedSlug(outfitParam);

    const tabParam = parseSingleFilterParam(
      params,
      ["aba", "tab"],
      new Set(["outfits", "stores"])
    );
    if (tabParam === "stores" || tabParam === "outfits") {
      setViewMode(tabParam);
    }

    const charsFromUrl = parseMultiFilterParam(
      params,
      ["personagem", "character"],
      CHARACTER_CODES_SET
    ) as FashionCharacterCode[];
    if (params.has("personagem") || params.has("character")) {
      setSelectedCharacters(charsFromUrl);
    }

    const stylesFromUrl = parseMultiFilterParam(params, ["estilo", "style"]);
    if (params.has("estilo") || params.has("style")) {
      setSelectedStyles(stylesFromUrl);
    }

    const qParam = params.get("q");
    if (qParam !== null) {
      setQuery(qParam);
    }

    const sortParam = parseSingleFilterParam(
      params,
      ["ordem", "sort"],
      new Set(["popular", "recent"])
    );
    if (sortParam === "recent" || sortParam === "popular") {
      setSort(sortParam);
    }

    if (params.has("notas") || params.has("notes")) {
      setOnlyWithNotes(parseBoolFilterParam(params, ["notas", "notes"]));
    }

    const pageParam = parsePositiveIntParam(params, ["pagina", "page"], 1);
    if (pageParam > 1 || params.has("pagina") || params.has("page")) {
      setPage(pageParam);
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasUserInteractedRef.current) {
      syncUrlSearchParams(
        {
          personagem: serializeListParam(selectedCharacters),
          character: null,
          estilo: serializeListParam(selectedStyles),
          style: null,
          q: query.trim() || null,
          ordem: sort !== "popular" ? sort : null,
          sort: null,
          aba: viewMode !== "outfits" ? viewMode : null,
          tab: null,
          notas: onlyWithNotes ? "1" : null,
          notes: null,
          pagina: page > 1 ? String(page) : null,
          page: null,
        },
        { basePathname: basePath }
      );
    }

    const parts: string[] = [];
    if (selectedCharacters.length > 0) {
      parts.push(
        selectedCharacters.map((c) => c.toUpperCase()).join(" + ")
      );
    }
    if (selectedStyles.length > 0) {
      parts.push(selectedStyles.map((s) => s.toUpperCase()).join(", "));
    }
    if (query.trim()) {
      parts.push(`"${query.trim()}"`);
    }
    if (hasUserInteractedRef.current) {
      document.title =
        parts.length > 0
          ? `Outfits ${parts.join(" • ")} — GTA 6 | VC Guide`
          : "Outfits & Lojas de Roupas em Leonida — GTA 6 | VC Guide";
    }
  }, [
    selectedCharacters,
    selectedStyles,
    query,
    onlyWithNotes,
    sort,
    viewMode,
    page,
    basePath,
  ]);

  const fallbackDetailMap = useMemo(
    () => new Map(initialOutfits.map((o) => [o.slug, o])),
    [initialOutfits]
  );

  const initialCharsKey = initialCharacters.slice().sort().join(",");
  const initialStylesKey = initialStyles.slice().sort().join(",");
  const currentCharsKey = selectedCharacters.slice().sort().join(",");
  const currentStylesKey = selectedStyles.slice().sort().join(",");

  const baseTotalCount = initialTotalCount ?? initialOutfits.length;
  const isDefaultFirstPage =
    page === 1 &&
    pageSize === 24 &&
    currentCharsKey === initialCharsKey &&
    currentStylesKey === initialStylesKey &&
    !query.trim() &&
    sort === "popular";

  const { data: outfitsResponse } = useQuery({
    queryKey: [
      "outfits-catalog",
      page,
      pageSize,
      currentCharsKey,
      currentStylesKey,
      query,
      sort,
    ],
    queryFn: async () => {
      try {
        return await fashionApi.listOutfits({
          page,
          limit: pageSize,
          characters:
            selectedCharacters.length > 0 ? selectedCharacters : undefined,
          styles: selectedStyles.length > 0 ? selectedStyles : undefined,
          q: query.trim() || undefined,
          sort,
        });
      } catch {
        const qNorm = query.trim().toLowerCase();
        const filteredFallback = (initialOutfits as OutfitSummaryDto[]).filter(
          (o) => {
            if (
              selectedCharacters.length > 0 &&
              !selectedCharacters.includes(o.characterCode)
            ) {
              return false;
            }
            if (
              selectedStyles.length > 0 &&
              !selectedStyles.includes(o.styleTag)
            ) {
              return false;
            }
            if (qNorm) {
              const hay = `${o.titlePt} ${o.titleEn ?? ""} ${o.descriptionPt ?? ""} ${o.styleTag}`.toLowerCase();
              if (!hay.includes(qNorm)) return false;
            }
            return true;
          }
        );
        const start = (page - 1) * pageSize;
        const totalItems = filteredFallback.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
        return {
          outfits: filteredFallback.slice(start, start + pageSize),
          totalCount: totalItems,
          pagination: {
            page,
            limit: pageSize,
            totalItems,
            totalPages,
            hasNext: page < totalPages,
          },
        };
      }
    },
    ...(isDefaultFirstPage
      ? {
          initialData: {
            outfits: initialOutfits as OutfitSummaryDto[],
            totalCount: baseTotalCount,
            pagination: {
              page: 1,
              limit: pageSize,
              totalItems: baseTotalCount,
              totalPages: Math.max(1, Math.ceil(baseTotalCount / pageSize)),
              hasNext: baseTotalCount > pageSize,
            },
          },
        }
      : {}),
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
    ...(initialItems.length > 0 ? { initialData: initialItems } : {}),
  });

  const { data: myOutfits } = useQuery({
    queryKey: ["my-outfits", user?.id],
    queryFn: () => fashionApi.listMyOutfits(),
    enabled: isAuthenticated,
    retry: false,
  });

  const { data: selectedDetail, isFetching: loadingSelectedDetail } = useQuery({
    queryKey: ["outfit-detail", selectedSlug],
    queryFn: async () => {
      if (!selectedSlug) return null;
      try {
        return await fashionApi.getOutfitBySlug(selectedSlug);
      } catch {
        return fallbackDetailMap.get(selectedSlug) ?? null;
      }
    },
    enabled: Boolean(selectedSlug),
    initialData: selectedSlug
      ? (fallbackDetailMap.get(selectedSlug) ?? undefined)
      : undefined,
  });

  const savedSlugSet = useMemo(
    () => new Set((myOutfits?.saved ?? []).map((o) => o.slug)),
    [myOutfits]
  );

  const likedSlugSet = useMemo(
    () =>
      new Set(
        myOutfits?.likedSlugs ?? (myOutfits?.liked ?? []).map((o) => o.slug)
      ),
    [myOutfits]
  );

  const outfits = outfitsResponse?.outfits ?? initialOutfits;
  const totalOutfitsCount =
    outfitsResponse?.pagination?.totalItems ??
    outfitsResponse?.totalCount ??
    baseTotalCount;
  const totalOutfitsPages = Math.max(
    1,
    outfitsResponse?.pagination?.totalPages ??
      Math.ceil(totalOutfitsCount / pageSize)
  );

  const selectedOutfitSummary = useMemo(
    () =>
      selectedSlug
        ? (outfits.find((o) => o.slug === selectedSlug) ??
          selectedDetail ??
          fallbackDetailMap.get(selectedSlug) ??
          null)
        : null,
    [selectedSlug, outfits, selectedDetail, fallbackDetailMap]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasSelectionInteractedRef.current) {
      syncUrlSearchParams({
        outfit: selectedSlug || null,
      });
    }
    if (selectedOutfitSummary) {
      document.title = `${selectedOutfitSummary.titlePt} — Outfits GTA 6 | VC Guide`;
    } else if (hasSelectionInteractedRef.current && !hasUserInteractedRef.current) {
      document.title = "Outfits & Lojas de Roupas em Leonida — GTA 6 | VC Guide";
    }
  }, [selectedSlug, selectedOutfitSummary]);

  const availableStyles = useMemo(
    () =>
      Array.from(
        new Set([...initialStyleTags, ...outfits.map((o) => o.styleTag)])
      ),
    [initialStyleTags, outfits]
  );

  const filteredOutfits = useMemo(() => {
    const list = onlyWithNotes
      ? outfits.filter(
          (o) => Boolean(notesByKey[buildNoteScopeKey(noteScope, "outfit", o.slug)])
        )
      : outfits;
    return list;
  }, [outfits, onlyWithNotes, notesByKey, noteScope]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedCharacters.length > 0 ||
    selectedStyles.length > 0 ||
    onlyWithNotes ||
    sort !== "popular";

  const handleClearFilters = () => {
    hasUserInteractedRef.current = true;
    setQuery("");
    setSelectedCharacters([]);
    setSelectedStyles([]);
    setOnlyWithNotes(false);
    setSort("popular");
    setPage(1);
  };

  const handleToggleVote = async (slug: string) => {
    if (!isAuthenticated) {
      router.push("/?auth=login");
      return;
    }
    try {
      await fashionApi.toggleVote(slug);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["my-outfits"] }),
        queryClient.invalidateQueries({ queryKey: ["outfit-detail", slug] }),
      ]);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    }
  };

  const handleToggleSave = async (slug: string) => {
    if (!isAuthenticated) {
      router.push("/?auth=login");
      return;
    }
    try {
      if (savedSlugSet.has(slug)) {
        await fashionApi.unsaveOutfit(slug);
      } else {
        await fashionApi.saveOutfit(slug);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-outfits"] }),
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
      ref={scrollContainerRef}
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="outfits" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <Shirt className="size-7 text-pink-400" />
              {seoHeading?.title ??
                t("ui.fashion.page_title", "Outfits & Lojas de Leonida")}
            </h1>
            <p className="mt-1 text-sm text-white/70">
              {seoHeading?.subtitle ??
                t(
                  "ui.fashion.page_subtitle",
                  "Lookbook visual para Lucia e Jason com preços exatos, peças por loja e rotas diretas no mapa."
                )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-white/15 bg-black/40 p-1">
              <button
                type="button"
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setViewMode("outfits");
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold uppercase transition ${
                  viewMode === "outfits"
                    ? "bg-white text-[#141026]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Shirt className="size-3.5" />
                {t("ui.fashion.tab_lookbook", "Outfits")} ({totalOutfitsCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setViewMode("stores");
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold uppercase transition ${
                  viewMode === "stores"
                    ? "bg-sky-400 text-[#141026]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Store className="size-3.5" />
                {t("ui.fashion.tab_stores", "Lojas no Mapa")} (
                {initialStoreLocations.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  router.push("/?auth=login");
                  return;
                }
                setBuilderOpen(true);
              }}
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-pink-500 px-4 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-lg transition hover:bg-pink-400"
            >
              <Plus className="size-4" />
              {t("ui.fashion.create_outfit", "Criar Outfit")}
            </button>
          </div>
        </div>

        <AdSlot slotKey="catalog_top" className="mb-6" />

        {feedback && (
          <div
            className={`mb-4 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              feedback.kind === "error"
                ? "border-red-400/40 bg-red-500/15 text-red-200"
                : feedback.kind === "info"
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                  : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {viewMode === "stores" ? (
          <StoresDirectoryPanel
            storeLocations={initialStoreLocations}
            approvedItems={approvedItems}
            storeMetas={initialMeta.stores}
          />
        ) : (
          <>
            {/* Filters Bar */}
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      hasUserInteractedRef.current = true;
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t(
                      "ui.fashion.search_placeholder",
                      "Buscar outfit, estilo, autor ou descrição..."
                    )}
                    className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={selectedCharacters.length === 0}
                    onClick={() => {
                      hasUserInteractedRef.current = true;
                      setSelectedCharacters([]);
                      setPage(1);
                    }}
                    className={`cursor-pointer rounded px-3 py-1.5 text-xs font-bold uppercase transition ${
                      selectedCharacters.length === 0
                        ? "bg-pink-500 text-white"
                        : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    {t("ui.fashion.all_characters", "Todos")}
                  </button>
                  {(["lucia", "jason", "unisex"] as const).map((code) => {
                    const active = selectedCharacters.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          hasUserInteractedRef.current = true;
                          setSelectedCharacters((prev) =>
                            toggleMultiFilterValue(prev, code)
                          );
                          setPage(1);
                        }}
                        className={`cursor-pointer rounded px-3 py-1.5 text-xs font-bold uppercase transition ${
                          active
                            ? "bg-pink-500 text-white ring-1 ring-pink-300/60"
                            : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>

                <select
                  value={sort}
                  onChange={(e) => {
                    hasUserInteractedRef.current = true;
                    setSort(e.target.value as "popular" | "recent");
                    setPage(1);
                  }}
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
                      aria-pressed={selectedStyles.length === 0}
                      onClick={() => {
                        hasUserInteractedRef.current = true;
                        setSelectedStyles([]);
                        setPage(1);
                      }}
                      className={`cursor-pointer rounded px-2.5 py-0.5 text-[11px] font-semibold transition ${
                        selectedStyles.length === 0
                          ? "bg-white/20 text-white"
                          : "bg-white/5 text-white/60 hover:text-white"
                      }`}
                    >
                      {t("ui.fashion.all_styles", "Todos os estilos")}
                    </button>
                    {availableStyles.map((tag) => {
                      const active = selectedStyles.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            hasUserInteractedRef.current = true;
                            setSelectedStyles((prev) =>
                              toggleMultiFilterValue(prev, tag)
                            );
                            setPage(1);
                          }}
                          className={`cursor-pointer rounded px-2.5 py-0.5 text-[11px] font-semibold uppercase transition ${
                            active
                              ? "bg-pink-500/35 text-pink-200 ring-1 ring-pink-400/50"
                              : "bg-white/5 text-white/65 hover:text-white"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </>
                )}

                <button
                  type="button"
                  aria-pressed={onlyWithNotes}
                  onClick={() => {
                    hasUserInteractedRef.current = true;
                    setOnlyWithNotes((prev) => !prev);
                  }}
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

                <ShareFilterLinkButton className="ml-auto rounded px-2.5 py-0.5 text-[11px]" />
              </div>
            </div>

            {/* Lookbook Grid (gtafits.com inspired: 4-col portrait visual cards, zero neighbor stretching) */}
            {filteredOutfits.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center">
                <p className="text-sm text-white/70">
                  {t(
                    "ui.fashion.empty_filtered",
                    "Nenhum outfit encontrado com os filtros atuais."
                  )}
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
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {filteredOutfits.map((outfit) => {
                  const title =
                    language === "en-US" && outfit.titleEn
                      ? outfit.titleEn
                      : outfit.titlePt;
                  const coverImage =
                    outfit.imageUrls?.[0] ?? outfit.coverImageUrl ?? null;
                  const hasPhoto = Boolean(coverImage && !failedCovers[coverImage]);
                  const isSaved = savedSlugSet.has(outfit.slug);
                  const isLiked = likedSlugSet.has(outfit.slug);
                  const hasNote = Boolean(
                    notesByKey[buildNoteScopeKey(noteScope, "outfit", outfit.slug)]
                  );
                  const routeHref =
                    outfit.storePinSlugs.length > 0
                      ? `/?routeSlugs=${encodeURIComponent(
                          outfit.storePinSlugs.join(",")
                        )}&routeLabel=${encodeURIComponent(title)}`
                      : "/";

                  return (
                    <article
                      key={outfit.slug}
                      onClick={() => handleSelectOutfit(outfit.slug)}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-white/15 bg-[#141026]/90 shadow-xl backdrop-blur-md transition hover:-translate-y-0.5 hover:border-pink-400/55"
                    >
                      {/* Portrait 4:5 Cover (object-top keeps character heads crisp) */}
                      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0c0918]">
                        {hasPhoto && coverImage ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={coverImage}
                            alt={title}
                            loading="lazy"
                            onError={() =>
                              setFailedCovers((prev) => ({
                                ...prev,
                                [coverImage]: true,
                              }))
                            }
                            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_top_right,rgba(236,72,153,0.22),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.16),transparent_55%)] p-5 text-center">
                            <div className="flex size-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-pink-300 shadow-inner">
                              <Shirt className="size-7" />
                            </div>
                            <span className="text-[11px] font-medium text-white/55">
                              {t("ui.fashion.no_photo_short", "Sem foto do jogo ainda")}
                            </span>
                            {canAdminEdit && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAdminEditTarget({ kind: "outfit", data: outfit });
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/20 px-3 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/35"
                              >
                                <Camera className="size-3" />
                                {t("ui.admin.add_photo_short", "Adicionar foto")}
                              </button>
                            )}
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#141026] via-[#141026]/55 to-transparent" />

                        {/* Top-Left Character & Verified */}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#141026] uppercase shadow"
                            style={{
                              backgroundColor: characterColor(outfit.characterCode),
                            }}
                          >
                            {outfit.characterCode}
                          </span>
                          {outfit.verified && (
                            <span
                              title="Verificado"
                              className="inline-flex size-5 items-center justify-center rounded-full bg-black/70 text-emerald-400 backdrop-blur-sm"
                            >
                              <BadgeCheck className="size-3.5" />
                            </span>
                          )}
                        </div>

                        {/* Top-Right Piece Bag Count + Video + Admin Edit */}
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          {outfit.videoUrl && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-black/75 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 backdrop-blur-md">
                              <Film className="size-2.5" />
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-[11px] font-bold text-white backdrop-blur-md">
                            <ShoppingBag className="size-3 text-pink-300" />
                            {outfit.itemsCount}
                          </span>
                          {canAdminEdit && (
                            <button
                              type="button"
                              title={t("ui.admin.edit_or_remove", "Editar / Remover")}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAdminEditTarget({ kind: "outfit", data: outfit });
                              }}
                              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/85 text-[#141026] shadow transition hover:bg-amber-400"
                            >
                              <Pencil className="size-3" />
                            </button>
                          )}
                        </div>

                        {/* Bottom Inside Photo: Price + Style */}
                        <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
                          <span className="rounded border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-200 backdrop-blur-md">
                            ${outfit.totalPriceUsd.toLocaleString("en-US")}
                          </span>
                          <span className="rounded border border-white/20 bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white/90 uppercase backdrop-blur-md">
                            {outfit.styleTag}
                          </span>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="flex flex-col gap-2 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="font-gta line-clamp-1 text-base font-extrabold tracking-wide text-white uppercase">
                            {title}
                          </h2>
                          <button
                            type="button"
                            aria-pressed={isLiked}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleVote(outfit.slug);
                            }}
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition ${
                              isLiked
                                ? "border-pink-400/60 bg-pink-500/25 text-pink-200"
                                : "border-white/15 bg-white/5 text-white/75 hover:text-pink-300"
                            }`}
                          >
                            <Heart
                              className={`size-3 ${isLiked ? "fill-current text-pink-400" : ""}`}
                            />
                            {outfit.votesCount}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-white/60">
                          <span className="truncate">
                            {outfit.authorUsername
                              ? `@${outfit.authorUsername}`
                              : "VC Guide"}
                            {" • "}
                            {outfit.storePinSlugs.length}{" "}
                            {t("ui.fashion.stores_unit", "loja(s)")}
                          </span>
                          <div className="flex items-center gap-1">
                            {hasNote && (
                              <span
                                title="Você tem uma anotação pessoal"
                                className="inline-flex size-5 items-center justify-center rounded border border-amber-400/35 bg-amber-500/15 text-amber-200"
                              >
                                <NotebookPen className="size-3" />
                              </span>
                            )}
                            <button
                              type="button"
                              aria-pressed={isSaved}
                              title={t("ui.common.save", "Salvar outfit")}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleToggleSave(outfit.slug);
                              }}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold transition ${
                                isSaved
                                  ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                                  : "border-white/15 bg-white/5 text-white/70 hover:text-white"
                              }`}
                            >
                              <Bookmark
                                className={`size-3 ${isSaved ? "fill-current" : ""}`}
                              />
                              {outfit.savesCount}
                            </button>
                          </div>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 border-t border-white/10 pt-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectOutfit(outfit.slug);
                            }}
                            className="flex-1 cursor-pointer rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/85 transition hover:bg-white/15"
                          >
                            {t("ui.fashion.view_pieces_stores", "Peças & Lojas")}
                          </button>

                          <Link
                            href={routeHref}
                            onClick={(e) => e.stopPropagation()}
                            title={t(
                              "ui.fashion.plot_shopping_route",
                              "Traçar rota de compras"
                            )}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/30"
                          >
                            <Route className="size-3.5" />
                            <span>GPS</span>
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="mt-6">
              <PaginationBar
                currentPage={page}
                totalPages={totalOutfitsPages}
                totalItems={totalOutfitsCount}
                pageSize={pageSize}
                pageSizeOptions={[12, 24, 48]}
                onPageChange={(nextPage) => {
                  hasUserInteractedRef.current = true;
                  setPage(nextPage);
                  scrollContainerRef.current?.scrollTo({
                    top: 0,
                    behavior: "smooth",
                  });
                }}
                onPageSizeChange={(nextSize) => {
                  hasUserInteractedRef.current = true;
                  setPageSize(nextSize);
                  setPage(1);
                }}
                itemLabel="outfits"
              />
            </div>

            <nav
              aria-label="Explorar outfits por personagem e estilo"
              className="mt-8 rounded-xl border border-white/10 bg-[#141026]/65 p-4"
            >
              <p className="font-gta mb-2.5 text-[11px] font-bold tracking-wider text-white/60 uppercase">
                Explorar catálogos diretos por personagem &amp; estilo
              </p>
              <div className="flex flex-wrap gap-1.5">
                {initialMeta.characters.map((ch) => (
                  <Link
                    key={ch.code}
                    href={`/outfits/personagem/${encodeURIComponent(ch.code)}`}
                    className="rounded border border-pink-400/25 bg-pink-500/10 px-2.5 py-1 text-[11px] font-semibold text-pink-200 transition hover:border-pink-300/60 hover:bg-pink-500/20"
                  >
                    {ch.labelPt}
                  </Link>
                ))}
                {availableStyles.map((tag) => (
                  <Link
                    key={tag}
                    href={`/outfits/estilo/${encodeURIComponent(tag)}`}
                    className="rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold uppercase text-white/75 transition hover:border-white/40 hover:text-white"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            </nav>
          </>
        )}
      </main>

      <OutfitDetailModal
        outfit={selectedOutfitSummary}
        detail={selectedDetail}
        loadingDetail={loadingSelectedDetail}
        isLiked={Boolean(selectedOutfitSummary && likedSlugSet.has(selectedOutfitSummary.slug))}
        isSaved={Boolean(selectedOutfitSummary && savedSlugSet.has(selectedOutfitSummary.slug))}
        canAdminEdit={canAdminEdit}
        characterColor={characterColor}
        slotLabel={slotLabel}
        onClose={() => handleSelectOutfit(null)}
        onToggleVote={(slug) => void handleToggleVote(slug)}
        onToggleSave={(slug) => void handleToggleSave(slug)}
        onAdminEdit={(targetOutfit) =>
          setAdminEditTarget({ kind: "outfit", data: targetOutfit })
        }
      />

      {isAuthenticated && (
        <OutfitBuilderModal
          open={builderOpen}
          meta={initialMeta}
          items={approvedItems}
          isStaffAutoApprove={isStaffAutoApprove}
          onClose={() => setBuilderOpen(false)}
          onCreated={(created) => {
            if (created.status === "approved") {
              handleSelectOutfit(created.slug);
            }
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
              queryClient.invalidateQueries({ queryKey: ["fashion-items-approved"] }),
              queryClient.invalidateQueries({ queryKey: ["my-outfits"] }),
            ]);
          }}
          onNotify={(kind, text) => setFeedback({ kind, text })}
        />
      )}

      <AdminEntityEditorModal
        target={adminEditTarget}
        isAuthenticated={isAuthenticated}
        onClose={() => setAdminEditTarget(null)}
        onSaved={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
            queryClient.invalidateQueries({ queryKey: ["fashion-items-approved"] }),
            queryClient.invalidateQueries({ queryKey: ["outfit-detail"] }),
          ]);
        }}
        onNotify={(kind, text) =>
          setFeedback({ kind: kind === "err" ? "error" : "success", text })
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4">
        <AdSlot slotKey="catalog_bottom" className="my-6" />
      </div>
      <GtaFooter />
    </div>
  );
}
