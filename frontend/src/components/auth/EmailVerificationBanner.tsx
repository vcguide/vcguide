"use client";

import {
  AlertCircle,
  CheckCircle2,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { useTranslation } from "@/context/TranslationContext";
import { authApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";

const BANNER_DISMISS_STORAGE_KEY = "vcguide-email-verify-banner-dismissed-v1";

function sanitizeOtpInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

/**
 * Non-blocking global banner and 6-digit verification modal reminding
 * existing active users with unverified emails to confirm their email address.
 * Supports `/?verify_email=1` email deep link and `vcguide:open-email-verify` event.
 */
export function EmailVerificationBanner() {
  const { language, t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const setUser = useAuthStore((s) => s.setUser);

  const hasVerifyParam = searchParams.get("verify_email") === "1";

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [modalManualOpen, setModalManualOpen] = useState(false);
  const [modalDismissedForDeepLink, setModalDismissedForDeepLink] =
    useState(false);
  const [authPromptDismissed, setAuthPromptDismissed] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [codeSent, setCodeSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [verifiedNotice, setVerifiedNotice] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const initTimer = window.setTimeout(() => {
      try {
        if (window.sessionStorage.getItem(BANNER_DISMISS_STORAGE_KEY) === "1") {
          setBannerDismissed(true);
        }
      } catch {
        /* Ignore storage restrictions */
      }
    }, 0);

    const onOpenVerifyModal = () => {
      setErrorMessage(null);
      setInfoMessage(null);
      setModalManualOpen(true);
    };
    window.addEventListener("vcguide:open-email-verify", onOpenVerifyModal);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("vcguide:open-email-verify", onOpenVerifyModal);
    };
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  if (!hasHydrated) return null;

  const needsVerification = Boolean(
    isAuthenticated && user && user.emailVerified === false
  );
  const modalOpen =
    needsVerification &&
    (modalManualOpen || (hasVerifyParam && !modalDismissedForDeepLink));

  const stripVerifyQueryParam = () => {
    if (!hasVerifyParam) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("verify_email");
    const nextQs = params.toString();
    router.replace(nextQs ? `${pathname}?${nextQs}` : pathname);
  };

  const handleCloseModal = () => {
    setModalManualOpen(false);
    setModalDismissedForDeepLink(true);
    setErrorMessage(null);
    stripVerifyQueryParam();
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem(BANNER_DISMISS_STORAGE_KEY, "1");
    } catch {
      /* Ignore storage restrictions */
    }
  };

  const handleSendCode = async () => {
    if (isSendingCode || cooldownSeconds > 0 || !user) return;
    setIsSendingCode(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const res = await authApi.requestMyEmailVerification(language);
      setCodeSent(true);
      setCooldownSeconds(res.resendCooldownSeconds || 60);
      setInfoMessage(
        t(
          "ui.email_verify_banner.code_sent",
          `Código de 6 dígitos enviado para ${user.email}. Confira sua caixa de entrada ou spam.`,
          { email: user.email }
        )
      );
    } catch (err) {
      if (err instanceof ApiProblemError) {
        const retryAfter = err.problem.context?.retryAfterSeconds;
        if (typeof retryAfter === "number" && retryAfter > 0) {
          setCooldownSeconds(Math.ceil(retryAfter));
        }
      }
      setErrorMessage(ErrorMapper.normalize(err, t).message);
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isConfirming || otpCode.length !== 6) return;
    setIsConfirming(true);
    setErrorMessage(null);

    try {
      const result = await authApi.confirmMyEmailVerification(
        otpCode,
        language
      );
      setUser(result.user);
      setModalManualOpen(false);
      setModalDismissedForDeepLink(true);
      setVerifiedNotice(true);
      stripVerifyQueryParam();
    } catch (err) {
      setErrorMessage(ErrorMapper.normalize(err, t).message);
    } finally {
      setIsConfirming(false);
    }
  };

  if (verifiedNotice) {
    return (
      <aside
        role="status"
        className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100vw-1.5rem)] max-w-lg -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-emerald-400/50 bg-[#141026]/95 px-4 py-3 text-white shadow-2xl backdrop-blur-xl"
      >
        <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
          <span>
            {t(
              "ui.email_verify_banner.verified_success",
              "E-mail verificado com sucesso! Enviamos sua mensagem de boas-vindas."
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setVerifiedNotice(false)}
          className="cursor-pointer rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </aside>
    );
  }

  /* If logged out and user clicked the email verification link (?verify_email=1) */
  if (!isAuthenticated && hasVerifyParam && !authPromptDismissed) {
    return (
      <>
        <aside
          role="dialog"
          aria-label={t(
            "ui.email_verify_banner.title",
            "Confirme seu e-mail"
          )}
          className="fixed bottom-4 left-1/2 z-45 flex w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-400/45 bg-[#1b1433]/96 px-4 py-3 text-white shadow-2xl backdrop-blur-xl"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5 text-xs text-white/85">
            <Mail className="size-4 shrink-0 text-violet-300" />
            <span>
              {t(
                "ui.email_verify_banner.signin_prompt",
                "Entre na sua conta para concluir a confirmação do seu e-mail."
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="font-gta cursor-pointer rounded-lg bg-gradient-to-r from-[#8b5cf6] to-[#ec4899] px-3 py-1.5 text-xs font-extrabold tracking-wider text-white uppercase shadow hover:brightness-110"
            >
              {t("ui.email_verify_banner.signin_cta", "Entrar para verificar")}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthPromptDismissed(true);
                stripVerifyQueryParam();
              }}
              aria-label={t("ui.email_verify_banner.dismiss", "Mais tarde")}
              className="cursor-pointer rounded p-1 text-white/55 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </aside>

        <AuthModal
          open={authModalOpen}
          initialTab="login"
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={() => {
            setAuthModalOpen(false);
          }}
        />
      </>
    );
  }

  if (!needsVerification || !user) return null;

  return (
    <>
      {!bannerDismissed && !modalOpen && (
        <aside
          aria-label={t(
            "ui.email_verify_banner.title",
            "Confirme seu e-mail"
          )}
          className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/45 bg-gradient-to-r from-[#1e1538]/96 via-[#151029]/96 to-[#251742]/96 px-4 py-3 text-white shadow-[0_12px_40px_rgba(15,10,35,0.7)] backdrop-blur-xl"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-300">
              <ShieldCheck className="size-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="font-gta text-xs font-extrabold tracking-wider text-amber-200 uppercase">
                {t("ui.email_verify_banner.title", "Confirme seu e-mail")}
              </p>
              <p className="text-[11px] leading-relaxed text-white/80">
                {t(
                  "ui.email_verify_banner.description",
                  `Sua conta (@${user.username}) está ativa, mas ${user.email} ainda não foi verificado. Confirme para proteger sua conta e receber seu e-mail de boas-vindas.`,
                  { username: user.username, email: user.email }
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setInfoMessage(null);
                setModalManualOpen(true);
              }}
              className="font-gta cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-amber-300"
            >
              {t("ui.email_verify_banner.cta", "Verificar e-mail")}
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label={t("ui.email_verify_banner.dismiss", "Mais tarde")}
              className="cursor-pointer rounded p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </aside>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vcg-email-verify-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-violet-400/35 bg-gradient-to-b from-[#1d1538] to-[#130e24] p-6 text-white shadow-2xl">
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label={t("ui.common.close", "Fechar")}
              className="absolute top-4 right-4 cursor-pointer rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>

            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex size-10 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-500/20 text-violet-300">
                <Mail className="size-5" />
              </div>
              <div>
                <h2
                  id="vcg-email-verify-heading"
                  className="font-gta text-lg font-extrabold tracking-wider text-white uppercase"
                >
                  {t(
                    "ui.email_verify_banner.modal_title",
                    "Confirmar endereço de e-mail"
                  )}
                </h2>
                <p className="font-mono text-xs text-sky-300">{user.email}</p>
              </div>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-white/80">
              {t(
                "ui.email_verify_banner.modal_subtitle",
                `Enviaremos um código de 6 dígitos para ${user.email} para confirmar que este endereço pertence a você.`,
                { email: user.email }
              )}
            </p>

            {infoMessage && (
              <div className="mb-3 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs text-sky-100">
                {infoMessage}
              </div>
            )}

            {errorMessage && (
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="mb-4">
              <button
                type="button"
                disabled={isSendingCode || cooldownSeconds > 0}
                onClick={() => void handleSendCode()}
                className="font-gta inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-violet-400/45 bg-violet-500/20 px-4 py-2.5 text-xs font-extrabold tracking-wider text-violet-100 uppercase transition hover:bg-violet-500/35 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <RefreshCw
                  className={`size-3.5 ${isSendingCode ? "animate-spin" : ""}`}
                />
                {isSendingCode
                  ? t("ui.email_verify_banner.sending", "Enviando...")
                  : cooldownSeconds > 0
                    ? t(
                        "ui.auth.resend_wait",
                        `Reenviar em ${cooldownSeconds}s`,
                        { seconds: cooldownSeconds }
                      )
                    : codeSent
                      ? t("ui.auth.resend_code", "Reenviar código")
                      : t(
                          "ui.email_verify_banner.send_code",
                          "Enviar código de 6 dígitos"
                        )}
              </button>
            </div>

            <form
              onSubmit={(e) => void handleConfirmCode(e)}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/75">
                  {t("ui.email_verify_banner.code_label", "Código de 6 dígitos")}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(sanitizeOtpInput(e.target.value))}
                  placeholder={t(
                    "ui.email_verify_banner.code_placeholder",
                    "000000"
                  )}
                  className="h-11 w-full rounded-lg border border-white/20 bg-black/45 px-3 text-center font-mono text-lg font-bold tracking-[0.4em] text-white placeholder:text-white/25 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isConfirming || otpCode.length !== 6}
                className="font-gta h-11 w-full cursor-pointer rounded-lg bg-gradient-to-r from-[#8b5cf6] to-[#ec4899] text-xs font-extrabold tracking-wider text-white uppercase shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isConfirming
                  ? t("ui.email_verify_banner.confirming", "Confirmando...")
                  : t("ui.email_verify_banner.confirm", "Confirmar e-mail")}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
