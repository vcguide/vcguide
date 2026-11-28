"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AdminPaginationBar } from "@/components/admin/AdminPaginationBar";
import type { AdminErrorLogDto } from "@/services/api/AdminApiService";
import type { PaginationMetaDto } from "@/types/config";

interface AdminErrorsTabProps {
  errorFilter: string;
  errorLogs: AdminErrorLogDto[];
  pagination?: PaginationMetaDto;
  isLoading: boolean;
  busyKey: string | null;
  expandedErrorId: number | null;
  onChangeFilter: (filter: string) => void;
  onChangePage?: (page: number) => void;
  onToggleExpand: (id: number | null) => void;
  onUpdateErrorStatus: (id: number, status: "OPEN" | "RESOLVED" | "IGNORED") => void;
}

export function AdminErrorsTab({
  errorFilter,
  errorLogs,
  pagination,
  isLoading,
  busyKey,
  expandedErrorId,
  onChangeFilter,
  onChangePage,
  onToggleExpand,
  onUpdateErrorStatus,
}: AdminErrorsTabProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider uppercase">
          <AlertTriangle className="size-5 text-amber-300" />
          Auditoria de Erros (log_errors)
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {(["OPEN", "RESOLVED", "IGNORED", "ALL"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onChangeFilter(st)}
              className={`font-gta cursor-pointer rounded px-3.5 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                errorFilter === st
                  ? "bg-white text-[#141026]"
                  : "border border-white/20 bg-[#141026]/65 text-white/75 hover:text-white"
              }`}
            >
              {st === "OPEN"
                ? "Abertos"
                : st === "RESOLVED"
                  ? "Resolvidos"
                  : st === "IGNORED"
                    ? "Ignorados"
                    : "Todos"}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Carregando incidentes...
        </div>
      ) : errorLogs.length === 0 ? (
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-8 text-center text-xs text-emerald-200">
          Nenhum erro registrado neste filtro. Sistema operando limpo!
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {errorLogs.map((err) => {
            const isExpanded = expandedErrorId === err.id;
            return (
              <article
                key={err.id}
                className="rounded-lg border border-white/15 bg-[#141026]/80 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          err.status === "OPEN"
                            ? "bg-red-500/20 text-red-300"
                            : err.status === "IGNORED"
                              ? "bg-zinc-500/25 text-zinc-300"
                              : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {err.status}
                      </span>
                      <span className="text-sky-300">
                        HTTP {err.statusCode} • {err.code}
                      </span>
                      <span className="text-white/50">{err.incidentId}</span>
                      <span className="text-white/50">
                        {new Date(err.timestamp).toLocaleString("pt-BR")}
                      </span>
                      {err.username && (
                        <span className="text-white/70">@{err.username}</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-white">
                      {err.message}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleExpand(isExpanded ? null : err.id)}
                      className="cursor-pointer rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/15"
                    >
                      {isExpanded ? "Ocultar Trace" : "Ver Trace"}
                    </button>
                    {err.status === "OPEN" && (
                      <button
                        type="button"
                        disabled={busyKey === `err-${err.id}`}
                        onClick={() => onUpdateErrorStatus(err.id, "RESOLVED")}
                        className="font-gta inline-flex cursor-pointer items-center gap-1 rounded bg-white px-3 py-1 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-3.5" />
                        Resolver
                      </button>
                    )}
                    <select
                      aria-label={`Alterar status do erro ${err.id}`}
                      disabled={busyKey === `err-${err.id}`}
                      value={err.status}
                      onChange={(e) =>
                        onUpdateErrorStatus(
                          err.id,
                          e.target.value as "OPEN" | "RESOLVED" | "IGNORED"
                        )
                      }
                      className="rounded border border-white/20 bg-black/50 px-2 py-1 text-[11px] font-semibold text-white focus:border-sky-300 focus:outline-none"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="IGNORED">IGNORED</option>
                    </select>
                  </div>
                </div>

                {isExpanded && (
                  <pre className="mt-3 max-h-60 overflow-auto rounded border border-white/10 bg-black/50 p-3 font-mono text-[11px] text-white/80">
                    {err.errorTrace ||
                      JSON.stringify(err.contextData ?? {}, null, 2)}
                  </pre>
                )}
              </article>
            );
          })}
          {onChangePage && (
            <AdminPaginationBar
              pagination={pagination}
              onChangePage={onChangePage}
            />
          )}
        </div>
      )}
    </section>
  );
}
