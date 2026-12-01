import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authApi, checklistApi } from "@/services/api/clients";

const hookState: unknown[] = [];
let hookCursor = 0;

function resetHooks() {
  hookState.length = 0;
  hookCursor = 0;
}

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    default: actual,
    useState: (initial: unknown) => {
      const idx = hookCursor++;
      if (!(idx in hookState)) {
        hookState[idx] =
          typeof initial === "function" ? (initial as () => unknown)() : initial;
      }
      const setter = (next: unknown) => {
        hookState[idx] =
          typeof next === "function"
            ? (next as (prev: unknown) => unknown)(hookState[idx])
            : next;
      };
      return [hookState[idx], setter];
    },
  };
});

const mockSetSession = vi.fn();

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: (
    selector: (s: { setSession: typeof mockSetSession }) => unknown
  ) => selector({ setSession: mockSetSession }),
}));

vi.mock("@/context/TranslationContext", () => ({
  useTranslation: () => ({
    language: "pt-BR",
    t: (_key: string, fallback?: string) => fallback ?? _key,
  }),
}));

vi.mock("@/services/analytics/TelemetryClient", () => ({
  telemetry: {
    setBearerToken: vi.fn(),
    track: vi.fn(),
    flush: vi.fn(),
  },
}));

vi.mock("@/services/api/clients", () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
  },
  checklistApi: {
    getChecklist: vi.fn(),
  },
}));

interface ElementLike {
  type?: unknown;
  props?: Record<string, unknown>;
}

function collectElements(node: unknown, out: ElementLike[] = []): ElementLike[] {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectElements(item, out);
    return out;
  }
  const el = node as ElementLike;
  if ("props" in el) {
    out.push(el);
    if (el.props?.children !== undefined) {
      collectElements(el.props.children, out);
    }
  }
  return out;
}

describe("AuthModal password visibility and 2x confirmation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetHooks();
  });

  async function renderAuthModal(
    props: React.ComponentProps<typeof import("./AuthModal").AuthModal>
  ) {
    const { AuthModal } = await import("./AuthModal");
    hookCursor = 0;
    const tree = AuthModal(props);
    return collectElements(tree);
  }

  it("toggles password visibility during login without confirmation input", async () => {
    const baseProps = {
      open: true,
      initialTab: "login" as const,
      onClose: vi.fn(),
      onAuthenticated: vi.fn(),
    };

    let elements = await renderAuthModal(baseProps);
    const pwdInput = elements.find((el) => el.props?.id === "auth-password-input");
    const confirmInput = elements.find(
      (el) => el.props?.id === "auth-confirm-password-input"
    );
    const toggleBtn = elements.find(
      (el) => el.props?.["aria-label"] === "Mostrar senha"
    );

    expect(pwdInput?.props?.type).toBe("password");
    expect(confirmInput).toBeUndefined();
    expect(toggleBtn).toBeDefined();

    (toggleBtn?.props?.onClick as () => void)();
    elements = await renderAuthModal(baseProps);
    const revealedInput = elements.find(
      (el) => el.props?.id === "auth-password-input"
    );
    expect(revealedInput?.props?.type).toBe("text");
  });

  it("requires 2x matching password in register tab and sends passwordConfirmation when matched", async () => {
    const onAuthenticated = vi.fn();
    const baseProps = {
      open: true,
      initialTab: "register" as const,
      onClose: vi.fn(),
      onAuthenticated,
    };

    let elements = await renderAuthModal(baseProps);
    const usernameInput = elements.find(
      (el) => el.props?.id === "auth-register-username"
    );
    const emailInput = elements.find(
      (el) => el.props?.id === "auth-register-email"
    );
    const pwdInput = elements.find((el) => el.props?.id === "auth-password-input");
    const confirmInput = elements.find(
      (el) => el.props?.id === "auth-confirm-password-input"
    );
    const toggles = elements.filter(
      (el) => el.props?.["aria-label"] === "Mostrar senha"
    );

    expect(confirmInput).toBeDefined();
    expect(toggles).toHaveLength(2);
    expect(confirmInput?.props?.type).toBe("password");

    // Toggle confirmation eye visibility independently
    (toggles[1]?.props?.onClick as () => void)();
    elements = await renderAuthModal(baseProps);
    expect(
      elements.find((el) => el.props?.id === "auth-confirm-password-input")?.props
        ?.type
    ).toBe("text");
    expect(
      elements.find((el) => el.props?.id === "auth-password-input")?.props?.type
    ).toBe("password");

    // Enter mismatched passwords and attempt submit
    (usernameInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "lucia_vc" },
    });
    (emailInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "lucia@vcguide.com" },
    });
    (pwdInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "ViceCity2026!" },
    });
    (confirmInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "WrongPassword!" },
    });

    elements = await renderAuthModal(baseProps);
    const formMismatch = elements.find((el) => el.type === "form");
    await (formMismatch?.props?.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: vi.fn(),
    });
    expect(authApi.register).not.toHaveBeenCalled();

    // Fix confirmation to match primary password and submit
    const currentConfirm = elements.find(
      (el) => el.props?.id === "auth-confirm-password-input"
    );
    (currentConfirm?.props?.onChange as (e: { target: { value: string } }) => void)(
      {
        target: { value: "ViceCity2026!" },
      }
    );

    vi.mocked(authApi.register).mockResolvedValueOnce({
      id: 1,
      username: "lucia_vc",
      displayName: null,
      email: "lucia@vcguide.com",
      plan: "free",
      status: "active",
      preferredLanguage: "pt-BR",
      lastLogin: Date.now(),
    });
    vi.mocked(authApi.login).mockResolvedValueOnce({
      token: "jwt-token",
      expiresAt: Date.now() + 60_000,
      user: {
        id: 1,
        username: "lucia_vc",
        displayName: null,
        email: "lucia@vcguide.com",
        plan: "free",
        status: "active",
        preferredLanguage: "pt-BR",
        lastLogin: Date.now(),
      },
      permissions: [],
    });
    vi.mocked(checklistApi.getChecklist).mockResolvedValueOnce({
      pinIds: [],
      updatedAt: Date.now(),
    });

    elements = await renderAuthModal(baseProps);
    const formMatch = elements.find((el) => el.type === "form");
    await (formMatch?.props?.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: vi.fn(),
    });

    expect(authApi.register).toHaveBeenCalledWith(
      expect.objectContaining({
        username: "lucia_vc",
        email: "lucia@vcguide.com",
        password: "ViceCity2026!",
        passwordConfirmation: "ViceCity2026!",
      }),
      "pt-BR"
    );
    expect(onAuthenticated).toHaveBeenCalledTimes(1);
  });
});
