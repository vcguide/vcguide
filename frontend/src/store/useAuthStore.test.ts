import { beforeEach, describe, expect, it } from "vitest";
import type { LoginResponseDto } from "@/types/config";
import { useAuthStore } from "./useAuthStore";

describe("useAuthStore", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  const sampleLogin: LoginResponseDto = {
    token: "jwt-sample-token",
    expiresAt: Date.now() + 3_600_000,
    user: {
      id: 7,
      username: "LuciaCaminos",
      displayName: "Lucia",
      email: "lucia@gta6maps.com.br",
      plan: "vip",
      status: "active",
      preferredLanguage: "pt-BR",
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

  it("stores session tokens/roles, updates user metadata, toggles syncMode, and clears session", () => {
    const store = useAuthStore.getState();
    expect(store.token).toBeNull();

    store.setSession(sampleLogin, "synced");
    let state = useAuthStore.getState();
    expect(state.token).toBe("jwt-sample-token");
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

    store.clearSession();
    state = useAuthStore.getState();
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
    expect(state.role).toBeNull();
  });
});
