"use client";

import { Cloud, CloudDownload, HardDrive, Merge } from "lucide-react";
import { useState } from "react";
import type { CloudSyncMode } from "@/services/api/ChecklistApiService";

interface SyncProgressDialogProps {
  open: boolean;
  username: string;
  localCount: number;
  cloudCount: number;
  onConfirmChoice: (
    mode: "merge" | "cloud_only" | "keep_local_only"
  ) => Promise<void>;
}

export function SyncProgressDialog({
  open,
  username,
  localCount,
  cloudCount,
  onConfirmChoice,
}: SyncProgressDialogProps) {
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
      <div className="w-full max-w-lg overflow-hidden rounded-lg border border-white/20 bg-[#141026] text-white shadow-2xl">
        <div className="border-b border-white/15 bg-gradient-to-br from-[#1b1533] via-[#31235c] to-[#4d358c] px-5 py-4">
          <div className="font-gta text-xs font-bold tracking-wider text-sky-300 uppercase">
            @{username}
          </div>
          <h2
            id="sync-dialog-title"
            className="font-gta mt-0.5 text-2xl font-extrabold tracking-wider text-white uppercase"
          >
            Sincronizar Progresso
          </h2>
          <p className="mt-0.5 text-xs text-white/75">
            Escolha como deseja juntar seus locais marcados:
          </p>
        </div>

        <div className="p-5">
          {/* Side-by-side comparison */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded border border-white/15 bg-black/30 p-3.5">
              <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/65 uppercase">
                <HardDrive className="size-3.5 text-sky-300" />
                Neste navegador
              </div>
              <div className="font-gta mt-1 text-3xl font-extrabold text-white">
                {localCount}
              </div>
              <div className="text-[11px] text-white/50">locais</div>
            </div>

            <div className="rounded border border-white/15 bg-black/30 p-3.5">
              <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/65 uppercase">
                <Cloud className="size-3.5 text-violet-300" />
                Na conta
              </div>
              <div className="font-gta mt-1 text-3xl font-extrabold text-white">
                {cloudCount}
              </div>
              <div className="text-[11px] text-white/50">locais</div>
            </div>
          </div>

          {/* 3 explicit choices */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("merge")}
              className="flex w-full cursor-pointer items-start gap-3 rounded bg-white p-3.5 text-left text-[#141026] shadow transition hover:bg-sky-200 disabled:opacity-60"
            >
              <Merge className="mt-0.5 size-5 shrink-0" />
              <div>
                <div className="font-gta text-sm font-extrabold tracking-wider uppercase">
                  Mesclar tudo (Recomendado)
                </div>
                <p className="mt-0.5 text-xs text-[#141026]/80">
                  Junta os locais deste navegador com os da sua conta.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("cloud_only")}
              className="flex w-full cursor-pointer items-start gap-3 rounded border border-white/15 bg-white/[0.04] p-3.5 text-left transition hover:bg-white/10 disabled:opacity-60"
            >
              <CloudDownload className="mt-0.5 size-5 shrink-0 text-sky-300" />
              <div>
                <div className="font-gta text-sm font-bold tracking-wider text-white uppercase">
                  Usar dados da conta
                </div>
                <p className="mt-0.5 text-xs text-white/60">
                  Carrega apenas os locais já salvos na nuvem.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("keep_local_only")}
              className="flex w-full cursor-pointer items-start gap-3 rounded border border-white/10 bg-transparent p-3 text-left transition hover:bg-white/5 disabled:opacity-60"
            >
              <HardDrive className="mt-0.5 size-4 shrink-0 text-white/50" />
              <div>
                <div className="text-xs font-semibold text-white/80">
                  Manter só neste navegador
                </div>
                <p className="mt-0.5 text-[11px] text-white/45">
                  Não altera os dados da conta agora.
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
