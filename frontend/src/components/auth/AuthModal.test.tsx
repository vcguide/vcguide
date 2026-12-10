import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authApi, checklistApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";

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
    useEffect: vi.fn(),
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
    t: (_key: string, fallback?: string, params?: Record<string, string | number>) => {
      let msg = fallback ?? _key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          msg = msg.replaceAll(`{${k}}`, String(v));
        }
      }
      return msg;
    },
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
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    requestAccountRecovery: vi.fn(),
    confirmAccountRecovery: vi.fn(),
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

describe("AuthModal flows (login, register -> 6-digit verify, forgot password, account recovery)", () => {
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

  it("requires 2x matching password on register, opens 6-digit verification view, and authenticates on verify", async () => {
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

    (toggles[1]?.props?.onClick as () => void)();
    elements = await renderAuthModal(baseProps);
    expect(
      elements.find((el) => el.props?.id === "auth-confirm-password-input")?.props
        ?.type
    ).toBe("text");
    expect(
      elements.find((el) => el.props?.id === "auth-password-input")?.props?.type
    ).toBe("password");

    (usernameInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "lucia_vc" },
    });
    (emailInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "lucia@vcguide.com.br" },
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

    const currentConfirm = elements.find(
      (el) => el.props?.id === "auth-confirm-password-input"
    );
    (currentConfirm?.props?.onChange as (e: { target: { value: string } }) => void)(
      {
        target: { value: "ViceCity2026!" },
      }
    );

    vi.mocked(authApi.register).mockResolvedValueOnce({
      user: {
        id: 1,
        username: "lucia_vc",
        displayName: null,
        email: "lucia@vcguide.com.br",
        plan: "free",
        status: "pending_verification",
        preferredLanguage: "pt-BR",
        lastLogin: null,
      },
      requiresVerification: true,
      verificationExpiresInSeconds: 900,
      resendCooldownSeconds: 60,
    });

    elements = await renderAuthModal(baseProps);
    const formMatch = elements.find((el) => el.type === "form");
    await (formMatch?.props?.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: vi.fn(),
    });

    expect(authApi.register).toHaveBeenCalledWith(
      expect.objectContaining({
        username: "lucia_vc",
        email: "lucia@vcguide.com.br",
        password: "ViceCity2026!",
        passwordConfirmation: "ViceCity2026!",
      }),
      "pt-BR"
    );
    expect(onAuthenticated).not.toHaveBeenCalled();

    /* Renders 6-digit verification view with 60s resend timer disabled */
    elements = await renderAuthModal(baseProps);
    const codeInput = elements.find(
      (el) => el.props?.id === "auth-verify-code-input"
    );
    const resendBtn = elements.find(
      (el) => el.props?.id === "auth-resend-verification-btn"
    );
    expect(codeInput).toBeDefined();
    expect(resendBtn?.props?.disabled).toBe(true);

    (codeInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "12a34b56" },
    });

    vi.mocked(authApi.verifyEmail).mockResolvedValueOnce({
      token: "jwt-verified",
      expiresAt: Date.now() + 60_000,
      user: {
        id: 1,
        username: "lucia_vc",
        displayName: null,
        email: "lucia@vcguide.com.br",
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
    const verifyForm = elements.find((el) => el.type === "form");
    await (verifyForm?.props?.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: vi.fn(),
    });

    expect(authApi.verifyEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "lucia@vcguide.com.br",
        code: "123456",
      }),
      "pt-BR"
    );
    expect(onAuthenticated).toHaveBeenCalledTimes(1);
  });

  it("redirects unverified login (EMAIL_NOT_VERIFIED) to verification screen", async () => {
    const baseProps = {
      open: true,
      initialTab: "login" as const,
      onClose: vi.fn(),
      onAuthenticated: vi.fn(),
    };

    let elements = await renderAuthModal(baseProps);
    const loginInput = elements.find((el) => el.props?.id === "auth-login-input");
    const pwdInput = elements.find((el) => el.props?.id === "auth-password-input");
    (loginInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "lucia_vc" },
    });
    (pwdInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "ViceCity2026!" },
    });

    vi.mocked(authApi.login).mockRejectedValueOnce(
      new ApiProblemError({
        type: "https://vcguide.com.br/errors/email-not-verified",
        title: "Forbidden",
        status: 403,
        detail: "Confirme seu e-mail.",
        code: "EMAIL_NOT_VERIFIED",
        messageKey: "auth.error.email_not_verified",
        instance: "/v1/public/auth/login",
        incidentId: "inc-1",
        timestamp: Date.now(),
        context: { email: "lucia@vcguide.com.br", requiresVerification: true },
      })
    );

    elements = await renderAuthModal(baseProps);
    const loginForm = elements.find((el) => el.type === "form");
    await (loginForm?.props?.onSubmit as (e: { preventDefault: () => void }) => Promise<void>)({
      preventDefault: vi.fn(),
    });

    elements = await renderAuthModal(baseProps);
    const verifyEmailInput = elements.find(
      (el) => el.props?.id === "auth-verify-email-input"
    );
    expect(verifyEmailInput?.props?.value).toBe("lucia@vcguide.com.br");
  });

  it("supports forgot password and account recovery flows", async () => {
    const onAuthenticated = vi.fn();
    const baseProps = {
      open: true,
      initialTab: "login" as const,
      onClose: vi.fn(),
      onAuthenticated,
    };

    let elements = await renderAuthModal(baseProps);
    const forgotLink = elements.find(
      (el) => el.type === "button" && el.props?.children === "Esqueci minha senha"
    );
    (forgotLink?.props?.onClick as () => void)();

    elements = await renderAuthModal(baseProps);
    const forgotEmailInput = elements.find(
      (el) => el.props?.id === "auth-forgot-email-input"
    );
    expect(forgotEmailInput).toBeDefined();
    (forgotEmailInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "jason@vcguide.com.br" },
    });

    vi.mocked(authApi.forgotPassword).mockResolvedValueOnce({
      sent: true,
      expiresInSeconds: 900,
      resendCooldownSeconds: 60,
    });
    elements = await renderAuthModal(baseProps);
    await (elements.find((el) => el.type === "form")?.props?.onSubmit as (e: {
      preventDefault: () => void;
    }) => Promise<void>)({ preventDefault: vi.fn() });

    elements = await renderAuthModal(baseProps);
    const resetCodeInput = elements.find(
      (el) => el.props?.id === "auth-reset-code-input"
    );
    const newPwdInput = elements.find(
      (el) => el.props?.id === "auth-reset-password-input"
    );
    const confirmNewPwdInput = elements.find(
      (el) => el.props?.id === "auth-reset-confirm-password-input"
    );
    expect(resetCodeInput).toBeDefined();
    (resetCodeInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "654321" },
    });
    (newPwdInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "NewStrongPass123!" },
    });
    (confirmNewPwdInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "NewStrongPass123!" },
    });

    vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
      reset: true,
      revokedSessionsCount: 1,
    });
    elements = await renderAuthModal(baseProps);
    await (elements.find((el) => el.type === "form")?.props?.onSubmit as (e: {
      preventDefault: () => void;
    }) => Promise<void>)({ preventDefault: vi.fn() });
    expect(authApi.resetPassword).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "jason@vcguide.com.br",
        code: "654321",
        newPassword: "NewStrongPass123!",
      }),
      "pt-BR"
    );

    /* Account recovery */
    elements = await renderAuthModal(baseProps);
    const recoverLink = elements.find(
      (el) => el.type === "button" && el.props?.children === "Recuperar conta"
    );
    (recoverLink?.props?.onClick as () => void)();

    elements = await renderAuthModal(baseProps);
    const recIdInput = elements.find(
      (el) => el.props?.id === "auth-recovery-identifier-input"
    );
    (recIdInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "@jason_vc" },
    });
    vi.mocked(authApi.requestAccountRecovery).mockResolvedValueOnce({
      sent: true,
      expiresInSeconds: 900,
      resendCooldownSeconds: 60,
    });
    elements = await renderAuthModal(baseProps);
    await (elements.find((el) => el.type === "form")?.props?.onSubmit as (e: {
      preventDefault: () => void;
    }) => Promise<void>)({ preventDefault: vi.fn() });

    elements = await renderAuthModal(baseProps);
    const recCodeInput = elements.find(
      (el) => el.props?.id === "auth-recovery-code-input"
    );
    (recCodeInput?.props?.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "998877" },
    });

    vi.mocked(authApi.confirmAccountRecovery).mockResolvedValueOnce({
      token: "jwt-recovered",
      expiresAt: Date.now() + 60_000,
      user: {
        id: 2,
        username: "jason_vc",
        displayName: null,
        email: "jason@vcguide.com.br",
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
    await (elements.find((el) => el.type === "form")?.props?.onSubmit as (e: {
      preventDefault: () => void;
    }) => Promise<void>)({ preventDefault: vi.fn() });

    expect(authApi.confirmAccountRecovery).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: "@jason_vc",
        code: "998877",
      }),
      "pt-BR"
    );
    expect(onAuthenticated).toHaveBeenCalledTimes(1);
  });
});
