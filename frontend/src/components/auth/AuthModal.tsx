"use client";

import {
  AlertCircle,
  Check,
  Cloud,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  X,
} from "lucide-react";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { authApi, checklistApi } from "@/services/api/clients";
import {
  ErrorMapper,
  type NormalizedUiError,
} from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import type { LoginResponseDto } from "@/types/config";

interface AuthModalProps {
  open: boolean;
  initialTab?: "login" | "register";
  onClose: () => void;
  onAuthenticated: (loginData: LoginResponseDto, cloudPinIds: number[]) => void;
}

export function AuthModal({
  open,
  initialTab = "login",
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const { language, t } = useTranslation();
  const setSession = useAuthStore((s) => s.setSession);

  const [tab, setTab] = useState<"login" | "register">(initialTab);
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBox, setErrorBox] = useState<NormalizedUiError | null>(null);

  if (!open) return null;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBox(null);

    if (tab === "register" && password !== confirmPassword) {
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
      let loginResult: LoginResponseDto;

      if (tab === "register") {
        await authApi.register(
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
        loginResult = await authApi.login(
          {
            login: email,
            password,
            fastLogin: rememberMe,
          },
          language
        );
      } else {
        loginResult = await authApi.login(
          {
            login: loginInput,
            password,
            fastLogin: rememberMe,
            ...(honeypotWebsite ? { website: honeypotWebsite } : {}),
          },
          language
        );
      }

      setSession(loginResult, "local_only");
      telemetry.setBearerToken(loginResult.token);
      telemetry.track({
        eventType: tab === "register" ? "auth_register" : "auth_login",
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
    } catch (err) {
      setErrorBox(ErrorMapper.normalize(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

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
            {tab === "login"
              ? t("ui.auth.tab_login", "Entrar")
              : t("ui.auth.tab_register", "Criar Conta")}
          </h2>
          <p className="mt-0.5 text-xs text-white/75">
            {t(
              "ui.auth.modal_subtitle",
              "Salve seu progresso, envie fotos, vídeos e novos marcadores."
            )}
          </p>
        </div>

        <div className="p-5">
          {/* GTA 6 Tabs (Pure white active bar) */}
          <div className="mb-4 grid grid-cols-2 rounded border border-white/15 bg-black/30 p-0.5">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setErrorBox(null);
                setConfirmPassword("");
              }}
              className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${tab === "login"
                ? "bg-white text-[#141026]"
                : "text-white/65 hover:text-white"
                }`}
            >
              {t("ui.auth.tab_login", "Entrar")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setErrorBox(null);
                setConfirmPassword("");
              }}
              className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${tab === "register"
                ? "bg-white text-[#141026]"
                : "text-white/65 hover:text-white"
                }`}
            >
              {t("ui.auth.tab_register", "Criar Conta")}
            </button>
          </div>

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

          <form
            method="post"
            autoComplete="on"
            onSubmit={handleSubmit}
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
            {tab === "login" ? (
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
                    {t("ui.auth.display_name_label", "Nome de exibição (opcional)")}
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
                  minLength={tab === "register" ? 8 : 1}
                  autoComplete={
                    tab === "login" ? "current-password" : "new-password"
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
              {tab === "register" && (
                <p className="mt-1 text-[11px] text-white/50">
                  {t(
                    "ui.auth.password_hint",
                    "Mínimo de 8 caracteres. Use a sugestão de senha forte do navegador."
                  )}
                </p>
              )}
            </div>

            {tab === "register" && (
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

            {tab === "register" && (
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
                (tab === "register" &&
                  (!acceptedTerms ||
                    !confirmPassword ||
                    password !== confirmPassword))
              }
              className="font-gta mt-1 h-10 w-full cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
            >
              {isSubmitting
                ? t("ui.common.wait", "Aguarde...")
                : tab === "login"
                  ? t("ui.auth.tab_login", "Entrar")
                  : t("ui.auth.tab_register", "Criar Conta")}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
