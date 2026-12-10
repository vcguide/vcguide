"use client";

import { Cloud, Sparkles, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { useAuthStore } from "@/store/useAuthStore";

const NUDGE_DISMISS_STORAGE_KEY = "vcguide-account-nudge-dismissed-at";
const NUDGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const DWELL_TRIGGER_MS = 75_000;

interface GuestAccountNudgeProps {
  foundCount: number;
  hasUserAction: boolean;
  suppressed: boolean;
  onCreateAccount: () => void;
}

/**
 * Contextual, non-blocking floating prompt encouraging guest players to
 * create a free account once they interact with the map or browse for a bit.
 */
export function GuestAccountNudge({
  foundCount,
  hasUserAction,
  suppressed,
  onCreateAccount,
}: GuestAccountNudgeProps) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  const [dismissed, setDismissed] = useState(true);
  const [dwellReached, setDwellReached] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const initTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(NUDGE_DISMISS_STORAGE_KEY);
        if (!raw) {
          setDismissed(false);
          return;
        }
        const dismissedAt = Number(raw);
        setDismissed(
          Number.isFinite(dismissedAt) &&
            Date.now() - dismissedAt < NUDGE_COOLDOWN_MS
        );
      } catch {
        setDismissed(false);
      }
    }, 500);

    const dwellTimer = window.setTimeout(() => {
      setDwellReached(true);
    }, DWELL_TRIGGER_MS);

    return () => {
      window.clearTimeout(initTimer);
      window.clearTimeout(dwellTimer);
    };
  }, []);

  const triggered = foundCount >= 2 || hasUserAction || dwellReached;
  const visible =
    authHydrated && !isAuthenticated && !dismissed && !suppressed && triggered;

  if (!visible) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(
        NUDGE_DISMISS_STORAGE_KEY,
        String(Date.now())
      );
    } catch {
      /* Ignore storage quota errors */
    }
    telemetry.trackButtonClick("guest_nudge_dismiss", "map_floating_nudge");
  };

  const handleCta = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(
        NUDGE_DISMISS_STORAGE_KEY,
        String(Date.now())
      );
    } catch {
      /* Ignore storage quota errors */
    }
    telemetry.trackButtonClick("guest_nudge_register", "map_floating_nudge");
    onCreateAccount();
  };

  const title =
    foundCount > 0
      ? t(
          "ui.nudge.title_progress",
          `Proteja seus ${foundCount} locais marcados`,
          { count: foundCount }
        )
      : t("ui.nudge.title_default", "Salve seu progresso 100% na nuvem");

  const body =
    foundCount > 0
      ? t(
          "ui.nudge.body_progress",
          "Seu progresso está salvo apenas neste navegador. Crie sua conta grátis para sincronizar entre PC e celular e desbloquear conquistas exclusivas."
        )
      : t(
          "ui.nudge.body_default",
          "Crie sua conta grátis para sincronizar checklists entre PC e celular, salvar rotas personalizadas e ganhar conquistas no seu perfil @."
        );

  return (
    <aside
      aria-label={title}
      className="fixed right-3 bottom-20 z-30 w-[calc(100vw-1.5rem)] max-w-sm rounded-xl border border-pink-400/40 bg-gradient-to-br from-[#1f163c]/96 via-[#141026]/97 to-[#28143b]/96 p-4 text-white shadow-[0_12px_38px_rgba(236,72,153,0.25)] backdrop-blur-xl md:right-4 md:bottom-5"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label={t("ui.nudge.dismiss_aria", "Lembrar depois")}
        className="absolute top-2.5 right-2.5 cursor-pointer rounded p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
      >
        <X className="size-3.5" />
      </button>

      <div className="flex items-start gap-3 pr-5">
        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-pink-400/35 bg-gradient-to-br from-pink-500/25 to-violet-500/25 text-pink-300 shadow-inner">
          <Cloud className="size-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-sky-200 uppercase">
            <Sparkles className="size-2.5 text-amber-300" />
            <span>{t("ui.nudge.badge", "Conta Grátis · 15s")}</span>
          </div>

          <h3 className="font-gta text-sm font-extrabold tracking-wide text-white uppercase">
            {title}
          </h3>
          <p className="text-[11px] leading-relaxed text-white/75">{body}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleCta}
        className="font-gta mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] px-3.5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-lg transition hover:brightness-110"
      >
        <UserPlus className="size-3.5" />
        <span>{t("ui.nudge.cta", "Criar Conta Grátis")}</span>
      </button>
    </aside>
  );
}
