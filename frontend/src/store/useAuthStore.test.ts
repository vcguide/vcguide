import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LoginResponseDto } from "@/types/config";
import {
  LEGACY_AUTH_STORAGE_KEY,
  purgeLegacyAuthStorage,
  useAuthStore,
} from "./useAuthStore";

describe("useAuthStore (Zero-Token In-Memory Auth)", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession({ broadcast: false });
  });

  const sampleLogin: LoginResponseDto = {
    expiresAt: Date.now() + 3_600_000,
    user: {
      id: 7,
      username: "LuciaCaminos",
      displayName: "Lucia",
      email: "lucia@vcguide.com.br",
      plan: "vip",
      status: "active",
      preferredLanguage: "pt-BR",
      emailVerified: true,
      emailVerifiedAt: Date.now(),
      lastLogin: Date.now(),
      role: {
        id: 5,
        code: "vip",
        namePt: "VIP",
        prefix: "[VIP]",
        colorHex: "#f59e0b",
        weight: 25,
        permissions: ["pins:submit", "tips:submit"],
      },
    },
    permissions: ["pins:submit", "tips:submit"],
  };

  it("stores zero tokens in state/storage, updates user metadata, toggles syncMode, and clears session", () => {
    const store = useAuthStore.getState();
    expect(store.isAuthenticated).toBe(false);
    expect("token" in store).toBe(false);

    store.setSession(sampleLogin, "synced", { broadcast: false });
    let state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect("token" in state).toBe(false);
    expect(state.user?.username).toBe("LuciaCaminos");
    expect(state.role?.code).toBe("vip");
    expect(state.syncMode).toBe("synced");

    store.setUser({
      ...sampleLogin.user,
      displayName: "Lucia Vice",
    });
    state = useAuthStore.getState();
    expect(state.user?.displayName).toBe("Lucia Vice");
    expect(state.role?.code).toBe("vip");

    store.setSyncMode("local_only");
    state = useAuthStore.getState();
    expect(state.syncMode).toBe("local_only");
    expect(state.lastSyncedAt).toBeNull();

    store.clearSession({ broadcast: false });
    state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.role).toBeNull();
  });

  it("purges legacy localStorage and sessionStorage auth tokens", () => {
    const removeLocal = vi.fn();
    const removeSession = vi.fn();
    vi.stubGlobal("window", {
      localStorage: { removeItem: removeLocal },
      sessionStorage: { removeItem: removeSession },
    });

    purgeLegacyAuthStorage();

    expect(removeLocal).toHaveBeenCalledWith(LEGACY_AUTH_STORAGE_KEY);
    expect(removeSession).toHaveBeenCalledWith(LEGACY_AUTH_STORAGE_KEY);
    vi.unstubAllGlobals();
  });
});
