"use client";

import { CheckCircle2, Gift, Megaphone, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import type { TemporaryAnnouncementConfigDto } from "@/types/config";

const STORAGE_KEY_PREFIX = "vcguide-announcement-read:";

export function isAnnouncementActive(
  config?: TemporaryAnnouncementConfigDto | null,
  nowMs: number = Date.now()
): boolean {
  if (!config || !config.enabled) return false;
  const startMs = Date.parse(config.startsAt);
  const endMs = Date.parse(config.expiresAt);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false;
  return nowMs >= startMs && nowMs <= endMs;
}

interface TemporaryAnnouncementModalProps {
  announcement?: TemporaryAnnouncementConfigDto;
}

export function TemporaryAnnouncementModal({
  announcement,
}: TemporaryAnnouncementModalProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const storageKey = announcement?.id
    ? `${STORAGE_KEY_PREFIX}${announcement.id}`
    : null;

  useEffect(() => {
    if (!announcement || !storageKey || typeof window === "undefined") {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      if (!isAnnouncementActive(announcement, Date.now())) {
        return;
      }
      try {
        const alreadyRead = window.localStorage.getItem(storageKey) === "1";
        if (!alreadyRead) {
          setOpen(true);
        }
      } catch {
        setOpen(true);
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [announcement, storageKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("vcguide:announcement-visibility", {
        detail: { open },
      })
    );
  }, [open]);

  const markAsReadAndClose = useCallback(
    (reason: "ok" | "register" | "close") => {
      if (storageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey, "1");
        } catch {
          /* Ignore storage errors */
        }
      }
      setOpen(false);
      if (reason === "ok" || reason === "close") {
        telemetry.trackButtonClick(
          "announcement_ok_ack",
          "temporary_announcement"
        );
      }
    },
    [storageKey]
  );

  const handleOpenRegister = useCallback(() => {
    markAsReadAndClose("register");
    telemetry.trackButtonClick(
      "announcement_register_cta",
      "temporary_announcement"
    );
    if (typeof window !== "undefined") {
      const ev = new CustomEvent("vcguide:open-auth", {
        cancelable: true,
        detail: { tab: "register" },
      });
      window.dispatchEvent(ev);
      if (!ev.defaultPrevented) {
        router.push("/?auth=register");
      }
    }
  }, [markAsReadAndClose, router]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        markAsReadAndClose("close");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, markAsReadAndClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#090714]/82 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vcguide-announcement-title"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-pink-400/35 bg-[#141026] text-white shadow-[0_0_45px_rgba(236,72,153,0.22)]">
        {/* Header */}
        <div
          className="relative border-b border-white/10 px-6 pt-6 pb-5"
          style={{
            backgroundImage:
              "linear-gradient(135deg, rgba(236, 72, 153, 0.28) 0%, rgba(91, 61, 168, 0.72) 55%, rgba(20, 16, 38, 0.96) 100%)",
          }}
        >
          <button
            type="button"
            onClick={() => markAsReadAndClose("close")}
            aria-label={t("ui.announcement.close_aria", "Fechar comunicado")}
            className="absolute top-4 right-4 cursor-pointer rounded p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/40 bg-pink-500/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-pink-200 uppercase">
            <Megaphone className="size-3" />
            <span>{t("ui.announcement.badge", "Comunicado Oficial")}</span>
          </div>

          <h2
            id="vcguide-announcement-title"
            className="font-gta mt-2.5 flex items-center gap-2 text-2xl font-extrabold tracking-wide text-white uppercase"
          >
            <Gift className="size-5 shrink-0 text-amber-300" />
            <span>
              {t("ui.announcement.title", "Aviso Importante sobre sua Conta")}
            </span>
          </h2>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          <div className="space-y-3 rounded-lg border border-white/12 bg-[#0d0a1a]/90 p-4 text-sm leading-relaxed text-white/90">
            <p>
              {t(
                "ui.announcement.body_before",
                "Tivemos um problema recentemente com a nossa hospedagem. Caso você tivesse uma conta registrada, convidamos-o para se "
              )}
              <button
                type="button"
                onClick={handleOpenRegister}
                className="cursor-pointer font-bold text-pink-300 underline decoration-pink-400/80 decoration-2 underline-offset-4 transition hover:text-amber-300 hover:decoration-amber-300"
              >
                {t("ui.announcement.register_link", "registrar novamente")}
              </button>
              {t(
                "ui.announcement.body_after",
                " utilizando o mesmo @, e você irá ganhar uma recompensa extraordinária dentro do VC Guide permanentemente."
              )}
            </p>
            <p className="text-xs font-semibold tracking-wide text-sky-300">
              {t("ui.announcement.signature", "Atenciosamente, equipe VC Guide.")}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleOpenRegister}
              className="font-gta inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] px-4 py-2.5 text-sm font-extrabold tracking-wider text-white uppercase shadow-lg transition hover:brightness-110"
            >
              <UserPlus className="size-4" />
              {t("ui.announcement.register_cta", "Registrar Agora")}
            </button>

            <button
              type="button"
              onClick={() => markAsReadAndClose("ok")}
              className="font-gta inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/25 bg-white px-4 py-2.5 text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-100"
            >
              <CheckCircle2 className="size-4" />
              {t("ui.announcement.ok_cta", "OK, entendi")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
