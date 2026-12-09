"use client";

import { Cookie, ShieldCheck, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";

const CONSENT_STORAGE_KEY = "gta6maps-consent-v1";

interface ConsentState {
  essential: true;
  analytics: boolean;
  ads: boolean;
  updatedAt: number;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function applyGoogleConsentMode(consent: {
  analytics: boolean;
  ads: boolean;
}): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  window.gtag("consent", "update", {
    ad_storage: consent.ads ? "granted" : "denied",
    ad_user_data: consent.ads ? "granted" : "denied",
    ad_personalization: consent.ads ? "granted" : "denied",
    analytics_storage: consent.analytics ? "granted" : "denied",
  });
}

function readStoredConsent(): ConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    if (raw === "accepted") {
      return { essential: true, analytics: true, ads: true, updatedAt: Date.now() };
    }
    const parsed = JSON.parse(raw) as Partial<ConsentState> | null;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      essential: true,
      analytics: parsed.analytics === true,
      ads: parsed.ads === true,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function CookieConsentBanner() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const [adsConsent, setAdsConsent] = useState(false);

  useEffect(() => {
    const onWelcomeVisibility = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setWelcomeOpen(Boolean(detail?.open));
    };
    const onAnnouncementVisibility = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setAnnouncementOpen(Boolean(detail?.open));
    };
    window.addEventListener("gta6maps:welcome-visibility", onWelcomeVisibility);
    window.addEventListener(
      "vcguide:announcement-visibility",
      onAnnouncementVisibility
    );
    return () => {
      window.removeEventListener(
        "gta6maps:welcome-visibility",
        onWelcomeVisibility
      );
      window.removeEventListener(
        "vcguide:announcement-visibility",
        onAnnouncementVisibility
      );
    };
  }, []);

  useEffect(() => {
    const existing = readStoredConsent();
    if (existing) {
      applyGoogleConsentMode({
        analytics: existing.analytics,
        ads: existing.ads,
      });
      return undefined;
    }

    const timer = window.setTimeout(() => setVisible(true), 800);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const reopen = () => {
      const existing = readStoredConsent();
      setAnalyticsConsent(existing?.analytics ?? false);
      setAdsConsent(existing?.ads ?? false);
      setShowCustomize(true);
      setVisible(true);
    };
    window.addEventListener("gta6maps:open-cookie-settings", reopen);
    window.addEventListener("vcguide:open-cookie-settings", reopen);
    return () => {
      window.removeEventListener("gta6maps:open-cookie-settings", reopen);
      window.removeEventListener("vcguide:open-cookie-settings", reopen);
    };
  }, []);

  const persistConsent = (analytics: boolean, ads: boolean) => {
    const payload: ConsentState = {
      essential: true,
      analytics,
      ads,
      updatedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
      applyGoogleConsentMode({ analytics, ads });
      window.dispatchEvent(
        new CustomEvent("vcguide:consent-updated", { detail: payload })
      );
      window.dispatchEvent(
        new CustomEvent("gta6maps:consent-updated", { detail: payload })
      );
    } catch {
      /* Ignore storage errors */
    }
    setShowCustomize(false);
    setVisible(false);
  };

  if (!visible || welcomeOpen || announcementOpen) return null;

  return (
    <div
      role="dialog"
      aria-label={t("ui.consent.aria_label", "Preferências de privacidade e cookies")}
      className="fixed bottom-3 left-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 rounded-lg border border-white/25 bg-[#141026]/96 p-4 text-white shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded border border-sky-400/30 bg-sky-400/15 text-sky-300">
          <Cookie className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-gta flex items-center gap-1.5 text-sm font-extrabold tracking-wider text-white uppercase">
            <ShieldCheck className="size-4 text-sky-300" />
            {t("ui.consent.title", "Privacidade, Cookies e Anúncios")}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-white/75">
            {t(
              "ui.consent.desc_prefix",
              "Usamos cookies essenciais para salvar seu progresso no mapa e, apenas mediante sua escolha, cookies de análise e publicidade (Google AdSense) que mantêm o projeto gratuito. Consulte nossos"
            )}{" "}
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

          {showCustomize && (
            <div className="mt-3 space-y-2 rounded-md border border-white/15 bg-black/35 p-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-white">
                    {t("ui.consent.essential_title", "Cookies Essenciais & Progresso Local")}
                  </div>
                  <div className="text-[11px] text-white/60">
                    {t(
                      "ui.consent.essential_desc",
                      "Mantêm sua sessão autenticada, idioma, marcadores pessoais e checklist no navegador."
                    )}
                  </div>
                </div>
                <span className="shrink-0 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 uppercase">
                  {t("ui.consent.always_active", "Sempre ativo")}
                </span>
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-white/10 pt-2">
                <div>
                  <div className="font-bold text-white">
                    {t("ui.consent.analytics_title", "Análise e Desempenho (Telemetria)")}
                  </div>
                  <div className="text-[11px] text-white/60">
                    {t(
                      "ui.consent.analytics_desc",
                      "Registra métricas anônimas e agregadas para otimizar rotas e velocidade do mapa."
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsConsent}
                  onChange={(e) => setAnalyticsConsent(e.target.checked)}
                  className="mt-1 size-4 shrink-0 cursor-pointer accent-cyan-400"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-white/10 pt-2">
                <div>
                  <div className="font-bold text-white">
                    {t("ui.consent.ads_title", "Publicidade (Google AdSense)")}
                  </div>
                  <div className="text-[11px] text-white/60">
                    {t(
                      "ui.consent.ads_desc",
                      "Permite cookies de anúncios personalizados para sustentar o servidor gratuito."
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={adsConsent}
                  onChange={(e) => setAdsConsent(e.target.checked)}
                  className="mt-1 size-4 shrink-0 cursor-pointer accent-pink-400"
                />
              </label>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => persistConsent(false, false)}
              className="font-gta h-8 cursor-pointer rounded border border-white/30 bg-white/5 px-3 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white/15"
            >
              {t("ui.consent.essential_only", "Apenas essenciais")}
            </button>

            {showCustomize ? (
              <button
                type="button"
                onClick={() => persistConsent(analyticsConsent, adsConsent)}
                className="font-gta h-8 cursor-pointer rounded border border-cyan-400/50 bg-cyan-500/20 px-3 text-xs font-bold tracking-wider text-cyan-200 uppercase transition hover:bg-cyan-500/35"
              >
                {t("ui.consent.save_preferences_btn", "Salvar preferências")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowCustomize(true)}
                className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-white/25 bg-white/5 px-3 text-xs font-bold tracking-wider text-white/85 uppercase transition hover:bg-white/15 hover:text-white"
              >
                <SlidersHorizontal className="size-3.5" />
                {t("ui.consent.customize_btn", "Personalizar")}
              </button>
            )}

            <button
              type="button"
              onClick={() => persistConsent(true, true)}
              className="font-gta h-8 cursor-pointer rounded bg-white px-4 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200"
            >
              {t("ui.consent.accept_all_cookies", "Aceitar tudo")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
