"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { authApi, checklistApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";
import {
  ErrorMapper,
  type NormalizedUiError,
} from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import type { LoginResponseDto } from "@/types/config";

type AuthModalView =
  | "login"
  | "register"
  | "verify_email"
  | "forgot_password"
  | "recover_account";

interface AuthModalProps {
  open: boolean;
  initialTab?: "login" | "register";
  onClose: () => void;
  onAuthenticated: (loginData: LoginResponseDto, cloudPinIds: number[]) => void;
}

function sanitizeOtpInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

export function AuthModal({
  open,
  initialTab = "login",
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const { language, t } = useTranslation();
  const setSession = useAuthStore((s) => s.setSession);

  const [view, setView] = useState<AuthModalView>(initialTab);
  const [loginInput, setLoginInput] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [honeypotWebsite, setHoneypotWebsite] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [pendingEmail, setPendingEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [forgotStep, setForgotStep] = useState<"request" | "confirm">("request");
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const [recoveryStep, setRecoveryStep] = useState<"request" | "confirm">("request");
  const [recoveryIdentifier, setRecoveryIdentifier] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoverySetNewPassword, setRecoverySetNewPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorBox, setErrorBox] = useState<NormalizedUiError | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [prevOpen, setPrevOpen] = useState(open);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);

  if (open !== prevOpen || initialTab !== prevInitialTab) {
    setPrevOpen(open);
    setPrevInitialTab(initialTab);
    if (open) {
      setView(initialTab);
      setErrorBox(null);
      setInfoBanner(null);
      setSuccessBanner(null);
    }
  }

  useEffect(() => {
    if (!open || resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, resendCooldown]);

  if (!open) return null;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const newPasswordsMatch =
    confirmNewPassword.length > 0 && newPassword === confirmNewPassword;
  const newPasswordsMismatch =
    confirmNewPassword.length > 0 && newPassword !== confirmNewPassword;

  const resetMessages = () => {
    setErrorBox(null);
    setInfoBanner(null);
    setSuccessBanner(null);
  };

  const switchMainTab = (nextTab: "login" | "register") => {
    setView(nextTab);
    resetMessages();
    setConfirmPassword("");
  };

  const completeAuthentication = async (
    loginResult: LoginResponseDto,
    eventType: "auth_register" | "auth_login"
  ) => {
    setSession(loginResult, "local_only");
    telemetry.setBearerToken(loginResult.token);
    telemetry.track({
      eventType,
      language,
    });
    telemetry.flush(false);

    let cloudPinIds: number[] = [];
    try {
      const cloud = await checklistApi.getChecklist(loginResult.token);
      cloudPinIds = cloud.pinIds;
    } catch {
      cloudPinIds = [];
    }

    onAuthenticated(loginResult, cloudPinIds);
  };

  const applyCooldownFromError = (err: unknown) => {
    if (err instanceof ApiProblemError) {
      const retryAfter = err.problem.context?.retryAfterSeconds;
      if (typeof retryAfter === "number" && retryAfter > 0) {
        setResendCooldown(Math.ceil(retryAfter));
      }
    }
  };

  const handleLoginOrRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (view === "register" && password !== confirmPassword) {
      setErrorBox({
        code: "VALIDATION_ERROR",
        title: t("ui.auth.confirm_password_label", "Confirmar Senha"),
        message: t(
          "validation.password.mismatch",
          "A confirmação de senha não confere com a senha informada."
        ),
        status: 400,
      });
      return;
    }

    setIsSubmitting(true);

    try {
      if (view === "register") {
        const regResult = await authApi.register(
          {
            username,
            email,
            password,
            passwordConfirmation: confirmPassword,
            displayName: displayName.trim() || undefined,
            preferredLanguage: language,
            fastLogin: rememberMe,
            ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
          },
          language
        );

        const targetEmail = regResult.user.email || email.trim().toLowerCase();
        setPendingEmail(targetEmail);
        setVerificationCode("");
        setResendCooldown(regResult.resendCooldownSeconds || 60);
        setInfoBanner(
          t(
            "ui.auth.verify_info_banner",
            `Enviamos um código de 6 dígitos para ${targetEmail}. Confira sua caixa de entrada ou spam.`,
            { email: targetEmail }
          )
        );
        setView("verify_email");
        return;
      }

      const loginResult = await authApi.login(
        {
          login: loginInput,
          password,
          fastLogin: rememberMe,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );

      await completeAuthentication(loginResult, "auth_login");
    } catch (err) {
      if (err instanceof ApiProblemError && err.problem.code === "EMAIL_NOT_VERIFIED") {
        const ctxEmail =
          typeof err.problem.context?.email === "string"
            ? err.problem.context.email
            : loginInput.includes("@")
              ? loginInput.trim().toLowerCase()
              : "";
        setPendingEmail(ctxEmail);
        setVerificationCode("");
        setResendCooldown(0);
        setInfoBanner(
          t(
            "auth.error.email_not_verified",
            "Confirme seu e-mail com o código de 6 dígitos enviado antes de entrar."
          )
        );
        setView("verify_email");
        return;
      }
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);

    try {
      const loginResult = await authApi.verifyEmail(
        {
          email: pendingEmail,
          code: verificationCode,
          fastLogin: rememberMe,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      await completeAuthentication(loginResult, "auth_register");
    } catch (err) {
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingEmail || isResending || resendCooldown > 0) return;
    resetMessages();
    setIsResending(true);

    try {
      const res = await authApi.resendVerification(
        {
          email: pendingEmail,
          preferredLanguage: language,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      setResendCooldown(res.resendCooldownSeconds || 60);
      setInfoBanner(
        t("ui.auth.resend_success", "Novo código enviado para o seu e-mail.")
      );
    } catch (err) {
      applyCooldownFromError(err);
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsResending(false);
    }
  };

  const handleForgotPasswordRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);

    try {
      const cleanEmail = forgotEmail.trim().toLowerCase();
      const res = await authApi.forgotPassword(
        {
          email: cleanEmail,
          preferredLanguage: language,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      setForgotEmail(cleanEmail);
      setResetCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setResendCooldown(res.resendCooldownSeconds || 60);
      setForgotStep("confirm");
      setInfoBanner(
        t(
          "ui.auth.verify_info_banner",
          `Enviamos um código de 6 dígitos para ${cleanEmail}. Confira sua caixa de entrada ou spam.`,
          { email: cleanEmail }
        )
      );
    } catch (err) {
      applyCooldownFromError(err);
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendForgotPassword = async () => {
    if (!forgotEmail || isResending || resendCooldown > 0) return;
    resetMessages();
    setIsResending(true);

    try {
      const res = await authApi.forgotPassword(
        {
          email: forgotEmail,
          preferredLanguage: language,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      setResendCooldown(res.resendCooldownSeconds || 60);
      setInfoBanner(
        t("ui.auth.resend_success", "Novo código enviado para o seu e-mail.")
      );
    } catch (err) {
      applyCooldownFromError(err);
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsResending(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (newPassword !== confirmNewPassword) {
      setErrorBox({
        code: "VALIDATION_ERROR",
        title: t("ui.auth.confirm_new_password_label", "Confirmar nova senha"),
        message: t(
          "validation.password.mismatch",
          "A confirmação de senha não confere com a senha informada."
        ),
        status: 400,
      });
      return;
    }

    setIsSubmitting(true);

    try {
      await authApi.resetPassword(
        {
          email: forgotEmail,
          code: resetCode,
          newPassword,
          newPasswordConfirmation: confirmNewPassword,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );

      setLoginInput(forgotEmail);
      setPassword("");
      setView("login");
      setForgotStep("request");
      setResetCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setSuccessBanner(
        t(
          "ui.auth.reset_success_banner",
          "Senha redefinida com sucesso! Entre com sua nova senha."
        )
      );
    } catch (err) {
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAccountRecoveryRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);

    try {
      const cleanId = recoveryIdentifier.trim();
      const res = await authApi.requestAccountRecovery(
        {
          identifier: cleanId,
          preferredLanguage: language,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      setRecoveryIdentifier(cleanId);
      setRecoveryCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setResendCooldown(res.resendCooldownSeconds || 60);
      setRecoveryStep("confirm");
      setInfoBanner(
        t(
          "auth.account_recovery.requested",
          "Se a conta existir, enviamos os dados de recuperação e o código de 6 dígitos para o e-mail cadastrado."
        )
      );
    } catch (err) {
      applyCooldownFromError(err);
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendAccountRecovery = async () => {
    if (!recoveryIdentifier || isResending || resendCooldown > 0) return;
    resetMessages();
    setIsResending(true);

    try {
      const res = await authApi.requestAccountRecovery(
        {
          identifier: recoveryIdentifier,
          preferredLanguage: language,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      setResendCooldown(res.resendCooldownSeconds || 60);
      setInfoBanner(
        t("ui.auth.resend_success", "Novo código enviado para o seu e-mail.")
      );
    } catch (err) {
      applyCooldownFromError(err);
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsResending(false);
    }
  };

  const handleAccountRecoveryConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (recoverySetNewPassword && newPassword !== confirmNewPassword) {
      setErrorBox({
        code: "VALIDATION_ERROR",
        title: t("ui.auth.confirm_new_password_label", "Confirmar nova senha"),
        message: t(
          "validation.password.mismatch",
          "A confirmação de senha não confere com a senha informada."
        ),
        status: 400,
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const loginResult = await authApi.confirmAccountRecovery(
        {
          identifier: recoveryIdentifier,
          code: recoveryCode,
          ...(recoverySetNewPassword && newPassword
            ? {
                newPassword,
                newPasswordConfirmation: confirmNewPassword,
              }
            : {}),
          fastLogin: rememberMe,
          ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
        },
        language
      );
      await completeAuthentication(loginResult, "auth_login");
    } catch (err) {
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const headerTitle =
    view === "login"
      ? t("ui.auth.tab_login", "Entrar")
      : view === "register"
        ? t("ui.auth.tab_register", "Criar Conta")
        : view === "verify_email"
          ? t("ui.auth.verify_title", "Confirmar E-mail")
          : view === "forgot_password"
            ? t("ui.auth.forgot_title", "Esqueci minha senha")
            : t("ui.auth.recovery_title", "Recuperar Conta");

  const headerSubtitle =
    view === "verify_email"
      ? t(
          "ui.auth.verify_subtitle",
          "Digite o código de 6 dígitos enviado para o seu e-mail."
        )
      : view === "forgot_password"
        ? t(
            "ui.auth.forgot_subtitle",
            "Informe seu e-mail para receber o código de redefinição."
          )
        : view === "recover_account"
          ? t(
              "ui.auth.recovery_subtitle",
              "Esqueceu seu @usuário ou perdeu acesso? Confirme com um código por e-mail."
            )
          : t(
              "ui.auth.modal_subtitle",
              "Salve seu progresso, envie fotos, vídeos e novos marcadores."
            );

  const isMainAuthView = view === "login" || view === "register";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-lg border border-white/20 bg-[#141026] text-white shadow-2xl">
        {/* GTA 6 Violet-Indigo Header */}
        <div className="relative border-b border-white/15 bg-gradient-to-br from-[#1b1533] via-[#31235c] to-[#4d358c] px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("ui.common.close", "Fechar")}
            className="absolute top-3.5 right-3.5 cursor-pointer rounded border border-white/20 bg-black/25 p-1.5 text-white/90 transition hover:bg-white hover:text-[#141026]"
          >
            <X className="size-4" />
          </button>

          <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-300 uppercase">
            <Cloud className="size-3.5" />
            VC Guide
          </div>
          <h2
            id="auth-modal-title"
            className="font-gta mt-0.5 text-2xl font-extrabold tracking-wider text-white uppercase"
          >
            {headerTitle}
          </h2>
          <p className="mt-0.5 text-xs text-white/75">{headerSubtitle}</p>
        </div>

        <div className="p-5">
          {isMainAuthView ? (
            <div className="mb-4 grid grid-cols-2 rounded border border-white/15 bg-black/30 p-0.5">
              <button
                type="button"
                onClick={() => switchMainTab("login")}
                className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${
                  view === "login"
                    ? "bg-white text-[#141026]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                {t("ui.auth.tab_login", "Entrar")}
              </button>
              <button
                type="button"
                onClick={() => switchMainTab("register")}
                className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${
                  view === "register"
                    ? "bg-white text-[#141026]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                {t("ui.auth.tab_register", "Criar Conta")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setView("login");
                setForgotStep("request");
                setRecoveryStep("request");
                resetMessages();
              }}
              className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-sky-300 transition hover:text-white"
            >
              <ArrowLeft className="size-3.5" />
              {t("ui.auth.back_to_login", "Voltar ao login")}
            </button>
          )}

          {successBanner && (
            <div className="mb-4 flex items-start gap-2 rounded border border-emerald-400/40 bg-emerald-500/15 p-3 text-xs text-emerald-100">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />
              <p>{successBanner}</p>
            </div>
          )}

          {infoBanner && (
            <div className="mb-4 flex items-start gap-2 rounded border border-sky-400/35 bg-sky-500/10 p-3 text-xs text-sky-100">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sky-300" />
              <p>{infoBanner}</p>
            </div>
          )}

          {errorBox && (
            <div className="mb-4 rounded border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                <div className="flex-1">
                  <div className="font-bold text-red-100">{errorBox.title}</div>
                  <p className="mt-0.5">{errorBox.message}</p>
                  {errorBox.invalidParams && errorBox.invalidParams.length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-red-200/90">
                      {errorBox.invalidParams.map((p, idx) => (
                        <li key={idx}>
                          <span className="font-mono">{p.name}</span>: {p.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {isMainAuthView && (
            <form
              method="post"
              autoComplete="on"
              onSubmit={handleLoginOrRegisterSubmit}
              className="flex flex-col gap-3.5"
            >
              {/* Invisible honeypot trap for automated credential-stuffing bots */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="auth-website-hp">Website</label>
                <input
                  id="auth-website-hp"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypotWebsite}
                  onChange={(e) => setHoneypotWebsite(e.target.value)}
                />
              </div>
              {view === "login" ? (
                <div>
                  <label
                    htmlFor="auth-login-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.auth.login_label", "@Usuário ou E-mail")}
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                    <input
                      id="auth-login-input"
                      name="username"
                      type="text"
                      required
                      autoComplete="username"
                      value={loginInput}
                      onChange={(e) => setLoginInput(e.target.value)}
                      placeholder={t(
                        "ui.auth.login_placeholder",
                        "@usuario ou email@exemplo.com"
                      )}
                      className="h-9 w-full rounded border border-white/20 bg-black/35 pr-3 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="auth-register-username"
                      className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                    >
                      {t("ui.auth.username_label", "@Usuário único")}
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                      <input
                        id="auth-register-username"
                        name="username"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={t(
                          "ui.auth.username_placeholder",
                          "@seu_nick"
                        )}
                        className="h-9 w-full rounded border border-white/20 bg-black/35 pr-3 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-register-email"
                      className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                    >
                      {t("ui.auth.email_label", "E-mail obrigatório")}
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                      <input
                        id="auth-register-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t(
                          "ui.auth.email_placeholder",
                          "voce@email.com"
                        )}
                        className="h-9 w-full rounded border border-white/20 bg-black/35 pr-3 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-register-name"
                      className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                    >
                      {t(
                        "ui.auth.display_name_label",
                        "Nome de exibição (opcional)"
                      )}
                    </label>
                    <input
                      id="auth-register-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t(
                        "ui.auth.name_placeholder",
                        "Ex: Lucia Caminos"
                      )}
                      className="h-9 w-full rounded border border-white/20 bg-black/35 px-3 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-password-input"
                  className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                >
                  {t("ui.auth.password_label", "Senha")}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                  <input
                    id="auth-password-input"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={view === "register" ? 8 : 1}
                    autoComplete={
                      view === "login" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-9 w-full rounded border border-white/20 bg-black/35 pr-10 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? t("ui.auth.hide_password", "Ocultar senha")
                        : t("ui.auth.show_password", "Mostrar senha")
                    }
                    title={
                      showPassword
                        ? t("ui.auth.hide_password", "Ocultar senha")
                        : t("ui.auth.show_password", "Mostrar senha")
                    }
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                {view === "register" && (
                  <p className="mt-1 text-[11px] text-white/50">
                    {t(
                      "ui.auth.password_hint",
                      "Mínimo de 8 caracteres. Use a sugestão de senha forte do navegador."
                    )}
                  </p>
                )}
              </div>

              {view === "register" && (
                <div>
                  <label
                    htmlFor="auth-confirm-password-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.auth.confirm_password_label", "Confirmar Senha")}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                    <input
                      id="auth-confirm-password-input"
                      name="passwordConfirmation"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`h-9 w-full rounded border bg-black/35 pr-10 pl-9 text-sm text-white placeholder:text-white/35 focus:outline-none ${
                        passwordsMismatch
                          ? "border-red-400/70 focus:border-red-300"
                          : passwordsMatch
                            ? "border-emerald-400/60 focus:border-emerald-300"
                            : "border-white/20 focus:border-white"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? t("ui.auth.hide_password", "Ocultar senha")
                          : t("ui.auth.show_password", "Mostrar senha")
                      }
                      title={
                        showConfirmPassword
                          ? t("ui.auth.hide_password", "Ocultar senha")
                          : t("ui.auth.show_password", "Mostrar senha")
                      }
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>

                  {passwordsMatch && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                      <Check className="size-3" />
                      {t("ui.auth.passwords_match", "As senhas coincidem")}
                    </p>
                  )}
                  {passwordsMismatch && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-red-300">
                      <AlertCircle className="size-3" />
                      {t("ui.auth.passwords_mismatch", "As senhas não coincidem")}
                    </p>
                  )}
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-xs text-white/80 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="size-4 cursor-pointer rounded-sm border-white/30 accent-violet-400"
                />
                <span>
                  {t("ui.auth.remember_me", "Manter conectado neste navegador")}
                </span>
              </label>

              {view === "login" && (
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setForgotStep("request");
                      setForgotEmail(
                        loginInput.includes("@") ? loginInput.trim() : ""
                      );
                      setView("forgot_password");
                    }}
                    className="cursor-pointer font-medium text-sky-300 underline-offset-2 transition hover:text-white hover:underline"
                  >
                    {t("ui.auth.forgot_password_link", "Esqueci minha senha")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setRecoveryStep("request");
                      setRecoveryIdentifier(loginInput.trim());
                      setRecoverySetNewPassword(false);
                      setView("recover_account");
                    }}
                    className="cursor-pointer font-medium text-white/70 underline-offset-2 transition hover:text-white hover:underline"
                  >
                    {t("ui.auth.recover_account_link", "Recuperar conta")}
                  </button>
                </div>
              )}

              {view === "register" && (
                <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-white/75 select-none">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 cursor-pointer rounded-sm border-white/30 accent-violet-400"
                  />
                  <span>
                    {t(
                      "ui.auth.terms_prefix",
                      "Declaro ter 18 anos ou mais (ou autorização do responsável legal) e concordo com os"
                    )}{" "}
                    <a
                      href="/termos"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-sky-300 underline hover:text-white"
                    >
                      {t("ui.consent.terms_link", "Termos de Uso")}
                    </a>
                    ,{" "}
                    <a
                      href="/privacidade"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-sky-300 underline hover:text-white"
                    >
                      {t("ui.consent.privacy_link", "Política de Privacidade")}
                    </a>{" "}
                    {t("ui.consent.and", "e")}{" "}
                    <a
                      href="/diretrizes"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-sky-300 underline hover:text-white"
                    >
                      {t("ui.auth.guidelines_link", "Diretrizes da Comunidade")}
                    </a>
                    .
                  </span>
                </label>
              )}

              <Button
                type="submit"
                disabled={
                  isSubmitting ||
                  (view === "register" &&
                    (!acceptedTerms ||
                      !confirmPassword ||
                      password !== confirmPassword))
                }
                className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
              >
                {isSubmitting
                  ? t("ui.common.wait", "Aguarde...")
                  : view === "login"
                    ? t("ui.auth.tab_login", "Entrar")
                    : t("ui.auth.tab_register", "Criar Conta")}
              </Button>
            </form>
          )}

          {view === "verify_email" && (
            <form
              method="post"
              onSubmit={handleVerifyEmailSubmit}
              className="flex flex-col gap-3.5"
            >
              <div>
                <label
                  htmlFor="auth-verify-email-input"
                  className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                >
                  {t("ui.auth.forgot_email_label", "E-mail cadastrado")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                  <input
                    id="auth-verify-email-input"
                    name="email"
                    type="email"
                    required
                    value={pendingEmail}
                    onChange={(e) => setPendingEmail(e.target.value)}
                    placeholder={t("ui.auth.email_placeholder", "voce@email.com")}
                    className="h-9 w-full rounded border border-white/20 bg-black/35 pr-3 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-verify-code-input"
                  className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                >
                  {t("ui.auth.code_label", "Código de 6 dígitos")}
                </label>
                <input
                  id="auth-verify-code-input"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  value={verificationCode}
                  onChange={(e) =>
                    setVerificationCode(sanitizeOtpInput(e.target.value))
                  }
                  placeholder={t("ui.auth.code_placeholder", "000000")}
                  className="h-11 w-full rounded border border-white/25 bg-black/45 px-3 text-center font-mono text-xl font-bold tracking-[0.45em] text-white placeholder:tracking-[0.45em] placeholder:text-white/25 focus:border-sky-300 focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                disabled={isSubmitting || verificationCode.length !== 6 || !pendingEmail}
                className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
              >
                {isSubmitting
                  ? t("ui.common.wait", "Aguarde...")
                  : t("ui.auth.verify_submit", "Verificar e Entrar")}
              </Button>

              <button
                type="button"
                id="auth-resend-verification-btn"
                disabled={isResending || resendCooldown > 0 || !pendingEmail}
                onClick={handleResendVerification}
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-white/20 bg-black/25 text-xs font-semibold text-white/85 transition hover:border-white/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className={`size-3.5 ${isResending ? "animate-spin" : ""}`} />
                {resendCooldown > 0
                  ? t("ui.auth.resend_wait", `Reenviar em ${resendCooldown}s`, {
                      seconds: resendCooldown,
                    })
                  : t("ui.auth.resend_code", "Reenviar código")}
              </button>
            </form>
          )}

          {view === "forgot_password" &&
            (forgotStep === "request" ? (
              <form
                method="post"
                onSubmit={handleForgotPasswordRequest}
                className="flex flex-col gap-3.5"
              >
                <div>
                  <label
                    htmlFor="auth-forgot-email-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.auth.forgot_email_label", "E-mail cadastrado")}
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                    <input
                      id="auth-forgot-email-input"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder={t("ui.auth.email_placeholder", "voce@email.com")}
                      className="h-9 w-full rounded border border-white/20 bg-black/35 pr-3 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting || !forgotEmail.trim()}
                  className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
                >
                  {isSubmitting
                    ? t("ui.common.wait", "Aguarde...")
                    : t("ui.auth.forgot_send_code", "Enviar código")}
                </Button>
              </form>
            ) : (
              <form
                method="post"
                onSubmit={handleResetPasswordSubmit}
                className="flex flex-col gap-3.5"
              >
                <div>
                  <label
                    htmlFor="auth-reset-code-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.auth.code_label", "Código de 6 dígitos")}
                  </label>
                  <input
                    id="auth-reset-code-input"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={resetCode}
                    onChange={(e) => setResetCode(sanitizeOtpInput(e.target.value))}
                    placeholder={t("ui.auth.code_placeholder", "000000")}
                    className="h-11 w-full rounded border border-white/25 bg-black/45 px-3 text-center font-mono text-xl font-bold tracking-[0.45em] text-white placeholder:tracking-[0.45em] placeholder:text-white/25 focus:border-sky-300 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-reset-password-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.auth.new_password_label", "Nova senha")}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                    <input
                      id="auth-reset-password-input"
                      name="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-9 w-full rounded border border-white/20 bg-black/35 pr-10 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={
                        showNewPassword
                          ? t("ui.auth.hide_password", "Ocultar senha")
                          : t("ui.auth.show_password", "Mostrar senha")
                      }
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                      {showNewPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-reset-confirm-password-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t(
                      "ui.auth.confirm_new_password_label",
                      "Confirmar nova senha"
                    )}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                    <input
                      id="auth-reset-confirm-password-input"
                      name="newPasswordConfirmation"
                      type={showConfirmNewPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`h-9 w-full rounded border bg-black/35 pr-10 pl-9 text-sm text-white placeholder:text-white/35 focus:outline-none ${
                        newPasswordsMismatch
                          ? "border-red-400/70 focus:border-red-300"
                          : newPasswordsMatch
                            ? "border-emerald-400/60 focus:border-emerald-300"
                            : "border-white/20 focus:border-white"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                      aria-label={
                        showConfirmNewPassword
                          ? t("ui.auth.hide_password", "Ocultar senha")
                          : t("ui.auth.show_password", "Mostrar senha")
                      }
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                      {showConfirmNewPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>

                  {newPasswordsMatch && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                      <Check className="size-3" />
                      {t("ui.auth.passwords_match", "As senhas coincidem")}
                    </p>
                  )}
                  {newPasswordsMismatch && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-red-300">
                      <AlertCircle className="size-3" />
                      {t("ui.auth.passwords_mismatch", "As senhas não coincidem")}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    resetCode.length !== 6 ||
                    newPassword.length < 8 ||
                    newPassword !== confirmNewPassword
                  }
                  className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
                >
                  {isSubmitting
                    ? t("ui.common.wait", "Aguarde...")
                    : t("ui.auth.reset_submit", "Redefinir senha")}
                </Button>

                <button
                  type="button"
                  disabled={isResending || resendCooldown > 0}
                  onClick={handleResendForgotPassword}
                  className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-white/20 bg-black/25 text-xs font-semibold text-white/85 transition hover:border-white/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className={`size-3.5 ${isResending ? "animate-spin" : ""}`} />
                  {resendCooldown > 0
                    ? t("ui.auth.resend_wait", `Reenviar em ${resendCooldown}s`, {
                        seconds: resendCooldown,
                      })
                    : t("ui.auth.resend_code", "Reenviar código")}
                </button>
              </form>
            ))}

          {view === "recover_account" &&
            (recoveryStep === "request" ? (
              <form
                method="post"
                onSubmit={handleAccountRecoveryRequest}
                className="flex flex-col gap-3.5"
              >
                <div>
                  <label
                    htmlFor="auth-recovery-identifier-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t(
                      "ui.auth.recovery_identifier_label",
                      "@Usuário ou E-mail cadastrado"
                    )}
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                    <input
                      id="auth-recovery-identifier-input"
                      name="identifier"
                      type="text"
                      required
                      value={recoveryIdentifier}
                      onChange={(e) => setRecoveryIdentifier(e.target.value)}
                      placeholder={t(
                        "ui.auth.login_placeholder",
                        "@usuario ou email@exemplo.com"
                      )}
                      className="h-9 w-full rounded border border-white/20 bg-black/35 pr-3 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting || !recoveryIdentifier.trim()}
                  className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
                >
                  {isSubmitting
                    ? t("ui.common.wait", "Aguarde...")
                    : t(
                        "ui.auth.recovery_send_code",
                        "Enviar código de recuperação"
                      )}
                </Button>
              </form>
            ) : (
              <form
                method="post"
                onSubmit={handleAccountRecoveryConfirm}
                className="flex flex-col gap-3.5"
              >
                <div>
                  <label
                    htmlFor="auth-recovery-code-input"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.auth.code_label", "Código de 6 dígitos")}
                  </label>
                  <input
                    id="auth-recovery-code-input"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={recoveryCode}
                    onChange={(e) =>
                      setRecoveryCode(sanitizeOtpInput(e.target.value))
                    }
                    placeholder={t("ui.auth.code_placeholder", "000000")}
                    className="h-11 w-full rounded border border-white/25 bg-black/45 px-3 text-center font-mono text-xl font-bold tracking-[0.45em] text-white placeholder:tracking-[0.45em] placeholder:text-white/25 focus:border-sky-300 focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-white/80 select-none">
                  <input
                    type="checkbox"
                    checked={recoverySetNewPassword}
                    onChange={(e) => setRecoverySetNewPassword(e.target.checked)}
                    className="size-4 cursor-pointer rounded-sm border-white/30 accent-violet-400"
                  />
                  <span>
                    {t(
                      "ui.auth.recovery_change_password_toggle",
                      "Definir também uma nova senha"
                    )}
                  </span>
                </label>

                {recoverySetNewPassword && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-recovery-password-input"
                        className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                      >
                        {t("ui.auth.new_password_label", "Nova senha")}
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                        <input
                          id="auth-recovery-password-input"
                          name="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="h-9 w-full rounded border border-white/20 bg-black/35 pr-10 pl-9 text-sm text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword
                              ? t("ui.auth.hide_password", "Ocultar senha")
                              : t("ui.auth.show_password", "Mostrar senha")
                          }
                          className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                        >
                          {showNewPassword ? (
                            <EyeOff className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-recovery-confirm-password-input"
                        className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                      >
                        {t(
                          "ui.auth.confirm_new_password_label",
                          "Confirmar nova senha"
                        )}
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
                        <input
                          id="auth-recovery-confirm-password-input"
                          name="newPasswordConfirmation"
                          type={showConfirmNewPassword ? "text" : "password"}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className={`h-9 w-full rounded border bg-black/35 pr-10 pl-9 text-sm text-white placeholder:text-white/35 focus:outline-none ${
                            newPasswordsMismatch
                              ? "border-red-400/70 focus:border-red-300"
                              : newPasswordsMatch
                                ? "border-emerald-400/60 focus:border-emerald-300"
                                : "border-white/20 focus:border-white"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmNewPassword((prev) => !prev)
                          }
                          aria-label={
                            showConfirmNewPassword
                              ? t("ui.auth.hide_password", "Ocultar senha")
                              : t("ui.auth.show_password", "Mostrar senha")
                          }
                          className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                        >
                          {showConfirmNewPassword ? (
                            <EyeOff className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>

                      {newPasswordsMatch && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                          <Check className="size-3" />
                          {t("ui.auth.passwords_match", "As senhas coincidem")}
                        </p>
                      )}
                      {newPasswordsMismatch && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-red-300">
                          <AlertCircle className="size-3" />
                          {t(
                            "ui.auth.passwords_mismatch",
                            "As senhas não coincidem"
                          )}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <label className="flex cursor-pointer items-center gap-2 text-xs text-white/80 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="size-4 cursor-pointer rounded-sm border-white/30 accent-violet-400"
                  />
                  <span>
                    {t("ui.auth.remember_me", "Manter conectado neste navegador")}
                  </span>
                </label>

                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    recoveryCode.length !== 6 ||
                    (recoverySetNewPassword &&
                      (newPassword.length < 8 ||
                        newPassword !== confirmNewPassword))
                  }
                  className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
                >
                  {isSubmitting
                    ? t("ui.common.wait", "Aguarde...")
                    : t("ui.auth.recovery_confirm_submit", "Recuperar e Entrar")}
                </Button>

                <button
                  type="button"
                  disabled={isResending || resendCooldown > 0}
                  onClick={handleResendAccountRecovery}
                  className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-white/20 bg-black/25 text-xs font-semibold text-white/85 transition hover:border-white/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className={`size-3.5 ${isResending ? "animate-spin" : ""}`} />
                  {resendCooldown > 0
                    ? t("ui.auth.resend_wait", `Reenviar em ${resendCooldown}s`, {
                        seconds: resendCooldown,
                      })
                    : t("ui.auth.resend_code", "Reenviar código")}
                </button>
              </form>
            ))}
        </div>
      </div>
    </div>
  );
}
