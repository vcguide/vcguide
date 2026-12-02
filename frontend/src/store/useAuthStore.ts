"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthRoleDto, AuthUserDto, LoginResponseDto } from "@/types/config";
import { getSafeJsonStorage } from "./safeStorage";

export type SyncPreferenceMode = "local_only" | "synced";

interface AuthStoreState {
  token: string | null;
  expiresAt: number | null;
  user: AuthUserDto | null;
  role: AuthRoleDto | null;
  syncMode: SyncPreferenceMode;
  lastSyncedAt: number | null;
  hasHydrated: boolean;

  setHasHydrated: (hydrated: boolean) => void;
  setSession: (
    login: LoginResponseDto,
    syncMode?: SyncPreferenceMode
  ) => void;
  setUser: (user: AuthUserDto) => void;
  setSyncMode: (mode: SyncPreferenceMode, syncedAt?: number | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthStoreState>()(
  persist(
    (set) => ({
      token: null,
      expiresAt: null,
      user: null,
      role: null,
      syncMode: "local_only",
      lastSyncedAt: null,
      hasHydrated: false,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

      setSession: (login, syncMode = "local_only") =>
        set({
          token: login.token,
          expiresAt: login.expiresAt ?? login.session?.expiresAt ?? null,
          user: login.user,
          role: login.role ?? login.user.role ?? null,
          syncMode,
        }),

      setUser: (user) =>
        set((state) => {
          const nextRole = user.role ?? state.role;
          const preservedPermissions =
            nextRole?.permissions && nextRole.permissions.length > 0
              ? nextRole.permissions
              : state.role?.permissions;
          return {
            user,
            role: nextRole
              ? {
                  ...nextRole,
                  ...(preservedPermissions
                    ? { permissions: preservedPermissions }
                    : {}),
                }
              : null,
          };
        }),

      setSyncMode: (mode, syncedAt = Date.now()) =>
        set({
          syncMode: mode,
          lastSyncedAt: mode === "synced" ? syncedAt : null,
        }),

      clearSession: () =>
        set({
          token: null,
          expiresAt: null,
          user: null,
          role: null,
          syncMode: "local_only",
          lastSyncedAt: null,
        }),
    }),
    {
      name: "gta6maps-auth-v1",
      storage: getSafeJsonStorage(),
      partialize: (state) => ({
        token: state.token,
        expiresAt: state.expiresAt,
        user: state.user,
        role: state.role,
        syncMode: state.syncMode,
        lastSyncedAt: state.lastSyncedAt,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          if (state.expiresAt && state.expiresAt <= Date.now()) {
            state.clearSession();
          }
          state.setHasHydrated(true);
        }
      },
    }
  )
);
