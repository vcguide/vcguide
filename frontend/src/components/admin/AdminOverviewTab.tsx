"use client";

import { Activity, Database, HardDrive, RefreshCw, Server } from "lucide-react";
import type { AdminOverviewDto } from "@/services/api/AdminApiService";

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

interface AdminOverviewTabProps {
  overview: AdminOverviewDto | undefined;
  isLoading: boolean;
  onRefresh: () => void;
}

export function AdminOverviewTab({
  overview,
  isLoading,
  onRefresh,
}: AdminOverviewTabProps) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
          Saúde da Infraestrutura
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-[#141026]/70 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white hover:text-[#141026]"
        >
          <RefreshCw className="size-3.5" />
          Atualizar
        </button>
      </div>

      {isLoading || !overview ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Carregando métricas do sistema...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4 backdrop-blur-md">
              <div className="font-gta flex items-center justify-between text-xs font-bold tracking-wider text-white/65 uppercase">
                <span>PostgreSQL 16</span>
                <Database className="size-4 text-sky-300" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`font-gta text-2xl font-extrabold uppercase ${
                    overview.postgres.ok ? "text-emerald-300" : "text-red-400"
                  }`}
                >
                  {overview.postgres.ok ? "ONLINE" : "OFFLINE"}
                </span>
                <span className="font-mono text-xs text-white/60">
                  {overview.postgres.latencyMs}ms
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4 backdrop-blur-md">
              <div className="font-gta flex items-center justify-between text-xs font-bold tracking-wider text-white/65 uppercase">
                <span>Redis 7 Cache</span>
                <HardDrive className="size-4 text-sky-300" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`font-gta text-2xl font-extrabold uppercase ${
                    overview.redis.ok ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {overview.redis.ok
                    ? "ONLINE"
                    : overview.redis.circuitOpen
                      ? "CIRCUIT OPEN"
                      : "OFFLINE"}
                </span>
                <span className="font-mono text-xs text-white/60">
                  {overview.redis.latencyMs}ms
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4 backdrop-blur-md">
              <div className="font-gta flex items-center justify-between text-xs font-bold tracking-wider text-white/65 uppercase">
                <span>API Back-End</span>
                <Server className="size-4 text-sky-300" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-white">
                  {formatUptime(overview.uptimeSeconds)}
                </span>
                <span className="font-mono text-xs text-white/60">
                  {overview.memoryRssMb} MB RSS
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4 backdrop-blur-md">
              <div className="font-gta flex items-center justify-between text-xs font-bold tracking-wider text-white/65 uppercase">
                <span>Eventos (24h)</span>
                <Activity className="size-4 text-sky-300" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-sky-300">
                {overview.counts.analyticsEvents24h.toLocaleString("pt-BR")}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/15 bg-[#141026]/70 p-5 backdrop-blur-xl">
            <h3 className="font-gta mb-3 border-b border-white/15 pb-2 text-base font-extrabold tracking-wider uppercase">
              Indicadores da Plataforma
            </h3>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  label: "Contas Cadastradas",
                  subtitle: "Total de usuários",
                  value: overview.counts.usersCount,
                  color: "text-white",
                  liveDot: false,
                },
                {
                  label: "Sessões Ativas",
                  subtitle: "Usuários logados",
                  value: overview.counts.activeSessionsCount,
                  color: "text-fuchsia-300",
                  liveDot: false,
                },
                {
                  label: "Sessões Onlines",
                  subtitle: "Usuários online (5 min)",
                  value: overview.counts.onlineSessionsCount ?? 0,
                  color: "text-emerald-300",
                  liveDot: (overview.counts.onlineSessionsCount ?? 0) > 0,
                },
                {
                  label: "Pinos Publicados",
                  subtitle: "Visíveis no mapa",
                  value: overview.counts.publishedPinsCount,
                  color: "text-sky-300",
                  liveDot: false,
                },
                {
                  label: "Envios Pendentes",
                  subtitle: "Aguardando moderação",
                  value: overview.counts.pendingSubmissionsCount,
                  color:
                    overview.counts.pendingSubmissionsCount > 0
                      ? "text-amber-300"
                      : "text-white",
                  liveDot: false,
                },
                {
                  label: "Erros Abertos (log_errors)",
                  subtitle: "Incidentes 5xx",
                  value: overview.counts.openErrorsCount,
                  color:
                    overview.counts.openErrorsCount > 0
                      ? "text-red-300"
                      : "text-emerald-300",
                  liveDot: false,
                },
                {
                  label: "Dicas da Comunidade",
                  subtitle: "Anotações em pinos",
                  value: overview.counts.tipsCount,
                  color: "text-white",
                  liveDot: false,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="flex items-center justify-between gap-3 rounded border border-white/10 bg-black/25 px-4 py-3"
                >
                  <div>
                    <dt className="font-gta flex items-center gap-2 text-xs font-bold tracking-wider text-white/80 uppercase">
                      {stat.liveDot && (
                        <span
                          aria-hidden="true"
                          className="inline-block size-2 animate-pulse rounded-full bg-emerald-400"
                        />
                      )}
                      {stat.label}
                    </dt>
                    <p className="mt-0.5 text-[11px] text-white/45">
                      {stat.subtitle}
                    </p>
                  </div>
                  <dd className={`font-mono text-lg font-bold ${stat.color}`}>
                    {stat.value.toLocaleString("pt-BR")}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}
    </section>
  );
}
