"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex h-[100dvh] w-screen items-center justify-center overflow-hidden overscroll-none bg-[#1e81b0] p-4 text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-zinc-950/90 p-6 text-center shadow-2xl backdrop-blur-xl">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
          <AlertTriangle className="size-6" />
        </div>
        <h1 className="text-lg font-bold text-white">
          Não foi possível carregar o mapa
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          {error.message || "Ocorreu um erro inesperado ao inicializar a interface."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:opacity-95"
        >
          <RotateCcw className="size-3.5" />
          Tentar novamente
        </button>
      </div>
    </main>
  );
}
