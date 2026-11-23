"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  ExternalLink,
  HardDrive,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import {
  AdminApiService,
  type AdminDatabaseDto,
  type AdminErrorLogDto,
  type AdminOverviewDto,
  type AdminRedisInspectorDto,
  type AdminUserDto,
} from "@/services/api/AdminApiService";
import { MapApiService } from "@/services/api/MapApiService";
import { useAuthStore } from "@/store/useAuthStore";
import type { PinSubmissionDto } from "@/types/config";

type AdminTab =
  | "overview"
  | "moderation"
  | "redis"
  | "database"
  | "errors"
  | "users";

const STAFF_ROLES = new Set(["moderator", "admin", "owner"]);
const ADMIN_ONLY_ROLES = new Set(["admin", "owner"]);
const ROLE_OPTIONS = [
  { code: "member", label: "Membro" },
  { code: "creator", label: "Criador" },
  { code: "cartographer", label: "Cartógrafo" },
  { code: "moderator", label: "Moderador" },
  { code: "admin", label: "Administrador" },
  { code: "owner", label: "Fundador" },
];

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export default function AdminOperationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mapApi = useMemo(() => new MapApiService(), []);
  const adminApi = useMemo(() => new AdminApiService(), []);

  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const token = useAuthStore((s) => s.token);
  const storedRole = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const role = storedRole ?? user?.role ?? null;

  const isAuthorized = Boolean(token && role && STAFF_ROLES.has(role.code));
  const isFullAdmin = Boolean(token && role && ADMIN_ONLY_ROLES.has(role.code));

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [errorFilter, setErrorFilter] = useState<string>("OPEN");
  const [redisPattern, setRedisPattern] = useState<string>("gta6maps:*");
  const [userSearch, setUserSearch] = useState<string>("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expandedErrorId, setExpandedErrorId] = useState<number | null>(null);
  const [modNotes, setModNotes] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  /* Strict private route guard: redirect non-staff immediately to home */
  useEffect(() => {
    if (hasHydrated && !isAuthorized) {
      router.replace("/");
    }
  }, [hasHydrated, isAuthorized, router]);

  const {
    data: overview,
    isLoading: loadingOverview,
    refetch: refetchOverview,
  } = useQuery<AdminOverviewDto>({
    queryKey: ["admin-overview"],
    queryFn: () => adminApi.getOverview(token!),
    enabled: isAuthorized,
    refetchInterval: activeTab === "overview" ? 15_000 : false,
  });

  const { data: submissions = [], isLoading: loadingSubs } = useQuery<
    PinSubmissionDto[]
  >({
    queryKey: ["admin-submissions", statusFilter],
    queryFn: () => mapApi.listSubmissions(token!, statusFilter),
    enabled: isAuthorized && activeTab === "moderation",
  });

  const {
    data: redisData,
    isLoading: loadingRedis,
    refetch: refetchRedis,
  } = useQuery<AdminRedisInspectorDto>({
    queryKey: ["admin-redis", redisPattern],
    queryFn: () => adminApi.getRedis(token!, redisPattern),
    enabled: isAuthorized && activeTab === "redis",
  });

  const {
    data: dbData,
    isLoading: loadingDb,
    refetch: refetchDb,
  } = useQuery<AdminDatabaseDto>({
    queryKey: ["admin-database"],
    queryFn: () => adminApi.getDatabase(token!),
    enabled: isAuthorized && activeTab === "database",
  });

  const {
    data: errorLogs = [],
    isLoading: loadingErrors,
    refetch: refetchErrors,
  } = useQuery<AdminErrorLogDto[]>({
    queryKey: ["admin-errors", errorFilter],
    queryFn: () => adminApi.listErrors(token!, errorFilter),
    enabled: isAuthorized && activeTab === "errors",
  });

  const {
    data: adminUsers = [],
    isLoading: loadingUsers,
    refetch: refetchUsers,
  } = useQuery<AdminUserDto[]>({
    queryKey: ["admin-users", userSearch],
    queryFn: () => adminApi.listUsers(token!, userSearch),
    enabled: isAuthorized && activeTab === "users",
  });

  /* Never render admin UI before hydration or when unauthorized */
  if (!hasHydrated || !isAuthorized) {
    return <div className="h-[100dvh] w-screen bg-[#141026]" />;
  }

  const notify = (kind: "ok" | "err", text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleReview = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!token) return;
    setBusyKey(`sub-${id}`);
    try {
      await mapApi.reviewSubmission(
        id,
        { decision, moderatorNotes: modNotes[id]?.trim() || undefined },
        token
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-submissions"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
      notify(
        "ok",
        decision === "approved"
          ? `Submissão #${id} aprovada e cache atualizado.`
          : `Submissão #${id} rejeitada.`
      );
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Erro ao revisar.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRedisKey = async (key: string) => {
    if (!token || !isFullAdmin) return;
    setBusyKey(`rk-${key}`);
    try {
      await adminApi.deleteRedisKey(token, key);
      await refetchRedis();
      notify("ok", `Chave ${key} removida do Redis.`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Erro ao remover chave.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleFlushPrefix = async (prefix: string, label: string) => {
    if (!token || !isFullAdmin) return;
    setBusyKey(`rf-${prefix}`);
    try {
      const res = await adminApi.flushRedisPrefix(token, prefix);
      await refetchRedis();
      notify("ok", `${label}: ${res.deletedCount} chave(s) removida(s).`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Erro ao limpar prefixo.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolveError = async (id: number) => {
    if (!token) return;
    setBusyKey(`err-${id}`);
    try {
      await adminApi.resolveError(token, id);
      await Promise.all([refetchErrors(), refetchOverview()]);
      notify("ok", `Incidente #${id} marcado como resolvido.`);
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Erro ao resolver.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleAssignRole = async (targetUser: AdminUserDto, roleCode: string) => {
    if (!token || !isFullAdmin) return;
    setBusyKey(`usr-${targetUser.id}`);
    try {
      await adminApi.assignRole(token, targetUser.id, roleCode);
      await refetchUsers();
      notify(
        "ok",
        `Cargo de @${targetUser.username} atualizado para ${roleCode}.`
      );
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Erro ao atualizar cargo.");
    } finally {
      setBusyKey(null);
    }
  };

  const tabs: Array<{
    id: AdminTab;
    label: string;
    badge?: number;
  }> = [
    { id: "overview", label: "Visão Geral" },
    {
      id: "moderation",
      label: "Moderação",
      badge: overview?.counts.pendingSubmissionsCount,
    },
    { id: "redis", label: "Redis" },
    { id: "database", label: "Banco de Dados" },
    {
      id: "errors",
      label: "Erros",
      badge: overview?.counts.openErrorsCount,
    },
    { id: "users", label: "Usuários & Cargos" },
  ];

  return (
    <div
      className="h-[100dvh] overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="admin" />

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Top Title + Operator Pill */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <ShieldCheck className="size-7 text-sky-300" />
              Painel Operacional — GTA6 Maps
            </h1>
            <p className="mt-1 text-xs text-white/70">
              Operador: <span className="font-mono text-sky-300">@{user?.username}</span> •{" "}
              {role?.namePt} • Monitoramento ao vivo de PostgreSQL, Redis, Erros e Comunidade
            </p>
          </div>

          <a
            href="https://grafana.gta6maps.198.89.99.42.sslip.io"
            target="_blank"
            rel="noreferrer"
            className="font-gta inline-flex items-center gap-1.5 rounded border border-white/25 bg-[#141026]/70 px-3.5 py-2 text-xs font-extrabold tracking-wider text-sky-300 uppercase transition hover:bg-white hover:text-[#141026]"
          >
            <Activity className="size-3.5" />
            Abrir Grafana
            <ExternalLink className="size-3" />
          </a>
        </div>

        {/* Sub-Tabs Bar (Matches Profile GTA 6 Style) */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`font-gta inline-flex cursor-pointer items-center gap-1.5 rounded px-4 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                activeTab === tab.id
                  ? "bg-white text-[#141026] shadow"
                  : "border border-white/20 bg-[#141026]/65 text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
                    activeTab === tab.id
                      ? "bg-[#141026] text-white"
                      : "bg-sky-400/25 text-sky-200"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`mb-5 rounded border px-4 py-2.5 text-xs font-semibold ${
              feedback.kind === "ok"
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                : "border-red-400/40 bg-red-500/15 text-red-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: SYSTEM OVERVIEW */}
        {activeTab === "overview" && (
          <section className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
                Saúde da Infraestrutura
              </h2>
              <button
                type="button"
                onClick={() => void refetchOverview()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-[#141026]/70 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white hover:text-[#141026]"
              >
                <RefreshCw className="size-3.5" />
                Atualizar
              </button>
            </div>

            {loadingOverview || !overview ? (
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

                {/* Operational Counters */}
                <div className="rounded-lg border border-white/15 bg-[#141026]/70 p-5 backdrop-blur-xl">
                  <h3 className="font-gta mb-3 border-b border-white/15 pb-2 text-base font-extrabold tracking-wider uppercase">
                    Indicadores da Plataforma
                  </h3>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      {
                        label: "Contas Cadastradas",
                        value: overview.counts.usersCount,
                        color: "text-white",
                      },
                      {
                        label: "Sessões Ativas Agora",
                        value: overview.counts.activeSessionsCount,
                        color: "text-emerald-300",
                      },
                      {
                        label: "Pinos Publicados",
                        value: overview.counts.publishedPinsCount,
                        color: "text-sky-300",
                      },
                      {
                        label: "Envios Pendentes",
                        value: overview.counts.pendingSubmissionsCount,
                        color:
                          overview.counts.pendingSubmissionsCount > 0
                            ? "text-amber-300"
                            : "text-white",
                      },
                      {
                        label: "Erros Abertos (log_errors)",
                        value: overview.counts.openErrorsCount,
                        color:
                          overview.counts.openErrorsCount > 0
                            ? "text-red-300"
                            : "text-emerald-300",
                      },
                      {
                        label: "Dicas da Comunidade",
                        value: overview.counts.tipsCount,
                        color: "text-white",
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="flex items-center justify-between rounded border border-white/10 bg-black/25 px-4 py-3"
                      >
                        <dt className="font-gta text-xs font-bold tracking-wider text-white/70 uppercase">
                          {stat.label}
                        </dt>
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
        )}

        {/* TAB 2: COMMUNITY MODERATION */}
        {activeTab === "moderation" && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
                Fila de Envios da Comunidade
              </h2>
              <div className="flex gap-1.5">
                {(["pending", "approved", "rejected"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`font-gta cursor-pointer rounded px-3.5 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                      statusFilter === st
                        ? "bg-white text-[#141026]"
                        : "border border-white/20 bg-[#141026]/65 text-white/75 hover:text-white"
                    }`}
                  >
                    {st === "pending"
                      ? "Pendentes"
                      : st === "approved"
                        ? "Aprovados"
                        : "Rejeitados"}
                  </button>
                ))}
              </div>
            </div>

            {loadingSubs ? (
              <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
                Carregando envios...
              </div>
            ) : submissions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/20 bg-[#141026]/55 p-8 text-center text-xs text-white/60">
                Nenhuma submissão com status &ldquo;{statusFilter}&rdquo;.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {submissions.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-lg border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md md:flex-row md:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-gta text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                        #{item.id} •{" "}
                        {item.submissionType === "pin_photo"
                          ? `Nova Foto (${item.payload.kind === "real" ? "Flórida Real" : "GTA VI"})`
                          : item.submissionType === "new_pin"
                            ? "Novo Local Sugerido"
                            : "Guia em Vídeo"}{" "}
                        •{" "}
                        {item.targetPinTitlePt ??
                          item.targetPinSlug ??
                          String(item.payload.titlePt ?? "Pino")}
                        {item.submittedByUsername
                          ? ` • por @${item.submittedByUsername}`
                          : ""}
                      </div>

                      {item.submissionType === "pin_photo" ? (
                        <div className="mt-2 flex items-center gap-3">
                          {typeof item.payload.photoUrl === "string" && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.payload.photoUrl}
                              alt="Prévia"
                              className="h-16 w-28 rounded border border-white/15 object-cover"
                            />
                          )}
                          <span className="truncate text-xs text-white/65">
                            {String(item.payload.photoUrl ?? "").slice(0, 75)}
                          </span>
                        </div>
                      ) : item.submissionType === "new_pin" ? (
                        <div className="mt-1.5 space-y-1">
                          <div className="text-sm font-bold text-white">
                            {String(item.payload.titlePt ?? "Sem título")}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                              {String(item.payload.categorySlug ?? "categoria")}
                            </span>
                            <span className="font-mono text-[11px] text-white/65">
                              X:{String(item.payload.x ?? 0)} Y:{String(item.payload.y ?? 0)}
                            </span>
                          </div>
                          {typeof item.payload.descriptionPt === "string" &&
                            item.payload.descriptionPt.trim() && (
                              <p className="text-xs text-white/70">
                                {item.payload.descriptionPt}
                              </p>
                            )}
                        </div>
                      ) : (
                        <div className="mt-1">
                          <div className="text-sm font-bold text-white">
                            {String(item.payload.titlePt ?? "Sem título")}
                          </div>
                          <div className="mt-0.5 text-xs text-white/65">
                            Criador: {String(item.payload.creatorName ?? "—")} •{" "}
                            <a
                              href={String(item.payload.originalUrl ?? "#")}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sky-300 underline hover:text-white"
                            >
                              {String(item.payload.originalUrl ?? "—")}
                            </a>
                          </div>
                        </div>
                      )}
                    </div>

                    {item.status === "pending" && (
                      <div className="flex shrink-0 flex-col gap-2 sm:w-64">
                        <input
                          type="text"
                          value={modNotes[item.id] ?? ""}
                          onChange={(e) =>
                            setModNotes((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Nota opcional ao usuário..."
                          className="h-8 rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-sky-300 focus:outline-none"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `sub-${item.id}`}
                            onClick={() => void handleReview(item.id, "approved")}
                            className="font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                          >
                            <Check className="size-3.5" />
                            Aprovar
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `sub-${item.id}`}
                            onClick={() => void handleReview(item.id, "rejected")}
                            className="font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded border border-red-400/40 bg-red-500/20 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
                          >
                            <X className="size-3.5" />
                            Rejeitar
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: REDIS INSPECTOR */}
        {activeTab === "redis" && (
          <section className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
                Inspetor Redis (`gta6maps:*`)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {isFullAdmin && (
                  <>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void handleFlushPrefix(
                          "gta6maps:pins:",
                          "Cache de pinos limpo"
                        )
                      }
                      className="font-gta cursor-pointer rounded border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold tracking-wider text-amber-200 uppercase hover:bg-amber-500 hover:text-[#141026] disabled:opacity-50"
                    >
                      Limpar Cache Pinos
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void handleFlushPrefix(
                          "gta6maps:ratelimit:",
                          "Rate limits resetados"
                        )
                      }
                      className="font-gta cursor-pointer rounded border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
                    >
                      Limpar Rate Limits
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void refetchRedis()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-[#141026]/70 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white hover:text-[#141026]"
                >
                  <RefreshCw className="size-3.5" />
                  Scan
                </button>
              </div>
            </div>

            {loadingRedis || !redisData ? (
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
                        value={redisPattern}
                        onChange={(e) => setRedisPattern(e.target.value)}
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
                                  onClick={() => void handleDeleteRedisKey(k.key)}
                                  title="Remover chave"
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
        )}

        {/* TAB 4: POSTGRESQL DATABASE DIAGNOSTICS */}
        {activeTab === "database" && (
          <section className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-gta text-lg font-extrabold tracking-wider uppercase">
                Diagnóstico PostgreSQL
              </h2>
              <button
                type="button"
                onClick={() => void refetchDb()}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-[#141026]/70 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white hover:text-[#141026]"
              >
                <RefreshCw className="size-3.5" />
                Atualizar
              </button>
            </div>

            {loadingDb || !dbData ? (
              <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
                Consultando `pg_stat_user_tables` e `pg_stat_activity`...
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
        )}

        {/* TAB 5: ERROR LOGS (log_errors) */}
        {activeTab === "errors" && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider uppercase">
                <AlertTriangle className="size-5 text-amber-300" />
                Auditoria de Erros (`log_errors`)
              </h2>
              <div className="flex gap-1.5">
                {(["OPEN", "RESOLVED", "ALL"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setErrorFilter(st)}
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
                        : "Todos"}
                  </button>
                ))}
              </div>
            </div>

            {loadingErrors ? (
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
                                  : "bg-emerald-500/20 text-emerald-300"
                              }`}
                            >
                              {err.status}
                            </span>
                            <span className="text-sky-300">
                              HTTP {err.statusCode} • {err.code}
                            </span>
                            <span className="text-white/50">
                              {err.incidentId}
                            </span>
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
                            onClick={() =>
                              setExpandedErrorId(isExpanded ? null : err.id)
                            }
                            className="cursor-pointer rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/15"
                          >
                            {isExpanded ? "Ocultar Trace" : "Ver Trace"}
                          </button>
                          {err.status === "OPEN" && (
                            <button
                              type="button"
                              disabled={busyKey === `err-${err.id}`}
                              onClick={() => void handleResolveError(err.id)}
                              className="font-gta inline-flex cursor-pointer items-center gap-1 rounded bg-white px-3 py-1 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                            >
                              <CheckCircle2 className="size-3.5" />
                              Resolver
                            </button>
                          )}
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
              </div>
            )}
          </section>
        )}

        {/* TAB 6: USERS & ROLES */}
        {activeTab === "users" && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider uppercase">
                <Users className="size-5 text-sky-300" />
                Usuários & Cargos (RBAC)
              </h2>
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Buscar @usuário ou e-mail..."
                  className="h-8 w-full rounded border border-white/20 bg-[#141026]/80 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
                />
              </div>
            </div>

            {loadingUsers ? (
              <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
                Carregando contas...
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-white/15 bg-[#141026]/75 p-4">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/15 text-[11px] text-white/60 uppercase">
                    <tr>
                      <th className="py-2 pr-3">Usuário</th>
                      <th className="px-3 py-2">E-mail</th>
                      <th className="px-3 py-2">Cargo</th>
                      <th className="px-3 py-2">Último IP</th>
                      <th className="py-2 pl-3 text-right">Cadastro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {adminUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-white/[0.04]">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-white">
                            {u.displayName || u.username}
                          </div>
                          <div className="font-mono text-[11px] text-sky-300">
                            @{u.username} (#{u.id})
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-white/75">{u.email}</td>
                        <td className="px-3 py-2.5">
                          {isFullAdmin ? (
                            <select
                              disabled={busyKey === `usr-${u.id}`}
                              value={u.roleCode}
                              onChange={(e) =>
                                void handleAssignRole(u, e.target.value)
                              }
                              className="rounded border border-white/20 bg-black/50 px-2 py-1 text-xs font-semibold text-white focus:border-sky-300 focus:outline-none"
                            >
                              {ROLE_OPTIONS.map((opt) => (
                                <option key={opt.code} value={opt.code}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white">
                              {u.roleNamePt}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-white/65">
                          {u.lastIp}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-white/65">
                          {new Date(u.registeredAt).toLocaleDateString("pt-BR")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
