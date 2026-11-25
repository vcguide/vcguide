"use client";

import { RefreshCw, Search, Trash2 } from "lucide-react";
import type { AdminRedisInspectorDto } from "@/services/api/AdminApiService";

interface AdminRedisTabProps {
  redisData: AdminRedisInspectorDto | undefined;
  isLoading: boolean;
  isFullAdmin: boolean;
  busyKey: string | null;
  pattern: string;
  onChangePattern: (pattern: string) => void;
  onRefresh: () => void;
  onFlushPrefix: (prefix: string, label: string) => void;
  onDeleteKey: (key: string) => void;
}

export function AdminRedisTab({
  redisData,
  isLoading,
  isFullAdmin,
  busyKey,
  pattern,
  onChangePattern,
  onRefresh,
  onFlushPrefix,
  onDeleteKey,
}: AdminRedisTabProps) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
          Inspetor Redis (gta6maps:*)
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {isFullAdmin && (
            <>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  onFlushPrefix("gta6maps:pins:", "Cache de pinos limpo")
                }
                className="font-gta cursor-pointer rounded border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold tracking-wider text-amber-200 uppercase hover:bg-amber-500 hover:text-[#141026] disabled:opacity-50"
              >
                Limpar Cache Pinos
              </button>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  onFlushPrefix("gta6maps:ratelimit:", "Rate limits resetados")
                }
                className="font-gta cursor-pointer rounded border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
              >
                Limpar Rate Limits
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-[#141026]/70 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white hover:text-[#141026]"
          >
            <RefreshCw className="size-3.5" />
            Scan
          </button>
        </div>
      </div>

      {isLoading || !redisData ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Consultando Redis via SCAN seguro...
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Memória em Uso",
                val: `${redisData.stats.usedMemoryHuman} (pico ${redisData.stats.usedMemoryPeakHuman})`,
              },
              {
                label: "Hit Rate do Cache",
                val: `${redisData.stats.hitRatePercent}% (${redisData.stats.keyspaceHits} hits)`,
              },
              {
                label: "Total de Chaves",
                val: `${redisData.stats.totalKeys} • v${redisData.stats.version}`,
              },
              {
                label: "Clientes / Latência",
                val: `${redisData.stats.connectedClients} clientes • ${redisData.stats.latencyMs}ms`,
              },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-lg border border-white/15 bg-[#141026]/75 p-4"
              >
                <div className="font-gta text-[11px] font-bold tracking-wider text-white/60 uppercase">
                  {c.label}
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-sky-300">
                  {c.val}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
                <input
                  type="search"
                  aria-label="Filtrar chaves Redis"
                  value={pattern}
                  onChange={(e) => onChangePattern(e.target.value)}
                  placeholder="Filtrar padrão (ex.: gta6maps:session:*)"
                  className="h-8 w-full rounded border border-white/20 bg-black/40 pr-3 pl-8 font-mono text-xs text-white focus:border-sky-300 focus:outline-none"
                />
              </div>
              <span className="font-mono text-xs text-white/60">
                {redisData.keys.length} chave(s) listada(s)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/15 text-[11px] text-white/60 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Chave</th>
                    <th className="px-3 py-2">Tipo</th>
                    <th className="px-3 py-2">TTL</th>
                    {isFullAdmin && <th className="py-2 pl-3 text-right">Ação</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 font-mono">
                  {redisData.keys.map((k) => (
                    <tr key={k.key} className="hover:bg-white/[0.04]">
                      <td className="max-w-md truncate py-2 pr-3 text-white">
                        {k.key}
                      </td>
                      <td className="px-3 py-2 text-sky-300">{k.type}</td>
                      <td className="px-3 py-2 text-white/75">
                        {k.ttlSeconds < 0 ? "sem TTL" : `${k.ttlSeconds}s`}
                      </td>
                      {isFullAdmin && (
                        <td className="py-2 pl-3 text-right">
                          <button
                            type="button"
                            disabled={busyKey === `rk-${k.key}`}
                            onClick={() => onDeleteKey(k.key)}
                            title="Remover chave"
                            aria-label={`Remover chave ${k.key}`}
                            className="cursor-pointer rounded p-1 text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
