"use client";

import { Cloud, CloudDownload, HardDrive, Merge, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import type { CloudSyncMode } from "@/services/api/ChecklistApiService";

interface SyncProgressDialogProps {
  open: boolean;
  username: string;
  localCount: number;
  cloudCount: number;
  onConfirmChoice: (mode: "merge" | "cloud_only" | "keep_local_only") => Promise<void>;
}

export function SyncProgressDialog({
  open,
  username,
  localCount,
  cloudCount,
  onConfirmChoice,
}: SyncProgressDialogProps) {
  const { t } = useTranslation();
  const [busyMode, setBusyMode] = useState<string | null>(null);

  if (!open) return null;

  const choose = async (mode: CloudSyncMode | "keep_local_only") => {
    if (busyMode) return;
    setBusyMode(mode);
    try {
      if (mode === "keep_local_only") {
        await onConfirmChoice("keep_local_only");
      } else if (mode === "merge") {
        await onConfirmChoice("merge");
      } else {
        await onConfirmChoice("cloud_only");
      }
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-dialog-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 text-zinc-100 shadow-2xl">
        <div className="bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white/90">
            <Sparkles className="size-3.5" />@{username}
          </div>
          <h2 id="sync-dialog-title" className="mt-1 text-lg font-bold text-white">
            {t("ui.sync.title", "Sincronizar Progresso com a Nuvem?")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-white/90">
            {t(
              "ui.sync.subtitle",
              "Identificamos progresso neste navegador e/ou na sua conta. Escolha como deseja continuar:"
            )}
          </p>
        </div>

        <div className="p-5">
          {/* Side-by-side comparison */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <HardDrive className="size-3.5 text-amber-400" />
                {t("ui.sync.local_count", "Neste navegador")}
              </div>
              <div className="mt-1 text-2xl font-bold text-white">
                {localCount}
              </div>
              <div className="text-[11px] text-zinc-500">locais marcados</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Cloud className="size-3.5 text-pink-400" />
                {t("ui.sync.cloud_count", "Na sua conta (nuvem)")}
              </div>
              <div className="mt-1 text-2xl font-bold text-white">
                {cloudCount}
              </div>
              <div className="text-[11px] text-zinc-500">locais salvos</div>
            </div>
          </div>

          {/* 3 explicit choices */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("merge")}
              className="flex w-full cursor-pointer items-start gap-3 rounded-xl bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 p-3.5 text-left text-white shadow-lg transition hover:opacity-95 disabled:opacity-60"
            >
              <Merge className="mt-0.5 size-5 shrink-0" />
              <div>
                <div className="text-sm font-bold">
                  {t(
                    "ui.sync.option_merge",
                    "Sim, sincronizar e mesclar tudo (Recomendado)"
                  )}
                </div>
                <p className="mt-0.5 text-xs text-white/90">
                  {t(
                    "ui.sync.option_merge_desc",
                    "Une os locais marcados aqui e na nuvem sem perder nenhum progresso."
                  )}
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("cloud_only")}
              className="flex w-full cursor-pointer items-start gap-3 rounded-xl border border-white/15 bg-zinc-900 p-3.5 text-left transition hover:bg-zinc-800 disabled:opacity-60"
            >
              <CloudDownload className="mt-0.5 size-5 shrink-0 text-sky-400" />
              <div>
                <div className="text-sm font-semibold text-white">
                  {t("ui.sync.option_cloud", "Usar apenas o progresso da nuvem")}
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {t(
                    "ui.sync.option_cloud_desc",
                    "Substitui o navegador pelos locais já salvos na sua conta."
                  )}
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("keep_local_only")}
              className="flex w-full cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-transparent p-3 text-left transition hover:bg-white/5 disabled:opacity-60"
            >
              <HardDrive className="mt-0.5 size-4 shrink-0 text-zinc-400" />
              <div>
                <div className="text-xs font-semibold text-zinc-200">
                  {t(
                    "ui.sync.option_local",
                    "Manter apenas neste navegador por enquanto"
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {t(
                    "ui.sync.option_local_desc",
                    "Não envia nem sobrescreve seus dados na nuvem agora."
                  )}
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
