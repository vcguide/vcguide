"use client";

import { create } from "zustand";
import type { AuthRoleDto, AuthUserDto, LoginResponseDto } from "@/types/config";

export type SyncPreferenceMode = "local_only" | "synced";

export const LEGACY_AUTH_STORAGE_KEY = "gta6maps-auth-v1";
export const AUTH_BROADCAST_CHANNEL = "vcguide-auth";

export type AuthBroadcastMessage = { type: "login" } | { type: "logout" };

export function purgeLegacyAuthStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
  } catch {
    /* Ignore storage access restrictions */
  }
  try {
    window.sessionStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
  } catch {
    /* Ignore storage access restrictions */
  }
}

export function broadcastAuthEvent(event: AuthBroadcastMessage): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
    channel.postMessage(event);
    channel.close();
  } catch {
    /* Ignore BroadcastChannel errors in restricted browsers */
  }
}

interface AuthStoreState {
  isAuthenticated: boolean;
  expiresAt: number | null;
  user: AuthUserDto | null;
  role: AuthRoleDto | null;
  syncMode: SyncPreferenceMode;
  lastSyncedAt: number | null;
  hasHydrated: boolean;

  setHasHydrated: (hydrated: boolean) => void;
  setSession: (
    login: LoginResponseDto,
    syncMode?: SyncPreferenceMode,
    options?: { broadcast?: boolean }
  ) => void;
  setUser: (user: AuthUserDto) => void;
  setSyncMode: (mode: SyncPreferenceMode, syncedAt?: number | null) => void;
  clearSession: (options?: { broadcast?: boolean }) => void;
}

/**
 * Pure in-memory authentication state (zero JWT/tokens stored in Web Storage
 * or JS-readable cookies). Real session credentials stay inside `__Host-vcg_session` HttpOnly cookie.
 */
export const useAuthStore = create<AuthStoreState>()((set) => ({
  isAuthenticated: false,
  expiresAt: null,
  user: null,
  role: null,
  syncMode: "local_only",
  lastSyncedAt: null,
  hasHydrated: false,

  setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

  setSession: (login, syncMode = "local_only", options) => {
    set({
      isAuthenticated: true,
      expiresAt: login.expiresAt ?? login.session?.expiresAt ?? null,
      user: login.user,
      role: login.role ?? login.user.role ?? null,
      syncMode,
      hasHydrated: true,
    });
    if (options?.broadcast !== false) {
      broadcastAuthEvent({ type: "login" });
    }
  },

  setUser: (user) =>
    set((state) => {
      const nextRole = user.role ?? state.role;
      const preservedPermissions =
        nextRole?.permissions && nextRole.permissions.length > 0
          ? nextRole.permissions
          : state.role?.permissions;
      return {
        isAuthenticated: true,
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

  clearSession: (options) => {
    set({
      isAuthenticated: false,
      expiresAt: null,
      user: null,
      role: null,
      syncMode: "local_only",
      lastSyncedAt: null,
    });
    if (options?.broadcast !== false) {
      broadcastAuthEvent({ type: "logout" });
    }
  },
}));
