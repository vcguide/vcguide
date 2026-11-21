"use client";

import { AlertCircle, Cloud, Lock, Mail, User, X } from "lucide-react";
import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { AuthApiService } from "@/services/api/AuthApiService";
import { ChecklistApiService } from "@/services/api/ChecklistApiService";
import { ErrorMapper, type NormalizedUiError } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import type { LoginResponseDto } from "@/types/config";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (loginData: LoginResponseDto, cloudPinIds: number[]) => void;
}

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const { language, t } = useTranslation();
  const authApi = useMemo(() => new AuthApiService(), []);
  const checklistApi = useMemo(() => new ChecklistApiService(), []);
  const setSession = useAuthStore((s) => s.setSession);

  const [tab, setTab] = useState<"login" | "register">("login");
  const [loginInput, setLoginInput] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBox, setErrorBox] = useState<NormalizedUiError | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBox(null);
    setIsSubmitting(true);

    try {
      let loginResult: LoginResponseDto;

      if (tab === "register") {
        await authApi.register(
          {
            username,
            email,
            password,
            displayName: displayName.trim() || undefined,
            preferredLanguage: language,
            fastLogin: true,
          },
          language
        );
        loginResult = await authApi.login(
          {
            login: email,
            password,
            fastLogin: true,
          },
          language
        );
      } else {
        loginResult = await authApi.login(
          {
            login: loginInput,
            password,
            fastLogin: true,
          },
          language
        );
      }

      setSession(loginResult, "local_only");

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 text-zinc-100 shadow-2xl">
        {/* Vice City Sunset Header */}
        <div className="relative bg-gradient-to-br from-fuchsia-600 via-rose-500 to-orange-500 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de login"
            className="absolute top-3.5 right-3.5 rounded-full bg-black/25 p-1.5 text-white/90 transition hover:bg-black/40"
          >
            <X className="size-4" />
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-white/90 uppercase">
            <Cloud className="size-3.5" />
            GTA6Maps Brasil
          </div>
          <h2 id="auth-modal-title" className="mt-1 text-lg font-bold text-white">
            {t("ui.auth.modal_title", "Conta & Sincronização na Nuvem")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-white/90">
            {t(
              "ui.auth.modal_subtitle",
              "O login é 100% opcional: seu progresso já fica salvo no navegador. Entre se quiser salvar no PostgreSQL/Redis e sincronizar entre celular e PC."
            )}
          </p>
        </div>

        <div className="p-5">
          {/* Tabs */}
          <div className="mb-4 grid grid-cols-2 rounded-xl border border-white/10 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setErrorBox(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                tab === "login"
                  ? "bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t("ui.auth.tab_login", "Entrar")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setErrorBox(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                tab === "register"
                  ? "bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t("ui.auth.tab_register", "Criar Conta")}
            </button>
          </div>

          {errorBox && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
                <div className="flex-1">
                  <div className="font-semibold text-red-100">
                    {errorBox.title}
                  </div>
                  <p className="mt-0.5">{errorBox.message}</p>
                  {errorBox.invalidParams && errorBox.invalidParams.length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-red-300">
                      {errorBox.invalidParams.map((p, idx) => (
                        <li key={idx}>
                          <span className="font-mono">{p.name}</span>: {p.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                  {errorBox.incidentId && errorBox.incidentId !== "unknown" && (
                    <div className="mt-1 text-[10px] text-red-300/80">
                      {t("ui.error.incident_prefix", "Código do incidente")}:{" "}
                      {errorBox.incidentId}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {tab === "login" ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  {t("ui.auth.login_label", "@Usuário ou E-mail")}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-500" />
                  <input
                    type="text"
                    required
                    value={loginInput}
                    onChange={(e) => setLoginInput(e.target.value)}
                    placeholder="@usuario ou email@exemplo.com"
                    className="h-9 w-full rounded-lg border border-white/15 bg-zinc-900 pr-3 pl-9 text-sm text-white placeholder:text-zinc-500 focus:border-pink-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    {t("ui.auth.username_label", "@Usuário único")}
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-500" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="@seu_nick"
                      className="h-9 w-full rounded-lg border border-white/15 bg-zinc-900 pr-3 pl-9 text-sm text-white placeholder:text-zinc-500 focus:border-pink-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    {t("ui.auth.email_label", "E-mail obrigatório")}
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com.br"
                      className="h-9 w-full rounded-lg border border-white/15 bg-zinc-900 pr-3 pl-9 text-sm text-white placeholder:text-zinc-500 focus:border-pink-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    {t("ui.auth.display_name_label", "Nome de exibição (opcional)")}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex: Lucia Caminos"
                    className="h-9 w-full rounded-lg border border-white/15 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-pink-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                {t("ui.auth.password_label", "Senha")}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-500" />
                <input
                  type="password"
                  required
                  minLength={tab === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-9 w-full rounded-lg border border-white/15 bg-zinc-900 pr-3 pl-9 text-sm text-white placeholder:text-zinc-500 focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 h-10 w-full cursor-pointer rounded-xl bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {isSubmitting
                ? "Processando..."
                : tab === "login"
                  ? t("ui.auth.submit_login", "Entrar na Conta")
                  : t("ui.auth.submit_register", "Criar Conta Gratuita")}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
