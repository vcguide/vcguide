"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ExternalLink, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminDatabaseTab } from "@/components/admin/AdminDatabaseTab";
import { AdminErrorsTab } from "@/components/admin/AdminErrorsTab";
import { AdminModerationTab } from "@/components/admin/AdminModerationTab";
import { AdminOverviewTab } from "@/components/admin/AdminOverviewTab";
import { AdminRedisTab } from "@/components/admin/AdminRedisTab";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type {
  AdminDatabaseDto,
  AdminErrorLogDto,
  AdminOverviewDto,
  AdminRedisInspectorDto,
  AdminUserDto,
} from "@/services/api/AdminApiService";
import { ApiProblemError } from "@/services/api/HttpClient";
import { adminApi, mapApi } from "@/services/api/clients";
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

const DEFAULT_ROLE_OPTIONS = [
  { code: "member", namePt: "Membro" },
  { code: "creator", namePt: "Criador" },
  { code: "cartographer", namePt: "Cartógrafo" },
  { code: "moderator", namePt: "Moderador" },
  { code: "admin", namePt: "Administrador" },
  { code: "owner", namePt: "Fundador" },
];

export default function AdminOperationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const token = useAuthStore((s) => s.token);
  const storedRole = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const role = storedRole ?? user?.role ?? null;

  const isAuthorized = Boolean(token && role && STAFF_ROLES.has(role.code));
  const isFullAdmin = Boolean(token && role && ADMIN_ONLY_ROLES.has(role.code));

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [errorFilter, setErrorFilter] = useState<string>("OPEN");
  const [redisPattern, setRedisPattern] = useState<string>("gta6maps:*");
  const [userSearch, setUserSearch] = useState<string>("");
  const debouncedRedisPattern = useDebouncedValue(redisPattern, 300);
  const debouncedUserSearch = useDebouncedValue(userSearch, 300);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expandedErrorId, setExpandedErrorId] = useState<number | null>(null);
  const [modNotes, setModNotes] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (hasHydrated && !isAuthorized) {
      router.replace("/");
    }
  }, [hasHydrated, isAuthorized, router]);

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof ApiProblemError && err.problem.status === 401) {
      clearSession();
      router.replace("/?auth=login");
      return;
    }
    setFeedback({
      kind: "err",
      text: err instanceof Error ? err.message : fallback,
    });
  };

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
    queryKey: ["admin-redis", debouncedRedisPattern],
    queryFn: () => adminApi.getRedis(token!, debouncedRedisPattern),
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
    queryKey: ["admin-users", debouncedUserSearch],
    queryFn: () => adminApi.listUsers(token!, debouncedUserSearch),
    enabled: isAuthorized && activeTab === "users",
  });

  const { data: dynamicRoles = [] } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: () => adminApi.listRoles(token!),
    enabled: isFullAdmin && activeTab === "users",
    staleTime: 300_000,
  });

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
      handleApiError(err, "Erro ao revisar.");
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
      handleApiError(err, "Erro ao remover chave.");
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
      handleApiError(err, "Erro ao limpar prefixo.");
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
      handleApiError(err, "Erro ao resolver.");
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
      handleApiError(err, "Erro ao atualizar cargo.");
    } finally {
      setBusyKey(null);
    }
  };

  const roleOptions =
    dynamicRoles.length > 0 ? dynamicRoles : DEFAULT_ROLE_OPTIONS;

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
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <ShieldCheck className="size-7 text-sky-300" />
              Painel Operacional — GTA6 Maps
            </h1>
            <p className="mt-1 text-xs text-white/70">
              Operador:{" "}
              <span className="font-mono text-sky-300">@{user?.username}</span> •{" "}
              {role?.namePt} • Monitoramento ao vivo de PostgreSQL, Redis, Erros
              e Comunidade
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
            role="status"
            className={`mb-5 rounded border px-4 py-2.5 text-xs font-semibold ${
              feedback.kind === "ok"
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                : "border-red-400/40 bg-red-500/15 text-red-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {activeTab === "overview" && (
          <AdminOverviewTab
            overview={overview}
            isLoading={loadingOverview}
            onRefresh={() => void refetchOverview()}
          />
        )}

        {activeTab === "moderation" && (
          <AdminModerationTab
            statusFilter={statusFilter}
            submissions={submissions}
            isLoading={loadingSubs}
            busyKey={busyKey}
            modNotes={modNotes}
            onChangeStatusFilter={setStatusFilter}
            onChangeModNote={(id, note) =>
              setModNotes((prev) => ({ ...prev, [id]: note }))
            }
            onReview={(id, decision) => void handleReview(id, decision)}
          />
        )}

        {activeTab === "redis" && (
          <AdminRedisTab
            redisData={redisData}
            isLoading={loadingRedis}
            isFullAdmin={isFullAdmin}
            busyKey={busyKey}
            pattern={redisPattern}
            onChangePattern={setRedisPattern}
            onRefresh={() => void refetchRedis()}
            onFlushPrefix={(prefix, label) =>
              void handleFlushPrefix(prefix, label)
            }
            onDeleteKey={(key) => void handleDeleteRedisKey(key)}
          />
        )}

        {activeTab === "database" && (
          <AdminDatabaseTab
            dbData={dbData}
            isLoading={loadingDb}
            onRefresh={() => void refetchDb()}
          />
        )}

        {activeTab === "errors" && (
          <AdminErrorsTab
            errorFilter={errorFilter}
            errorLogs={errorLogs}
            isLoading={loadingErrors}
            busyKey={busyKey}
            expandedErrorId={expandedErrorId}
            onChangeFilter={setErrorFilter}
            onToggleExpand={setExpandedErrorId}
            onResolveError={(id) => void handleResolveError(id)}
          />
        )}

        {activeTab === "users" && (
          <AdminUsersTab
            users={adminUsers}
            roleOptions={roleOptions}
            isLoading={loadingUsers}
            isFullAdmin={isFullAdmin}
            busyKey={busyKey}
            searchQuery={userSearch}
            onChangeSearch={setUserSearch}
            onAssignRole={(targetUser, roleCode) =>
              void handleAssignRole(targetUser, roleCode)
            }
          />
        )}
      </main>
    </div>
  );
}
