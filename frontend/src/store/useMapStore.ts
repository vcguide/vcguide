"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSafeJsonStorage } from "./safeStorage";

export type BasemapMode = "satellite";
export type PinFilterMode = "all" | "trackable" | "places";

export interface CustomPinPhotoOverride {
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  updatedAt: number;
}

export interface CustomMapNote {
  id: string;
  title: string;
  note: string;
  x: number;
  y: number;
  createdAt: number;
}

export interface MapBackupPayload {
  version: number;
  exportedAt: number;
  foundPinIds: number[];
  customPinPhotos: Record<string, CustomPinPhotoOverride>;
  customNotes: CustomMapNote[];
}

interface MapStoreState {
  foundPinIds: number[];
  visibleCategories: Record<string, boolean>;
  customPinPhotos: Record<string, CustomPinPhotoOverride>;
  customNotes: CustomMapNote[];
  hideFound: boolean;
  onlyVideos: boolean;
  pinFilterMode: PinFilterMode;
  clusterPins: boolean;
  selectedNeighborhoodSlug: string | null;
  searchQuery: string;
  selectedPinSlug: string | null;
  activeBasemap: BasemapMode;
  sidebarOpen: boolean;
  hasHydrated: boolean;
  searchExcludedCategories: string[];

  setHasHydrated: (hydrated: boolean) => void;
  ensureCategoryDefaults: (
    categories: Array<{ slug: string; defaultVisible: boolean }>
  ) => void;
  toggleFoundPinLocal: (pinId: number) => boolean;
  setFoundPinIds: (pinIds: number[]) => void;
  setCustomPinPhoto: (
    slug: string,
    kind: "game" | "real",
    url: string | null
  ) => void;
  addCustomNote: (input: {
    title: string;
    note: string;
    x: number;
    y: number;
  }) => CustomMapNote;
  removeCustomNote: (id: string) => void;
  exportBackup: () => MapBackupPayload;
  importBackup: (payload: Partial<MapBackupPayload>) => number;
  setCategoryVisible: (slug: string, visible: boolean) => void;
  setAllCategoriesVisible: (slugs: string[], visible: boolean) => void;
  toggleSearchCategoryExcluded: (slug: string) => void;
  setAllSearchCategoriesEnabled: (slugs: string[], enabled: boolean) => void;
  setHideFound: (value: boolean) => void;
  setOnlyVideos: (value: boolean) => void;
  setPinFilterMode: (mode: PinFilterMode) => void;
  setClusterPins: (value: boolean) => void;
  setSelectedNeighborhoodSlug: (slug: string | null) => void;
  setSearchQuery: (query: string) => void;
  setSelectedPinSlug: (slug: string | null) => void;
  setActiveBasemap: (mode: BasemapMode) => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useMapStore = create<MapStoreState>()(
  persist(
    (set, get) => ({
      foundPinIds: [],
      visibleCategories: {},
      customPinPhotos: {},
      customNotes: [],
      hideFound: false,
      onlyVideos: false,
      pinFilterMode: "all",
      clusterPins: true,
      selectedNeighborhoodSlug: null,
      searchQuery: "",
      selectedPinSlug: null,
      activeBasemap: "satellite",
      sidebarOpen: true,
      hasHydrated: false,
      searchExcludedCategories: [],

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

      ensureCategoryDefaults: (categories) => {
        const current = get().visibleCategories;
        let changed = false;
        const next = { ...current };
        for (const cat of categories) {
          if (next[cat.slug] === undefined) {
            next[cat.slug] = cat.defaultVisible;
            changed = true;
          }
        }
        if (changed) {
          set({ visibleCategories: next });
        }
      },

      toggleFoundPinLocal: (pinId) => {
        const current = get().foundPinIds;
        const exists = current.includes(pinId);
        const next = exists
          ? current.filter((id) => id !== pinId)
          : [...current, pinId].sort((a, b) => a - b);
        set({ foundPinIds: next });
        return !exists;
      },

      setFoundPinIds: (pinIds) =>
        set({
          foundPinIds: [...new Set(pinIds)].sort((a, b) => a - b),
        }),

      setCustomPinPhoto: (slug, kind, url) =>
        set((state) => {
          const prev = state.customPinPhotos[slug] ?? { updatedAt: Date.now() };
          return {
            customPinPhotos: {
              ...state.customPinPhotos,
              [slug]: {
                ...prev,
                ...(kind === "game"
                  ? { gamePhotoUrl: url }
                  : { realPhotoUrl: url }),
                updatedAt: Date.now(),
              },
            },
          };
        }),

      addCustomNote: (input) => {
        const entry: CustomMapNote = {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: input.title.trim() || "Marcador Pessoal",
          note: input.note.trim(),
          x: Math.round(input.x),
          y: Math.round(input.y),
          createdAt: Date.now(),
        };
        set((state) => ({
          customNotes: [...state.customNotes, entry],
        }));
        return entry;
      },

      removeCustomNote: (id) =>
        set((state) => ({
          customNotes: state.customNotes.filter((n) => n.id !== id),
        })),

      exportBackup: () => {
        const state = get();
        return {
          version: 1,
          exportedAt: Date.now(),
          foundPinIds: state.foundPinIds,
          customPinPhotos: state.customPinPhotos,
          customNotes: state.customNotes,
        };
      },

      importBackup: (payload) => {
        const current = get();
        const incomingIds = Array.isArray(payload.foundPinIds)
          ? payload.foundPinIds.filter(
              (n): n is number => Number.isInteger(n) && n > 0
            )
          : [];
        const mergedIds = [
          ...new Set([...current.foundPinIds, ...incomingIds]),
        ].sort((a, b) => a - b);

        const mergedPhotos = {
          ...current.customPinPhotos,
          ...(payload.customPinPhotos ?? {}),
        };

        const existingNoteIds = new Set(current.customNotes.map((n) => n.id));
        const incomingNotes = Array.isArray(payload.customNotes)
          ? payload.customNotes.filter((n) => !existingNoteIds.has(n.id))
          : [];

        set({
          foundPinIds: mergedIds,
          customPinPhotos: mergedPhotos,
          customNotes: [...current.customNotes, ...incomingNotes],
        });

        return mergedIds.length;
      },

      setCategoryVisible: (slug, visible) =>
        set((state) => ({
          visibleCategories: { ...state.visibleCategories, [slug]: visible },
        })),

      setAllCategoriesVisible: (slugs, visible) =>
        set((state) => {
          const next = { ...state.visibleCategories };
          for (const slug of slugs) {
            next[slug] = visible;
          }
          return { visibleCategories: next };
        }),

      toggleSearchCategoryExcluded: (slug) =>
        set((state) => {
          const exists = state.searchExcludedCategories.includes(slug);
          return {
            searchExcludedCategories: exists
              ? state.searchExcludedCategories.filter((s) => s !== slug)
              : [...state.searchExcludedCategories, slug],
          };
        }),

      setAllSearchCategoriesEnabled: (slugs, enabled) =>
        set((state) => {
          const targetSet = new Set(slugs);
          if (enabled) {
            return {
              searchExcludedCategories: state.searchExcludedCategories.filter(
                (s) => !targetSet.has(s)
              ),
            };
          }
          const next = new Set(state.searchExcludedCategories);
          for (const s of slugs) {
            next.add(s);
          }
          return { searchExcludedCategories: [...next] };
        }),

      setHideFound: (value) => set({ hideFound: value }),
      setOnlyVideos: (value) => set({ onlyVideos: value }),
      setPinFilterMode: (mode) => set({ pinFilterMode: mode }),
      setClusterPins: (value) => set({ clusterPins: value }),
      setSelectedNeighborhoodSlug: (slug) =>
        set({ selectedNeighborhoodSlug: slug }),
      setSearchQuery: (query) =>
        set((state) => ({
          searchQuery: query,
          searchExcludedCategories: query.trim()
            ? state.searchExcludedCategories
            : [],
        })),
      setSelectedPinSlug: (slug) => set({ selectedPinSlug: slug }),
      setActiveBasemap: (mode) => set({ activeBasemap: mode }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
    }),
    {
      name: "gta6maps-map-progress-v3",
      version: 2,
      migrate: (persistedState, version) => {
        const state = (persistedState as Record<string, unknown>) ?? {};
        if (version < 2) {
          return { ...state, clusterPins: true };
        }
        return state;
      },
      storage: getSafeJsonStorage(),
      partialize: (state) => ({
        foundPinIds: state.foundPinIds,
        visibleCategories: state.visibleCategories,
        customPinPhotos: state.customPinPhotos,
        customNotes: state.customNotes,
        hideFound: state.hideFound,
        pinFilterMode: state.pinFilterMode,
        clusterPins: state.clusterPins,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
