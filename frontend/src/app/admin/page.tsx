"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ExternalLink, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdminDatabaseTab } from "@/components/admin/AdminDatabaseTab";
import { AdminEmailsTab } from "@/components/admin/AdminEmailsTab";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { AdminErrorsTab } from "@/components/admin/AdminErrorsTab";
import { AdminModerationTab } from "@/components/admin/AdminModerationTab";
import { AdminOverviewTab } from "@/components/admin/AdminOverviewTab";
import { AdminPinsTab } from "@/components/admin/AdminPinsTab";
import { AdminRedisTab } from "@/components/admin/AdminRedisTab";
import { AdminRolesTab } from "@/components/admin/AdminRolesTab";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { ContentPageShellSkeleton } from "@/components/skeletons/ContentPageShellSkeleton";
import { useTranslation } from "@/context/TranslationContext";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type {
  AdminDatabaseDto,
  AdminOverviewDto,
  AdminPinDto,
  AdminRedisInspectorDto,
  AdminUserDto,
} from "@/services/api/AdminApiService";
import { ApiProblemError } from "@/services/api/HttpClient";
import {
  adminApi,
  easterEggApi,
  fashionApi,
  mapApi,
  publicApi,
  vehicleApi,
} from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";

type AdminTab =
  | "overview"
  | "moderation"
  | "pins"
  | "roles"
  | "redis"
  | "database"
  | "errors"
  | "users"
  | "emails";

const DEFAULT_ROLE_OPTIONS = [
  { code: "member", namePt: "Membro" },
  { code: "vip", namePt: "VIP" },
  { code: "creator", namePt: "Criador" },
  { code: "cartographer", namePt: "Cartógrafo" },
  { code: "moderator", namePt: "Moderador" },
  { code: "admin", namePt: "Administrador" },
  { code: "owner", namePt: "Fundador" },
];

