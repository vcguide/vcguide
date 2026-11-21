"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSafeJsonStorage } from "./safeStorage";

export type BasemapMode = "satellite";

export interface CustomPinPhotoOverride {
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  updatedAt: number;
}

interface MapStoreState {
  foundPinIds: number[];
  visibleCategories: Record<string, boolean>;
  customPinPhotos: Record<string, CustomPinPhotoOverride>;
  hideFound: boolean;
  onlyVideos: boolean;
  searchQuery: string;
  selectedPinSlug: string | null;
  activeBasemap: BasemapMode;
  sidebarOpen: boolean;
  hasHydrated: boolean;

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
  setCategoryVisible: (slug: string, visible: boolean) => void;
  setAllCategoriesVisible: (slugs: string[], visible: boolean) => void;
  setHideFound: (value: boolean) => void;
  setOnlyVideos: (value: boolean) => void;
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
      hideFound: false,
      onlyVideos: false,
      searchQuery: "",
      selectedPinSlug: null,
      activeBasemap: "satellite",
      sidebarOpen: true,
      hasHydrated: false,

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

      setHideFound: (value) => set({ hideFound: value }),
      setOnlyVideos: (value) => set({ onlyVideos: value }),
      setSearchQuery: (query) => set({ searchQuery: query }),
      setSelectedPinSlug: (slug) => set({ selectedPinSlug: slug }),
      setActiveBasemap: (mode) => set({ activeBasemap: mode }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
    }),
    {
      name: "gta6maps-map-progress-v3",
      storage: getSafeJsonStorage(),
      partialize: (state) => ({
        foundPinIds: state.foundPinIds,
        visibleCategories: state.visibleCategories,
        customPinPhotos: state.customPinPhotos,
        hideFound: state.hideFound,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
