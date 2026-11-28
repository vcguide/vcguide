"use client";

import { Cookie, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";

const CONSENT_STORAGE_KEY = "gta6maps-consent-v1";

interface ConsentState {
  essential: true;
  analytics: boolean;
  ads: boolean;
  termsAccepted: boolean;
  updatedAt: number;
}

export function CookieConsentBanner() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  useEffect(() => {
    const onWelcomeVisibility = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setWelcomeOpen(Boolean(detail?.open));
    };
    window.addEventListener("gta6maps:welcome-visibility", onWelcomeVisibility);
    return () =>
      window.removeEventListener(
        "gta6maps:welcome-visibility",
        onWelcomeVisibility
      );
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!raw) {
        const timer = window.setTimeout(() => setVisible(true), 800);
        return () => window.clearTimeout(timer);
      }
    } catch {
      /* Ignore storage access restrictions */
    }
    return undefined;
  }, []);

  useEffect(() => {
    const reopen = () => setVisible(true);
    window.addEventListener("gta6maps:open-cookie-settings", reopen);
    return () =>
      window.removeEventListener("gta6maps:open-cookie-settings", reopen);
  }, []);

  const saveConsent = (acceptAll: boolean) => {
    const payload: ConsentState = {
      essential: true,
      analytics: acceptAll,
      ads: acceptAll,
      termsAccepted: true,
      updatedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(
        new CustomEvent("gta6maps:consent-updated", { detail: payload })
      );
    } catch {
      /* Ignore storage errors */
    }
    setVisible(false);
  };

  if (!visible || welcomeOpen) return null;

  return (
    <div
      role="dialog"
      aria-label={t("ui.consent.aria_label", "Consentimento de cookies e termos")}
      className="fixed bottom-3 left-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 rounded-lg border border-white/25 bg-[#141026]/96 p-4 text-white shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded border border-sky-400/30 bg-sky-400/15 text-sky-300">
          <Cookie className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-gta flex items-center gap-1.5 text-sm font-extrabold tracking-wider text-white uppercase">
            <ShieldCheck className="size-4 text-sky-300" />
            {t("ui.consent.title", "Privacidade, Cookies e Termos")}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-white/75">
            {t(
              "ui.consent.desc_prefix",
              "Usamos cookies essenciais para salvar seu progresso no mapa e, com sua permissão, cookies de análise e publicidade (Google AdSense) que mantêm o projeto gratuito. Consulte nossos"
            )}{" "}
            <Link
              href="/termos"
              className="font-semibold text-sky-300 underline hover:text-white"
            >
              {t("ui.consent.terms_link", "Termos de Uso")}
            </Link>
            ,{" "}
            <Link
              href="/privacidade"
              className="font-semibold text-sky-300 underline hover:text-white"
            >
              {t("ui.consent.privacy_link", "Política de Privacidade")}
            </Link>{" "}
            {t("ui.consent.and", "e")}{" "}
            <Link
              href="/cookies"
              className="font-semibold text-sky-300 underline hover:text-white"
            >
              {t("ui.consent.cookies_link", "Cookies")}
            </Link>
            .
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => saveConsent(false)}
              className="font-gta h-8 cursor-pointer rounded border border-white/25 bg-white/5 px-3 text-xs font-bold tracking-wider text-white/85 uppercase transition hover:bg-white/15 hover:text-white"
            >
              {t("ui.consent.essential_only", "Apenas essenciais")}
            </button>
            <button
              type="button"
              onClick={() => saveConsent(true)}
              className="font-gta h-8 cursor-pointer rounded bg-white px-4 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200"
            >
              {t("ui.consent.accept_all", "Aceitar termos e cookies")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
