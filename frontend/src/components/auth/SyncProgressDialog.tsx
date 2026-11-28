"use client";

import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  HardDrive,
  Merge,
  Upload,
} from "lucide-react";
import React, { useRef, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { useMapStore } from "@/store/useMapStore";

interface SyncProgressDialogProps {
  open: boolean;
  username: string;
  localCount: number;
  cloudCount: number;
  onConfirmChoice: (
    mode: "merge" | "replace_cloud" | "cloud_only" | "keep_local_only"
  ) => Promise<void>;
  onNotify?: (kind: "success" | "error" | "info", text: string) => void;
}

export function SyncProgressDialog({
  open,
  username,
  localCount,
  cloudCount,
  onConfirmChoice,
  onNotify,
}: SyncProgressDialogProps) {
  const { t } = useTranslation();
  const [busyMode, setBusyMode] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportBackup = useMapStore((s) => s.exportBackup);
  const importBackup = useMapStore((s) => s.importBackup);

  if (!open) return null;

  const choose = async (
    mode: "merge" | "replace_cloud" | "cloud_only" | "keep_local_only"
  ) => {
    if (busyMode) return;
    setBusyMode(mode);
    try {
      await onConfirmChoice(mode);
    } finally {
      setBusyMode(null);
    }
  };

  const handleExportJson = () => {
    const payload = exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gta6maps-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify?.("success", t("ui.map.backup_exported", "Backup JSON exportado."));
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const total = importBackup(parsed);
      onNotify?.(
        "success",
        t(
          "ui.map.backup_imported",
          `Backup importado (${total} locais marcados).`,
          { count: total }
        )
      );
    } catch {
      onNotify?.(
        "error",
        t("ui.map.backup_invalid", "Arquivo de backup JSON inválido.")
      );
    } finally {
      e.target.value = "";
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
            {t("ui.sync.title", "Sincronizar Progresso com a Nuvem?")}
          </h2>
          <p className="mt-0.5 text-xs text-white/75">
            {t(
              "ui.sync.subtitle_short",
              "Escolha como deseja juntar seus locais marcados:"
            )}
          </p>
        </div>

        <div className="p-5">
          {/* Side-by-side comparison */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded border border-white/15 bg-black/30 p-3.5">
              <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/65 uppercase">
                <HardDrive className="size-3.5 text-sky-300" />
                {t("ui.sync.local_count", "Neste navegador")}
              </div>
              <div className="font-gta mt-1 text-3xl font-extrabold text-white">
                {localCount}
              </div>
              <div className="text-[11px] text-white/50">
                {t("ui.sync.locations_unit", "locais")}
              </div>
            </div>

            <div className="rounded border border-white/15 bg-black/30 p-3.5">
              <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/65 uppercase">
                <Cloud className="size-3.5 text-violet-300" />
                {t("ui.sync.account_label", "Na conta")}
              </div>
              <div className="font-gta mt-1 text-3xl font-extrabold text-white">
                {cloudCount}
              </div>
              <div className="text-[11px] text-white/50">
                {t("ui.sync.locations_unit", "locais")}
              </div>
            </div>
          </div>

          {/* 4 explicit choices */}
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
                  {t("ui.sync.option_merge", "Mesclar tudo (Recomendado)")}
                </div>
                <p className="mt-0.5 text-xs text-[#141026]/80">
                  {t(
                    "ui.sync.option_merge_desc",
                    "Junta os locais deste navegador com os da sua conta."
                  )}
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
                  {t("ui.sync.option_cloud", "Usar apenas o progresso da nuvem")}
                </div>
                <p className="mt-0.5 text-xs text-white/60">
                  {t(
                    "ui.sync.option_cloud_desc",
                    "Carrega apenas os locais já salvos na nuvem."
                  )}
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyMode !== null}
              onClick={() => void choose("replace_cloud")}
              className="flex w-full cursor-pointer items-start gap-3 rounded border border-amber-400/25 bg-amber-500/10 p-3 text-left transition hover:bg-amber-500/20 disabled:opacity-60"
            >
              <CloudUpload className="mt-0.5 size-4 shrink-0 text-amber-300" />
              <div>
                <div className="font-gta text-xs font-bold tracking-wider text-amber-200 uppercase">
                  {t("ui.sync.option_replace_cloud", "Substituir nuvem pelo local")}
                </div>
                <p className="mt-0.5 text-[11px] text-white/60">
                  {t(
                    "ui.sync.option_replace_cloud_desc",
                    "Sobrescreve o checklist da nuvem exatamente com os itens deste navegador."
                  )}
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
                  {t(
                    "ui.sync.option_local",
                    "Manter apenas neste navegador por enquanto"
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-white/45">
                  {t(
                    "ui.sync.option_local_desc",
                    "Não altera os dados da conta agora."
                  )}
                </p>
              </div>
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <Download className="size-3.5 text-sky-300" />
              {t("ui.sync.export_btn", "Exportar backup JSON")}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <Upload className="size-3.5 text-emerald-300" />
              {t("ui.sync.import_btn", "Importar backup JSON")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
