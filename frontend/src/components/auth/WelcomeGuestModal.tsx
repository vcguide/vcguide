"use client";

import { Cloud, Compass, ShieldCheck, UserPlus, X } from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";

interface WelcomeGuestModalProps {
  open: boolean;
  onCreateAccount: () => void;
  onLogin: () => void;
  onContinueAnonymous: () => void;
}

/**
 * First-visit welcome prompt asking new visitors whether they want to create
 * an account (cloud sync + community features) or continue anonymously.
 */
export function WelcomeGuestModal({
  open,
  onCreateAccount,
  onLogin,
  onContinueAnonymous,
}: WelcomeGuestModalProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090714]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-guest-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-lg border border-white/15 bg-[#141026] text-white shadow-2xl">
        {/* Header gradient bar */}
        <div
          className="relative px-6 pt-6 pb-5"
          style={{
            backgroundImage:
              "linear-gradient(135deg, rgba(91, 61, 168, 0.72) 0%, rgba(34, 24, 68, 0.92) 100%)",
          }}
        >
          <button
            type="button"
            onClick={onContinueAnonymous}
            aria-label={t(
              "ui.welcome.close_anonymous",
              "Fechar e continuar anônimo"
            )}
            className="absolute top-4 right-4 rounded p-1.5 text-white/65 transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>

          <p className="font-gta text-[11px] font-bold tracking-[0.2em] text-sky-300 uppercase">
            VC GUIDE · LEONIDA &amp; VICE CITY
          </p>
          <h2
            id="welcome-guest-title"
            className="font-gta mt-1.5 text-2xl font-extrabold tracking-wide text-white uppercase"
          >
            {t("ui.welcome.title", "Como você deseja explorar?")}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-white/75">
            {t(
              "ui.welcome.subtitle",
              "Você pode criar uma conta gratuita para salvar tudo na nuvem ou navegar livremente de forma anônima."
            )}
          </p>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          <div className="space-y-2.5 rounded-md border border-white/10 bg-[#0d0a1a]/80 p-3.5 text-xs text-white/80">
            <div className="flex items-start gap-2.5">
              <Cloud className="mt-0.5 size-4 shrink-0 text-sky-400" />
              <div>
                <p className="font-semibold text-white">
                  {t(
                    "ui.welcome.benefit_cloud_title",
                    "Progresso salvo na nuvem"
                  )}
                </p>
                <p className="text-[11px] text-white/60">
                  {t(
                    "ui.welcome.benefit_cloud_desc",
                    "Sincronize seus locais encontrados entre PC e celular."
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">
                  {t(
                    "ui.welcome.benefit_community_title",
                    "Fotos, vídeos e dicas da comunidade"
                  )}
                </p>
                <p className="text-[11px] text-white/60">
                  {t(
                    "ui.welcome.benefit_community_desc",
                    "Envie novos marcadores, fotos do jogo e acompanhe seu perfil."
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Compass className="mt-0.5 size-4 shrink-0 text-violet-300" />
              <div>
                <p className="font-semibold text-white">
                  {t(
                    "ui.welcome.benefit_guest_title",
                    "Modo anônimo liberado"
                  )}
                </p>
                <p className="text-[11px] text-white/60">
                  {t(
                    "ui.welcome.benefit_guest_desc",
                    "Explore todo o mapa sem cadastro (progresso salvo apenas neste navegador)."
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onCreateAccount}
              className="font-gta inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-white px-4 py-2.5 text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow-lg transition hover:bg-sky-200"
            >
              <UserPlus className="size-4" />
              {t("ui.welcome.create_account", "Criar Conta Grátis")}
            </button>

            <button
              type="button"
              onClick={onContinueAnonymous}
              className="font-gta inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-bold tracking-wider text-white/85 uppercase transition hover:bg-white/10 hover:text-white"
            >
              {t("ui.welcome.anonymous", "Continuar de Forma Anônima")}
            </button>
          </div>

          <div className="pt-1 text-center text-xs text-white/55">
            {t("ui.welcome.already_account", "Já possui uma conta?")}{" "}
            <button
              type="button"
              onClick={onLogin}
              className="font-semibold text-sky-300 underline-offset-2 hover:text-sky-200 hover:underline"
            >
              {t("ui.welcome.login_now", "Entrar agora")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
