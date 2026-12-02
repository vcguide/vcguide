"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  ProgressDomainType,
  ProgressEntryDto,
  SaveSlotDto,
} from "@/types/config";
import { getSafeJsonStorage } from "./safeStorage";

export function makeProgressEntryKey(
  domainType: ProgressDomainType,
  itemSlug: string
): string {
  return `${domainType}:${itemSlug}`;
}

interface ProgressStoreState {
  activeSaveSlotId: number | null;
  saveSlots: SaveSlotDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  showSpoilers: boolean;
  hasHydrated: boolean;

  setHasHydrated: (hydrated: boolean) => void;
  setShowSpoilers: (show: boolean) => void;
  setActiveSaveSlotId: (slotId: number | null) => void;
  setSaveSlots: (slots: SaveSlotDto[]) => void;
  replaceServerEntries: (entries: ProgressEntryDto[]) => void;
  toggleLocalEntry: (
    domainType: ProgressDomainType,
    itemSlug: string,
    targetCount?: number
  ) => ProgressEntryDto;
  setLocalEntryCount: (
    domainType: ProgressDomainType,
    itemSlug: string,
    completedCount: number,
    targetCount: number
  ) => ProgressEntryDto;
}

export const useProgressStore = create<ProgressStoreState>()(
  persist(
    (set, get) => ({
      activeSaveSlotId: null,
      saveSlots: [],
      entriesByKey: {},
      showSpoilers: false,
      hasHydrated: false,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      setShowSpoilers: (show) => set({ showSpoilers: show }),
      setActiveSaveSlotId: (slotId) => set({ activeSaveSlotId: slotId }),
      setSaveSlots: (slots) => set({ saveSlots: slots }),

      replaceServerEntries: (entries) => {
        const next: Record<string, ProgressEntryDto> = {};
        for (const entry of entries) {
          next[makeProgressEntryKey(entry.domainType, entry.itemSlug)] = entry;
        }
        set({ entriesByKey: next });
      },

      toggleLocalEntry: (domainType, itemSlug, targetCount = 1) => {
        const key = makeProgressEntryKey(domainType, itemSlug);
        const existing = get().entriesByKey[key];
        const nextCompleted = !(existing?.completed ?? false);
        const nextEntry: ProgressEntryDto = {
          domainType,
          itemSlug,
          completed: nextCompleted,
          completedCount: nextCompleted ? Math.max(1, targetCount) : 0,
          metadata: existing?.metadata ?? {},
          updatedAt: Date.now(),
        };
        set((state) => ({
          entriesByKey: {
            ...state.entriesByKey,
            [key]: nextEntry,
          },
        }));
        return nextEntry;
      },

      setLocalEntryCount: (
        domainType,
        itemSlug,
        completedCount,
        targetCount
      ) => {
        const key = makeProgressEntryKey(domainType, itemSlug);
        const clamped = Math.max(
          0,
          Math.min(Math.max(1, targetCount), Math.round(completedCount))
        );
        const existing = get().entriesByKey[key];
        const nextEntry: ProgressEntryDto = {
          domainType,
          itemSlug,
          completedCount: clamped,
          completed: clamped >= Math.max(1, targetCount),
          metadata: existing?.metadata ?? {},
          updatedAt: Date.now(),
        };
        set((state) => ({
          entriesByKey: {
            ...state.entriesByKey,
            [key]: nextEntry,
          },
        }));
        return nextEntry;
      },
    }),
    {
      name: "gta6maps-progress-hub-v1",
      storage: getSafeJsonStorage(),
      partialize: (state) => ({
        activeSaveSlotId: state.activeSaveSlotId,
        entriesByKey: state.entriesByKey,
        showSpoilers: state.showSpoilers,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
