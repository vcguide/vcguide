"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { personalNoteApi } from "@/services/api/clients";
import type {
  PersonalNoteDto,
  PersonalNoteTargetType,
} from "@/types/config";
import { getSafeJsonStorage } from "./safeStorage";

export function getNoteScope(userId?: number | null): string {
  return typeof userId === "number" && userId > 0 ? `user:${userId}` : "guest";
}

export function buildNoteScopeKey(
  scope: string,
  targetType: PersonalNoteTargetType,
  targetSlug: string
): string {
  return `${scope}:${targetType}:${targetSlug}`;
}

export interface StoredPersonalNote {
  id: number | null;
  targetType: PersonalNoteTargetType;
  targetSlug: string;
  targetTitle: string | null;
  content: string;
  createdAt: number;
  updatedAt: number;
}

interface PersonalNotesState {
  notesByKey: Record<string, StoredPersonalNote>;
  hydratedScopes: Record<string, boolean>;
  isHydrating: boolean;

  hydrateFromCloud: (
    token: string | undefined,
    userId: number,
    force?: boolean
  ) => Promise<void>;
  saveNote: (params: {
    scope: string;
    targetType: PersonalNoteTargetType;
    targetSlug: string;
    targetTitle?: string | null;
    content: string;
    isAuthenticated?: boolean;
    token?: string | null;
  }) => Promise<StoredPersonalNote | null>;
  deleteNote: (params: {
    scope: string;
    targetType: PersonalNoteTargetType;
    targetSlug: string;
    isAuthenticated?: boolean;
    token?: string | null;
  }) => Promise<void>;
  getNote: (
    scope: string,
    targetType: PersonalNoteTargetType,
    targetSlug: string
  ) => StoredPersonalNote | null;
  listNotesForScope: (
    scope: string,
    targetType?: PersonalNoteTargetType | "all"
  ) => StoredPersonalNote[];
}

function fromCloudDto(dto: PersonalNoteDto): StoredPersonalNote {
  return {
    id: dto.id,
    targetType: dto.targetType,
    targetSlug: dto.targetSlug,
    targetTitle: dto.targetTitle,
    content: dto.content,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

export const usePersonalNotesStore = create<PersonalNotesState>()(
  persist(
    (set, get) => ({
      notesByKey: {},
      hydratedScopes: {},
      isHydrating: false,

      hydrateFromCloud: async (token, userId, force = false) => {
        const scope = getNoteScope(userId);
        if (!userId || (!force && get().hydratedScopes[scope])) {
          return;
        }
        set({ isHydrating: true });
        try {
          const rows = await personalNoteApi.listNotes(token);
          set((state) => {
            const nextNotes: Record<string, StoredPersonalNote> = {};
            for (const [k, v] of Object.entries(state.notesByKey)) {
              if (!k.startsWith(`${scope}:`)) {
                nextNotes[k] = v;
              }
            }
            for (const row of rows) {
              const key = buildNoteScopeKey(
                scope,
                row.targetType,
                row.targetSlug
              );
              nextNotes[key] = fromCloudDto(row);
            }
            return {
              notesByKey: nextNotes,
              hydratedScopes: { ...state.hydratedScopes, [scope]: true },
              isHydrating: false,
            };
          });
        } catch {
          set({ isHydrating: false });
        }
      },

      saveNote: async ({
        scope,
        targetType,
        targetSlug,
        targetTitle = null,
        content,
        isAuthenticated,
        token,
      }) => {
        const trimmed = content.trim();
        if (!trimmed) {
          await get().deleteNote({
            scope,
            targetType,
            targetSlug,
            isAuthenticated,
            token,
          });
          return null;
        }

        const key = buildNoteScopeKey(scope, targetType, targetSlug);
        const previous = get().notesByKey[key];
        const now = Date.now();
        const optimistic: StoredPersonalNote = {
          id: previous?.id ?? null,
          targetType,
          targetSlug,
          targetTitle: targetTitle ?? previous?.targetTitle ?? null,
          content: trimmed,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        };

        set((state) => ({
          notesByKey: {
            ...state.notesByKey,
            [key]: optimistic,
          },
        }));

        if (isAuthenticated || token) {
          try {
            const saved = await personalNoteApi.upsertNote(
              targetType,
              targetSlug,
              {
                content: trimmed,
                targetTitle: targetTitle ?? previous?.targetTitle ?? null,
              },
              token ?? undefined
            );
            const authoritative = fromCloudDto(saved);
            set((state) => ({
              notesByKey: {
                ...state.notesByKey,
                [key]: authoritative,
              },
            }));
            return authoritative;
          } catch (error) {
            set((state) => {
              const reverted = { ...state.notesByKey };
              if (previous) {
                reverted[key] = previous;
              } else {
                delete reverted[key];
              }
              return { notesByKey: reverted };
            });
            throw error;
          }
        }

        return optimistic;
      },

      deleteNote: async ({
        scope,
        targetType,
        targetSlug,
        isAuthenticated,
        token,
      }) => {
        const key = buildNoteScopeKey(scope, targetType, targetSlug);
        const previous = get().notesByKey[key];

        set((state) => {
          const next = { ...state.notesByKey };
          delete next[key];
          return { notesByKey: next };
        });

        if (isAuthenticated || token) {
          try {
            await personalNoteApi.deleteNote(
              targetType,
              targetSlug,
              token ?? undefined
            );
          } catch (error) {
            if (previous) {
              set((state) => ({
                notesByKey: {
                  ...state.notesByKey,
                  [key]: previous,
                },
              }));
            }
            throw error;
          }
        }
      },

      getNote: (scope, targetType, targetSlug) => {
        const key = buildNoteScopeKey(scope, targetType, targetSlug);
        return get().notesByKey[key] ?? null;
      },

      listNotesForScope: (scope, targetType = "all") => {
        const prefix = `${scope}:`;
        return Object.entries(get().notesByKey)
          .filter(([key, note]) => {
            if (!key.startsWith(prefix)) return false;
            if (targetType !== "all" && note.targetType !== targetType) {
              return false;
            }
            return true;
          })
          .map(([, note]) => note)
          .sort((a, b) => b.updatedAt - a.updatedAt);
      },
    }),
    {
      name: "vcguide-personal-notes-v1",
      storage: getSafeJsonStorage(),
      partialize: (state) => ({
        notesByKey: state.notesByKey,
      }),
    }
  )
);
