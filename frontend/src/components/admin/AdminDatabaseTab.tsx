"use client";

import { RefreshCw } from "lucide-react";
import type { AdminDatabaseDto } from "@/services/api/AdminApiService";

interface AdminDatabaseTabProps {
  dbData: AdminDatabaseDto | undefined;
  isLoading: boolean;
  onRefresh: () => void;
}

export function AdminDatabaseTab({
  dbData,
  isLoading,
  onRefresh,
}: AdminDatabaseTabProps) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
          Diagnóstico PostgreSQL
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-[#141026]/70 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white hover:text-[#141026]"
        >
          <RefreshCw className="size-3.5" />
          Atualizar
        </button>
      </div>

      {isLoading || !dbData ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Consultando estatísticas do PostgreSQL...
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Banco / Versão",
                val: `${dbData.databaseName} (PG ${dbData.postgresVersion})`,
              },
              {
                label: "Tamanho Total em Disco",
                val: dbData.databaseSizePretty,
              },
              {
                label: "Conexões PG",
                val: `${dbData.activeConnections} ativas • ${dbData.idleConnections} ociosas`,
              },
              {
                label: "Pool Node.js",
                val: `${dbData.pool.totalCount} total • ${dbData.pool.idleCount} idle • ${dbData.pool.waitingCount} fila`,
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

          <div className="overflow-x-auto rounded-lg border border-white/15 bg-[#141026]/75 p-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/15 text-[11px] text-white/60 uppercase">
                <tr>
                  <th className="py-2 pr-3">Tabela</th>
                  <th className="px-3 py-2 text-right">Linhas Vivas</th>
                  <th className="px-3 py-2 text-right">Dead Tuples</th>
                  <th className="py-2 pl-3 text-right">Tamanho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 font-mono">
                {dbData.tables.map((t) => (
                  <tr key={t.tableName} className="hover:bg-white/[0.04]">
                    <td className="py-2 pr-3 font-semibold text-white">
                      {t.tableName}
                    </td>
                    <td className="px-3 py-2 text-right text-emerald-300">
                      {t.liveRows.toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-2 text-right text-white/60">
                      {t.deadRows.toLocaleString("pt-BR")}
                    </td>
                    <td className="py-2 pl-3 text-right text-sky-300">
                      {t.totalPretty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