export default function AdminOperationsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const storedRole = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const role = storedRole ?? user?.role ?? null;
  const feedbackTimerRef = useRef<number | null>(null);

  const permissions = role?.permissions ?? [];
  const isAuthorized = Boolean(
    isAuthenticated &&
      role &&
      (permissions.includes("*") ||
        permissions.includes("admin:ops") ||
        permissions.includes("moderation:review") ||
        (permissions.length === 0 && (role.weight ?? 0) >= 60))
  );
  const isFullAdmin = Boolean(
    isAuthenticated &&
      role &&
      (permissions.includes("*") ||
        permissions.includes("roles:manage") ||
        permissions.includes("users:manage") ||
        (permissions.length === 0 && (role.weight ?? 0) >= 90))
  );

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [subsPage, setSubsPage] = useState(1);
  const [errorFilter, setErrorFilter] = useState<string>("OPEN");
  const [errorsPage, setErrorsPage] = useState(1);
  const [redisPattern, setRedisPattern] = useState<string>("gta6maps:*");
  const [userSearch, setUserSearch] = useState<string>("");
  const [usersPage, setUsersPage] = useState(1);
  const [pinStatusFilter, setPinStatusFilter] = useState<string>("ALL");
  const [pinSearch, setPinSearch] = useState<string>("");
  const [pinsPage, setPinsPage] = useState(1);
  const [roleHistoryPage, setRoleHistoryPage] = useState(1);

  const debouncedRedisPattern = useDebouncedValue(redisPattern, 300);
  const debouncedUserSearch = useDebouncedValue(userSearch, 300);
  const debouncedPinSearch = useDebouncedValue(pinSearch, 300);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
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

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof ApiProblemError && err.problem.status === 401) {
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
    queryFn: () => adminApi.getOverview(),
    enabled: isAuthorized,
    refetchInterval: activeTab === "overview" ? 15_000 : false,
  });

  const { data: subsPaged, isLoading: loadingSubs } = useQuery({
    queryKey: ["admin-submissions", statusFilter, subsPage],
    queryFn: () =>
      mapApi.listSubmissionsPaged(undefined, {
        status: statusFilter,
        page: subsPage,
        limit: 20,
      }),
    enabled: isAuthorized && activeTab === "moderation",
  });

  const { data: fashionModerationItems = [] } = useQuery({
    queryKey: ["admin-fashion-items", statusFilter],
    queryFn: () =>
      fashionApi.listModerationStoreItems(
        undefined,
        statusFilter as "pending" | "approved" | "rejected"
      ),
    enabled: isAuthorized && activeTab === "moderation",
  });

  const { data: moderationOutfits = [] } = useQuery({
    queryKey: ["admin-outfits", statusFilter],
    queryFn: () =>
      fashionApi.listModerationOutfits(
        undefined,
        statusFilter as "pending" | "approved" | "rejected"
      ),
    enabled: isAuthorized && activeTab === "moderation",
  });

  const { data: moderationVehicles = [] } = useQuery({
    queryKey: ["admin-vehicles", statusFilter],
    queryFn: () =>
      vehicleApi.listModerationVehicles(
        undefined,
        statusFilter as "pending" | "approved" | "rejected"
      ),
    enabled: isAuthorized && activeTab === "moderation",
  });

  const { data: moderationEasterEggs = [] } = useQuery({
    queryKey: ["admin-easter-eggs", statusFilter],
    queryFn: () =>
      easterEggApi.listModerationGuides(
        undefined,
        statusFilter as "pending" | "approved" | "rejected"
      ),
    enabled: isAuthorized && activeTab === "moderation",
  });

  const {
    data: pinsPaged,
    isLoading: loadingPins,
    refetch: refetchPins,
  } = useQuery({
    queryKey: ["admin-pins", pinStatusFilter, debouncedPinSearch, pinsPage],
    queryFn: () =>
      adminApi.listAdminPins(undefined, {
        status: pinStatusFilter,
        q: debouncedPinSearch || undefined,
        page: pinsPage,
        limit: 20,
      }),
    enabled: isAuthorized && activeTab === "pins",
  });

  const {
    data: redisData,
    isLoading: loadingRedis,
    refetch: refetchRedis,
  } = useQuery<AdminRedisInspectorDto>({
    queryKey: ["admin-redis", debouncedRedisPattern],
    queryFn: () => adminApi.getRedis(undefined, debouncedRedisPattern),
    enabled: isAuthorized && activeTab === "redis",
  });

  const {
    data: dbData,
    isLoading: loadingDb,
    refetch: refetchDb,
  } = useQuery<AdminDatabaseDto>({
    queryKey: ["admin-database"],
    queryFn: () => adminApi.getDatabase(),
    enabled: isAuthorized && activeTab === "database",
  });

  const {
    data: errorsPaged,
    isLoading: loadingErrors,
    refetch: refetchErrors,
  } = useQuery({
    queryKey: ["admin-errors", errorFilter, errorsPage],
    queryFn: () =>
      adminApi.listErrorsPaged(undefined, {
        status: errorFilter,
        page: errorsPage,
        limit: 20,
      }),
    enabled: isAuthorized && activeTab === "errors",
  });

  const {
    data: usersPaged,
    isLoading: loadingUsers,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ["admin-users", debouncedUserSearch, usersPage],
    queryFn: () =>
      adminApi.listUsersPaged(undefined, {
        q: debouncedUserSearch || undefined,
        page: usersPage,
        limit: 20,
      }),
    enabled: isAuthorized && activeTab === "users",
  });

  const { data: dynamicRoles = [], refetch: refetchRoles } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: () => adminApi.listRoles(),
    enabled: isFullAdmin && (activeTab === "users" || activeTab === "roles"),
    staleTime: 300_000,
  });

  const { data: publicConfig } = useQuery({
    queryKey: ["public-config"],
    queryFn: () => publicApi.getConfig(),
    staleTime: 300_000,
    enabled: isAuthorized,
  });

  const grafanaUrl =
    process.env.NEXT_PUBLIC_GRAFANA_URL ||
    publicConfig?.app?.operationalUrls?.grafanaUrl ||
    "https://grafana.vcguide.com.br";

  const { data: roleHistoryPaged } = useQuery({
    queryKey: ["admin-role-history", roleHistoryPage],
    queryFn: () =>
      adminApi.listRoleHistory(undefined, { page: roleHistoryPage, limit: 20 }),
    enabled: isFullAdmin && activeTab === "roles",
  });

  if (!hasHydrated || !isAuthorized) {
    return <ContentPageShellSkeleton activeTab="admin" />;
  }

  const notify = (kind: "ok" | "err", text: string) => {
    setFeedback({ kind, text });
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setFeedback(null);
    }, 4000);
  };

  const handleReview = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!isAuthenticated) return;
    setBusyKey(`sub-${id}`);
    try {
      await mapApi.reviewSubmission(
        id,
        { decision, moderatorNotes: modNotes[id]?.trim() || undefined }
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

  const handleReviewFashionItem = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!isAuthenticated) return;
    setBusyKey(`fashion-${id}`);
    try {
      await fashionApi.reviewStoreItem(id, decision);
      await queryClient.invalidateQueries({
        queryKey: ["admin-fashion-items"],
      });
      notify(
        "ok",
        decision === "approved"
          ? `Peça #${id} aprovada no catálogo da loja.`
          : `Peça #${id} rejeitada.`
      );
    } catch (err) {
      handleApiError(err, "Erro ao revisar peça.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleReviewOutfit = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!isAuthenticated) return;
    setBusyKey(`outfit-${id}`);
    try {
      await fashionApi.reviewOutfit(id, decision);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-outfits"] }),
        queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
      ]);
      notify(
        "ok",
        decision === "approved"
          ? `Outfit #${id} aprovado e publicado.`
          : `Outfit #${id} rejeitado.`
      );
    } catch (err) {
      handleApiError(err, "Erro ao revisar outfit.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleReviewVehicle = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!isAuthenticated) return;
    setBusyKey(`vehicle-${id}`);
    try {
      await vehicleApi.reviewVehicle(id, decision);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-vehicles"] }),
        queryClient.invalidateQueries({ queryKey: ["vehicles-catalog"] }),
      ]);
      notify(
        "ok",
        decision === "approved"
          ? `Veículo #${id} aprovado e publicado.`
          : `Veículo #${id} rejeitado.`
      );
    } catch (err) {
      handleApiError(err, "Erro ao revisar veículo.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleReviewEasterEgg = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!isAuthenticated) return;
    setBusyKey(`easteregg-${id}`);
    try {
      await easterEggApi.reviewGuide(id, decision);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-easter-eggs"] }),
        queryClient.invalidateQueries({ queryKey: ["easter-eggs-catalog"] }),
      ]);
      notify(
        "ok",
        decision === "approved"
          ? `Easter Egg #${id} aprovado e publicado.`
          : `Easter Egg #${id} rejeitado.`
      );
    } catch (err) {
      handleApiError(err, "Erro ao revisar Easter Egg.");
    } finally {
      setBusyKey(null);
    }
  };

  const invalidateAdminCatalogQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-pins"] }),
      queryClient.invalidateQueries({ queryKey: ["public-pins"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-submissions"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-fashion-items"] }),
      queryClient.invalidateQueries({ queryKey: ["fashion-items-approved"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-outfits"] }),
      queryClient.invalidateQueries({ queryKey: ["outfits-catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-vehicles"] }),
      queryClient.invalidateQueries({ queryKey: ["vehicles-catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-easter-eggs"] }),
      queryClient.invalidateQueries({ queryKey: ["easter-eggs-catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
    ]);
  };

  const handleDeleteSubmissionAdmin = async (id: number) => {
    if (
      !isAuthenticated ||
      !window.confirm(`Confirmar exclusão definitiva do envio #${id}?`)
    ) {
      return;
    }
    setBusyKey(`sub-${id}`);
    try {
      await mapApi.deleteSubmissionAdmin(id);
      await invalidateAdminCatalogQueries();
      notify("ok", `Envio #${id} removido permanentemente.`);
    } catch (err) {
      handleApiError(err, "Erro ao excluir envio.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteFashionItemAdmin = async (id: number) => {
    if (
      !isAuthenticated ||
      !window.confirm(`Confirmar exclusão definitiva da peça #${id}?`)
    ) {
      return;
    }
    setBusyKey(`fashion-${id}`);
    try {
      await fashionApi.deleteAdminStoreItem(id);
      await invalidateAdminCatalogQueries();
      notify("ok", `Peça #${id} removida permanentemente.`);
    } catch (err) {
      handleApiError(err, "Erro ao excluir peça.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteOutfitAdmin = async (id: number) => {
    if (
      !isAuthenticated ||
      !window.confirm(`Confirmar exclusão definitiva do outfit #${id}?`)
    ) {
      return;
    }
    setBusyKey(`outfit-${id}`);
    try {
      await fashionApi.deleteAdminOutfit(id);
      await invalidateAdminCatalogQueries();
      notify("ok", `Outfit #${id} removido permanentemente.`);
    } catch (err) {
      handleApiError(err, "Erro ao excluir outfit.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteVehicleAdmin = async (id: number) => {
    if (
      !isAuthenticated ||
      !window.confirm(`Confirmar exclusão definitiva do veículo #${id}?`)
    ) {
      return;
    }
    setBusyKey(`vehicle-${id}`);
    try {
      await vehicleApi.deleteAdminVehicle(id);
      await invalidateAdminCatalogQueries();
      notify("ok", `Veículo #${id} removido permanentemente.`);
    } catch (err) {
      handleApiError(err, "Erro ao excluir veículo.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteEasterEggAdmin = async (id: number) => {
    if (
      !isAuthenticated ||
      !window.confirm(`Confirmar exclusão definitiva do Easter Egg #${id}?`)
    ) {
      return;
    }
    setBusyKey(`easteregg-${id}`);
    try {
      await easterEggApi.deleteAdminGuide(id);
      await invalidateAdminCatalogQueries();
      notify("ok", `Easter Egg #${id} removido permanentemente.`);
    } catch (err) {
      handleApiError(err, "Erro ao excluir Easter Egg.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRedisKey = async (key: string) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey(`rk-${key}`);
    try {
      await adminApi.deleteRedisKey(undefined, key);
      await refetchRedis();
      notify("ok", `Chave ${key} removida do Redis.`);
    } catch (err) {
      handleApiError(err, "Erro ao remover chave.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleFlushPrefix = async (prefix: string, label: string) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey(`rf-${prefix}`);
    try {
      const res = await adminApi.flushRedisPrefix(undefined, prefix);
      await refetchRedis();
      notify("ok", `${label}: ${res.deletedCount} chave(s) removida(s).`);
    } catch (err) {
      handleApiError(err, "Erro ao limpar prefixo.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateErrorStatus = async (
    id: number,
    status: "OPEN" | "RESOLVED" | "IGNORED"
  ) => {
    if (!isAuthenticated) return;
    setBusyKey(`err-${id}`);
    try {
      await adminApi.updateErrorStatus(undefined, id, status);
      await Promise.all([refetchErrors(), refetchOverview()]);
      notify("ok", `Incidente #${id} atualizado para ${status}.`);
    } catch (err) {
      handleApiError(err, "Erro ao atualizar status do incidente.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleAssignRole = async (targetUser: AdminUserDto, roleCode: string) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey(`usr-${targetUser.id}`);
    try {
      await adminApi.assignRole(undefined, targetUser.id, roleCode);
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

  const handleUpdateUserStatus = async (
    targetUser: AdminUserDto,
    status: "active" | "pending_verification" | "suspended" | "banned"
  ) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey(`usr-${targetUser.id}`);
    try {
      await adminApi.updateUserStatus(undefined, targetUser.id, status);
      await refetchUsers();
      notify("ok", `Status de @${targetUser.username} alterado para ${status}.`);
    } catch (err) {
      handleApiError(err, "Erro ao atualizar status.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateUserPlan = async (
    targetUser: AdminUserDto,
    plan: "free" | "vip" | "administration"
  ) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey(`usr-${targetUser.id}`);
    try {
      await adminApi.updateUserPlan(undefined, targetUser.id, plan);
      await refetchUsers();
      notify("ok", `Plano de @${targetUser.username} alterado para ${plan}.`);
    } catch (err) {
      handleApiError(err, "Erro ao atualizar plano.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateAdminPin = async (payload: {
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    x: number;
    y: number;
    verified: boolean;
  }) => {
    if (!isAuthenticated) return;
    setBusyKey("pin-create");
    try {
      await adminApi.createAdminPin(undefined, payload);
      await Promise.all([refetchPins(), refetchOverview()]);
      notify("ok", `Pino "${payload.titlePt}" criado no catálogo.`);
    } catch (err) {
      handleApiError(err, "Erro ao criar pino.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleVerifyPin = async (pin: AdminPinDto) => {
    if (!isAuthenticated) return;
    setBusyKey(`pin-${pin.id}`);
    try {
      await adminApi.updateAdminPin(undefined, pin.id, {
        verified: !pin.verified,
      });
      await refetchPins();
      notify("ok", `Pino #${pin.id} atualizado.`);
    } catch (err) {
      handleApiError(err, "Erro ao atualizar pino.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleArchiveAdminPin = async (id: number, hard = false) => {
    if (!isAuthenticated) return;
    setBusyKey(`pin-${id}`);
    try {
      await adminApi.deleteAdminPin(undefined, id, hard);
      await Promise.all([refetchPins(), refetchOverview()]);
      notify("ok", hard ? `Pino #${id} excluído.` : `Pino #${id} arquivado.`);
    } catch (err) {
      handleApiError(err, "Erro ao remover pino.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateRole = async (payload: {
    code: string;
    namePt: string;
    prefix: string;
    weight: number;
    permissions: string[];
  }) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey("role-create");
    try {
      await adminApi.createRole(undefined, payload);
      await refetchRoles();
      notify("ok", `Cargo "${payload.code}" criado.`);
    } catch (err) {
      handleApiError(err, "Erro ao criar cargo.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRole = async (id: number) => {
    if (!isAuthenticated || !isFullAdmin) return;
    setBusyKey(`role-del-${id}`);
    try {
      await adminApi.deleteRole(undefined, id);
      await refetchRoles();
      notify("ok", `Cargo #${id} removido.`);
    } catch (err) {
      handleApiError(err, "Erro ao remover cargo.");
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
    { id: "overview", label: t("ui.admin.tab_overview", "Visão Geral") },
    {
      id: "moderation",
      label: t("ui.admin.tab_moderation", "Moderação"),
      badge: overview?.counts.pendingSubmissionsCount,
    },
    {
      id: "pins",
      label: t("ui.admin.tab_pins", "Pinos"),
      badge: overview?.counts.publishedPinsCount,
    },
    { id: "redis", label: t("ui.admin.tab_redis", "Redis") },
    { id: "database", label: t("ui.admin.tab_database", "Banco de Dados") },
    {
      id: "errors",
      label: t("ui.admin.tab_errors", "Erros"),
      badge: overview?.counts.openErrorsCount,
    },
    { id: "users", label: t("ui.admin.tab_users", "Usuários") },
    ...(isFullAdmin
      ? [
          {
            id: "emails" as const,
            label: t("ui.admin.tab_emails", "E-mails Automáticos"),
          },
          { id: "roles" as const, label: t("ui.admin.tab_roles", "Cargos RBAC") },
        ]
      : []),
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
              {t("ui.admin.title", "Painel Operacional — VC Guide")}
            </h1>
            <p className="mt-1 text-xs text-white/70">
              {t("ui.admin.operator_label", "Operador:")}{" "}
              <span className="font-mono text-sky-300">@{user?.username}</span> •{" "}
              {role?.namePt} •{" "}
              {t(
                "ui.admin.subtitle",
                "Monitoramento ao vivo de PostgreSQL, Redis, Erros e Comunidade"
              )}
            </p>
          </div>

          <a
            href={grafanaUrl}
            target="_blank"
            rel="noreferrer"
            className="font-gta inline-flex items-center gap-1.5 rounded border border-white/25 bg-[#141026]/70 px-3.5 py-2 text-xs font-extrabold tracking-wider text-sky-300 uppercase transition hover:bg-white hover:text-[#141026]"
          >
            <Activity className="size-3.5" />
            {t("ui.admin.open_grafana", "Abrir Grafana")}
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
            submissions={subsPaged?.submissions ?? []}
            fashionItems={fashionModerationItems}
            outfits={moderationOutfits}
            vehicles={moderationVehicles}
            easterEggGuides={moderationEasterEggs}
            pagination={subsPaged?.pagination}
            isLoading={loadingSubs}
            busyKey={busyKey}
            modNotes={modNotes}
            onChangeStatusFilter={(st) => {
              setStatusFilter(st);
              setSubsPage(1);
            }}
            onChangePage={setSubsPage}
            onChangeModNote={(id, note) =>
              setModNotes((prev) => ({ ...prev, [id]: note }))
            }
            onReview={(id, decision) => void handleReview(id, decision)}
            onEditSubmission={(submission) =>
              setAdminEditTarget({ kind: "submission", data: submission })
            }
            onDeleteSubmission={(id) => void handleDeleteSubmissionAdmin(id)}
            onReviewFashionItem={(id, decision) =>
              void handleReviewFashionItem(id, decision)
            }
            onEditFashionItem={(item) =>
              setAdminEditTarget({ kind: "store_item", data: item })
            }
            onDeleteFashionItem={(id) => void handleDeleteFashionItemAdmin(id)}
            onReviewOutfit={(id, decision) =>
              void handleReviewOutfit(id, decision)
            }
            onEditOutfit={(outfit) =>
              setAdminEditTarget({ kind: "outfit", data: outfit })
            }
            onDeleteOutfit={(id) => void handleDeleteOutfitAdmin(id)}
            onReviewVehicle={(id, decision) =>
              void handleReviewVehicle(id, decision)
            }
            onEditVehicle={(vehicle) =>
              setAdminEditTarget({ kind: "vehicle", data: vehicle })
            }
            onDeleteVehicle={(id) => void handleDeleteVehicleAdmin(id)}
            onReviewEasterEgg={(id, decision) =>
              void handleReviewEasterEgg(id, decision)
            }
            onEditEasterEgg={(guide) =>
              setAdminEditTarget({ kind: "easter_egg", data: guide })
            }
            onDeleteEasterEgg={(id) => void handleDeleteEasterEggAdmin(id)}
          />
        )}

        {activeTab === "pins" && (
          <AdminPinsTab
            pins={pinsPaged?.pins ?? []}
            pagination={pinsPaged?.pagination}
            isLoading={loadingPins}
            busyKey={busyKey}
            statusFilter={pinStatusFilter}
            searchQuery={pinSearch}
            onChangeStatusFilter={(st) => {
              setPinStatusFilter(st);
              setPinsPage(1);
            }}
            onChangeSearch={(q) => {
              setPinSearch(q);
              setPinsPage(1);
            }}
            onChangePage={setPinsPage}
            onCreatePin={handleCreateAdminPin}
            onEditPin={(pin) => setAdminEditTarget({ kind: "pin", data: pin })}
            onToggleVerifyPin={handleToggleVerifyPin}
            onArchivePin={handleArchiveAdminPin}
          />
        )}

        {activeTab === "roles" && isFullAdmin && (
          <AdminRolesTab
            roles={dynamicRoles}
            history={roleHistoryPaged?.history ?? []}
            historyPagination={roleHistoryPaged?.pagination}
            isFullAdmin={isFullAdmin}
            busyKey={busyKey}
            onCreateRole={handleCreateRole}
            onDeleteRole={handleDeleteRole}
            onChangeHistoryPage={setRoleHistoryPage}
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
            errorLogs={errorsPaged?.errors ?? []}
            pagination={errorsPaged?.pagination}
            isLoading={loadingErrors}
            busyKey={busyKey}
            expandedErrorId={expandedErrorId}
            onChangeFilter={(f) => {
              setErrorFilter(f);
              setErrorsPage(1);
            }}
            onChangePage={setErrorsPage}
            onToggleExpand={setExpandedErrorId}
            onUpdateErrorStatus={(id, status) =>
              void handleUpdateErrorStatus(id, status)
            }
          />
        )}

        {activeTab === "users" && (
          <AdminUsersTab
            users={usersPaged?.users ?? []}
            pagination={usersPaged?.pagination}
            roleOptions={roleOptions}
            isLoading={loadingUsers}
            isFullAdmin={isFullAdmin}
            busyKey={busyKey}
            searchQuery={userSearch}
            onChangeSearch={(q) => {
              setUserSearch(q);
              setUsersPage(1);
            }}
            onChangePage={setUsersPage}
            onAssignRole={(targetUser, roleCode) =>
              void handleAssignRole(targetUser, roleCode)
            }
            onUpdateStatus={(targetUser, status) =>
              void handleUpdateUserStatus(targetUser, status)
            }
            onUpdatePlan={(targetUser, plan) =>
              void handleUpdateUserPlan(targetUser, plan)
            }
          />
        )}

        {activeTab === "emails" && isFullAdmin && (
          <AdminEmailsTab
            showDedicatedPageLink
            onNotify={notify}
          />
        )}
      </main>

      <AdminEntityEditorModal
        target={adminEditTarget}
        isAuthenticated={isAuthenticated}
        onClose={() => setAdminEditTarget(null)}
        onSaved={invalidateAdminCatalogQueries}
        onNotify={notify}
      />
    </div>
  );
}
