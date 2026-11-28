"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  Car,
  Check,
  Clock,
  Download,
  KeyRound,
  MapPin,
  Send,
  ShieldCheck,
  Shirt,
  Sparkles,
  Trash2,
  UserCog,
  Video,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import {
  authApi,
  easterEggApi,
  fashionApi,
  mapApi,
  vehicleApi,
} from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";
import type {
  PinSubmissionDto,
  PublicUserProfileDto,
  UserSessionDto,
} from "@/types/config";

interface UserProfileClientProps {
  username: string;
}

type ProfileTab = "sheet" | "collection" | "submissions" | "settings";

export function UserProfileClient({ username }: UserProfileClientProps) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const authUser = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [activeTab, setActiveTab] = useState<ProfileTab>("sheet");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const { data: profile, isLoading, isError } = useQuery<PublicUserProfileDto>({
    queryKey: ["public-profile", username],
    queryFn: () => mapApi.getPublicUserProfile(username),
    retry: 1,
  });

  const isOwnProfile = Boolean(
    token &&
      authUser &&
      profile &&
      authUser.username.toLowerCase() === profile.username.toLowerCase()
  );

  const { data: mySubmissions = [], isLoading: loadingSubmissions } = useQuery<
    PinSubmissionDto[]
  >({
    queryKey: ["my-submissions", authUser?.id],
    queryFn: () => mapApi.listMySubmissions(token!),
    enabled: isOwnProfile && activeTab === "submissions",
  });

  const { data: sessionsPayload, isLoading: loadingSessions } = useQuery<{
    sessions: UserSessionDto[];
  }>({
    queryKey: ["my-sessions", authUser?.id],
    queryFn: () => authApi.listSessions(token!, { page: 1, limit: 15 }),
    enabled: isOwnProfile && activeTab === "settings",
  });

  const { data: myOutfitsData } = useQuery({
    queryKey: ["profile-my-outfits", authUser?.id],
    queryFn: () => fashionApi.listMyOutfits(token!),
    enabled: isOwnProfile && activeTab === "collection",
  });

  const { data: myGarageData } = useQuery({
    queryKey: ["profile-my-garage", authUser?.id],
    queryFn: () => vehicleApi.listGarage(token!),
    enabled: isOwnProfile && activeTab === "collection",
  });

  const { data: myEasterEggData } = useQuery({
    queryKey: ["profile-my-easter-eggs", authUser?.id],
    queryFn: () => easterEggApi.listMyProgress(token!),
    enabled: isOwnProfile && activeTab === "collection",
  });

  const handleCancelSubmission = async (submissionId: number) => {
    if (!token) return;
    setFeedback(null);
    try {
      await mapApi.cancelMySubmission(submissionId, token);
      await queryClient.invalidateQueries({
        queryKey: ["my-submissions", authUser?.id],
      });
      setFeedback({ kind: "ok", text: `Envio #${submissionId} cancelado.` });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Erro ao cancelar envio.",
      });
    }
  };

  const handleRevokeSession = async (sessionId: number) => {
    if (!token) return;
    setFeedback(null);
    try {
      await authApi.revokeSession(token, sessionId);
      await queryClient.invalidateQueries({
        queryKey: ["my-sessions", authUser?.id],
      });
      setFeedback({ kind: "ok", text: `Sessão #${sessionId} encerrada.` });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Erro ao encerrar sessão.",
      });
    }
  };

  const handleRevokeOtherSessions = async () => {
    if (!token) return;
    setFeedback(null);
    try {
      const res = await authApi.revokeOtherSessions(token);
      await queryClient.invalidateQueries({
        queryKey: ["my-sessions", authUser?.id],
      });
      setFeedback({
        kind: "ok",
        text: `${res.revokedCount} outra(s) sessão(ões) encerrada(s).`,
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Erro ao encerrar sessões.",
      });
    }
  };

  const handleExportMyData = async () => {
    if (!token) return;
    setExportingData(true);
    setFeedback(null);
    try {
      const data = await authApi.exportMyData(token);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gta6maps-${username}-dados-lgpd.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({
        kind: "ok",
        text: "Exportação JSON gerada com sucesso (LGPD Art. 18).",
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Erro ao exportar seus dados.",
      });
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !deletePassword) return;
    setDeletingAccount(true);
    setFeedback(null);
    try {
      await authApi.deleteMyAccount(token, deletePassword);
      clearSession();
      router.push("/");
    } catch (err) {
      setFeedback({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Não foi possível excluir a conta. Verifique sua senha.",
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || displayNameInput.trim().length < 2) return;
    setSavingProfile(true);
    setFeedback(null);
    try {
      const updated = await authApi.updateProfile(token, {
        displayName: displayNameInput.trim(),
      });
      setUser(updated);
      await queryClient.invalidateQueries({
        queryKey: ["public-profile", username],
      });
      setFeedback({ kind: "ok", text: "Nome de exibição atualizado." });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Erro ao atualizar nome.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !currentPassword || newPassword.length < 8) return;
    setSavingPassword(true);
    setFeedback(null);
    try {
      await authApi.changePassword(token, {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setFeedback({ kind: "ok", text: "Senha alterada com sucesso." });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Senha atual incorreta.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      {/* GTA 6 PS5-Style Top Pause Bar */}
      <GtaTopBar activeTab="profile" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:py-12">
        {isLoading ? (
          <div className="animate-pulse rounded-lg border border-white/15 bg-[#141026]/60 p-8">
            <div className="h-24 w-24 rounded-lg bg-white/10" />
            <div className="mt-4 h-7 w-56 rounded bg-white/10" />
          </div>
        ) : isError || !profile ? (
          <div className="rounded-lg border border-white/20 bg-[#141026]/80 p-10 text-center backdrop-blur-xl">
            <h1 className="font-gta text-2xl font-extrabold tracking-wider text-white uppercase">
              @{username} não encontrado
            </h1>
            <p className="mt-2 text-xs text-white/65">
              Verifique o @usuário ou volte para o mapa.
            </p>
            <Link
              href="/"
              className="font-gta mt-5 inline-flex items-center gap-2 rounded bg-white px-5 py-2.5 text-xs font-extrabold tracking-wider text-[#141026] uppercase"
            >
              Ir para o Mapa
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Own-Profile Sub-Navigation Tabs (Ficha | Meus Envios | Editar Conta) */}
            {isOwnProfile && (
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "sheet", label: "Ficha do Jogador" },
                    { id: "collection", label: "Minha Coleção" },
                    { id: "submissions", label: "Meus Envios" },
                    { id: "settings", label: "Editar Conta" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setFeedback(null);
                      if (tab.id === "settings" && !displayNameInput) {
                        setDisplayNameInput(
                          profile.displayName || profile.username
                        );
                      }
                    }}
                    className={`font-gta cursor-pointer rounded px-4 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                      activeTab === tab.id
                        ? "bg-white text-[#141026] shadow"
                        : "border border-white/20 bg-[#141026]/65 text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {activeTab === "collection" && isOwnProfile ? (
              <section className="flex flex-col gap-5 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl">
                <div className="border-b border-white/20 pb-2.5">
                  <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
                    Minha Coleção em Leonida
                  </h2>
                  <p className="mt-1 text-xs text-white/65">
                    Outfits salvos e criados, veículos na sua garagem e progresso em Easter Eggs.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <Link
                    href="/outfits"
                    className="rounded-lg border border-pink-400/25 bg-pink-500/10 p-4 transition hover:border-pink-400/50"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-pink-300 uppercase">
                      <Shirt className="size-4" />
                      Outfits
                    </div>
                    <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                      {(myOutfitsData?.created.length ?? 0) +
                        (myOutfitsData?.saved.length ?? 0)}
                    </div>
                    <div className="mt-1 text-[11px] text-white/65">
                      {myOutfitsData?.created.length ?? 0} criado(s) •{" "}
                      {myOutfitsData?.saved.length ?? 0} salvo(s)
                    </div>
                  </Link>

                  <Link
                    href="/veiculos"
                    className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-4 transition hover:border-amber-400/50"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
                      <Car className="size-4" />
                      Garagem
                    </div>
                    <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                      {myGarageData?.totalCount ?? 0}
                    </div>
                    <div className="mt-1 text-[11px] text-white/65">
                      Veículo(s) marcados na garagem
                    </div>
                  </Link>

                  <Link
                    href="/easter-eggs"
                    className="rounded-lg border border-purple-400/25 bg-purple-500/10 p-4 transition hover:border-purple-400/50"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-purple-300 uppercase">
                      <Sparkles className="size-4" />
                      Easter Eggs
                    </div>
                    <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                      {myEasterEggData?.totalCount ?? 0}
                    </div>
                    <div className="mt-1 text-[11px] text-white/65">
                      Passo(s) de guias concluído(s)
                    </div>
                  </Link>
                </div>

                {((myOutfitsData?.saved.length ?? 0) > 0 ||
                  (myOutfitsData?.created.length ?? 0) > 0) && (
                  <div className="rounded-lg border border-white/10 bg-black/25 p-4">
                    <h3 className="font-gta mb-3 text-sm font-bold tracking-wider text-pink-200 uppercase">
                      Seus Outfits Salvos &amp; Criados
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        ...(myOutfitsData?.created ?? []),
                        ...(myOutfitsData?.saved ?? []),
                      ]
                        .filter(
                          (item, idx, arr) =>
                            arr.findIndex((x) => x.slug === item.slug) === idx
                        )
                        .map((outfit) => (
                          <Link
                            key={outfit.slug}
                            href="/outfits"
                            className="flex items-center justify-between rounded border border-white/10 bg-white/[0.03] px-3 py-2 text-xs hover:border-pink-400/40"
                          >
                            <span className="truncate font-semibold text-white">
                              {outfit.titlePt}
                            </span>
                            <span className="font-mono text-emerald-300">
                              ${outfit.totalPriceUsd.toLocaleString("en-US")}
                            </span>
                          </Link>
                        ))}
                    </div>
                  </div>
                )}
              </section>
            ) : activeTab === "submissions" && isOwnProfile ? (
              <section className="rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl">
                <div className="mb-4 flex items-center justify-between border-b border-white/20 pb-2.5">
                  <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                    <Send className="size-4 text-sky-300" />
                    Meus Envios para a Comunidade
                  </h2>
                  <span className="font-mono text-xs text-white/60">
                    {mySubmissions.length} registro(s)
                  </span>
                </div>

                {loadingSubmissions ? (
                  <div className="py-8 text-center text-xs text-white/60">
                    Carregando envios...
                  </div>
                ) : mySubmissions.length === 0 ? (
                  <div className="rounded border border-dashed border-white/15 py-8 text-center text-xs text-white/55">
                    Você ainda não enviou fotos, vídeos ou novos locais no mapa.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {mySubmissions.map((item) => {
                      const badge =
                        item.status === "approved"
                          ? {
                              cls: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
                              label: "Aprovado",
                              icon: <Check className="size-3" />,
                            }
                          : item.status === "rejected"
                            ? {
                                cls: "border-red-400/40 bg-red-500/15 text-red-300",
                                label: "Rejeitado",
                                icon: <XCircle className="size-3" />,
                              }
                            : {
                                cls: "border-amber-400/40 bg-amber-500/15 text-amber-300",
                                label: "Pendente",
                                icon: <Clock className="size-3" />,
                              };

                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded border border-white/15 bg-black/25 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="font-gta text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                              #{item.id} •{" "}
                              {item.submissionType === "pin_photo"
                                ? "Foto"
                                : item.submissionType === "new_pin"
                                  ? "Novo Local"
                                  : "Guia em Vídeo"}{" "}
                              • {new Date(item.createdAt).toLocaleDateString("pt-BR")}
                            </div>
                            <div className="truncate text-sm font-bold text-white">
                              {item.targetPinTitlePt ??
                                String(item.payload.titlePt ?? "Local enviado")}
                            </div>
                            {item.moderatorNotes && (
                              <div className="mt-0.5 text-xs text-white/65">
                                Nota da moderação: {item.moderatorNotes}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {item.status === "pending" && (
                              <button
                                type="button"
                                onClick={() => void handleCancelSubmission(item.id)}
                                className="cursor-pointer rounded border border-red-400/35 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-200 transition hover:bg-red-500 hover:text-white"
                              >
                                Cancelar envio
                              </button>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-bold ${badge.cls}`}
                            >
                              {badge.icon}
                              {badge.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : activeTab === "settings" && isOwnProfile ? (
              <section className="grid gap-6 md:grid-cols-2">
                {feedback && (
                  <div
                    className={`rounded border px-4 py-2.5 text-xs font-semibold md:col-span-2 ${
                      feedback.kind === "ok"
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        : "border-red-400/40 bg-red-500/15 text-red-200"
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleSaveDisplayName(e)}
                  className="flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl"
                >
                  <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                    <UserCog className="size-4 text-sky-300" />
                    Nome de Exibição
                  </h2>
                  <label className="text-xs text-white/70">
                    Como seu nome aparece no perfil e nos créditos
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    className="h-10 rounded border border-white/20 bg-black/40 px-3 text-sm text-white focus:border-sky-300 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="font-gta mt-1 h-10 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-sky-200 disabled:opacity-50"
                  >
                    {savingProfile ? "Salvando..." : "Salvar Nome"}
                  </button>
                </form>

                <form
                  onSubmit={(e) => void handleChangePassword(e)}
                  className="flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl"
                >
                  <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                    <KeyRound className="size-4 text-sky-300" />
                    Alterar Senha
                  </h2>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Senha atual"
                    className="h-10 rounded border border-white/20 bg-black/40 px-3 text-sm text-white placeholder:text-white/40 focus:border-sky-300 focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nova senha (mín. 8 caracteres)"
                    className="h-10 rounded border border-white/20 bg-black/40 px-3 text-sm text-white placeholder:text-white/40 focus:border-sky-300 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="font-gta mt-1 h-10 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-sky-200 disabled:opacity-50"
                  >
                    {savingPassword ? "Atualizando..." : "Atualizar Senha"}
                  </button>
                </form>

                {/* LGPD Art. 18 Self-service: Data Portability & Account Deletion */}
                <div className="grid gap-6 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl md:col-span-2 md:grid-cols-2">
                  <div className="flex flex-col justify-between gap-4">
                    <div>
                      <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                        <ShieldCheck className="size-4 text-emerald-300" />
                        Seus Dados &amp; Privacidade (LGPD Art. 18)
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-white/70">
                        Baixe a cópia completa dos seus dados cadastrais,
                        preferências, histórico recente de sessões e checklist
                        salvo em formato JSON estruturado.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={exportingData}
                      onClick={() => void handleExportMyData()}
                      className="font-gta inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded border border-emerald-400/40 bg-emerald-500/15 px-4 text-xs font-extrabold tracking-wider text-emerald-200 uppercase transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      <Download className="size-4" />
                      {exportingData
                        ? "Gerando arquivo..."
                        : "Baixar Meus Dados (JSON)"}
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => void handleDeleteAccount(e)}
                    className="flex flex-col gap-3 rounded-lg border border-red-400/25 bg-red-950/20 p-4"
                  >
                    <h3 className="font-gta flex items-center gap-2 text-sm font-extrabold tracking-wider text-red-300 uppercase">
                      <Trash2 className="size-4" />
                      Excluir Conta Permanentemente
                    </h3>
                    <p className="text-[11px] leading-relaxed text-white/65">
                      Esta ação revoga todas as sessões e remove definitivamente
                      seus dados pessoais e checklist na nuvem.
                    </p>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Confirme sua senha atual para excluir"
                      className="h-10 rounded border border-red-400/30 bg-black/40 px-3 text-sm text-white placeholder:text-white/40 focus:border-red-300 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={deletingAccount || !deletePassword}
                      className="font-gta inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded bg-red-600 px-4 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-red-500 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                      {deletingAccount
                        ? "Excluindo conta..."
                        : "Excluir Conta Definitivamente"}
                    </button>
                  </form>
                </div>

                {/* Active Sessions Management */}
                <div className="rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl md:col-span-2">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
                    <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
                      Sessões Recentes &amp; Dispositivos
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleRevokeOtherSessions()}
                      className="cursor-pointer rounded border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500 hover:text-[#141026]"
                    >
                      Encerrar outras sessões
                    </button>
                  </div>

                  {loadingSessions ? (
                    <div className="py-4 text-xs text-white/60">
                      Carregando sessões...
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {(sessionsPayload?.sessions ?? []).map((sess) => (
                        <div
                          key={sess.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-black/25 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-sky-300">
                              #{sess.id}
                            </span>{" "}
                            • {sess.platform} • {sess.ip} •{" "}
                            <span className="text-white/65">
                              {new Date(sess.loginTime).toLocaleString("pt-BR")}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                                sess.status === "active"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-white/10 text-white/60"
                              }`}
                            >
                              {sess.status}
                            </span>
                            {sess.status === "active" && (
                              <button
                                type="button"
                                onClick={() => void handleRevokeSession(sess.id)}
                                className="cursor-pointer rounded border border-red-400/35 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-200 hover:bg-red-500 hover:text-white"
                              >
                                Encerrar
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            ) : (
          <div className="flex flex-col gap-8">
            {/* GTA 6 Character Sheet Split Layout (Inspired by Jason / Lucia PS5 Screen) */}
            <section className="grid gap-8 md:grid-cols-[300px_1fr] md:items-start">
              {/* Left: Character Identity Panel */}
              <div className="flex flex-col items-center rounded-lg border border-white/20 bg-[#141026]/65 p-6 text-center shadow-2xl backdrop-blur-xl">
                <div className="font-gta flex size-28 items-center justify-center rounded-lg border-2 border-white/30 bg-gradient-to-br from-[#5b3fa8] via-[#3d2978] to-[#141026] text-4xl font-extrabold tracking-wider text-white shadow-xl">
                  {profile.username.slice(0, 2).toUpperCase()}
                </div>

                <h1 className="font-gta mt-4 text-3xl font-extrabold tracking-wider text-white uppercase">
                  {profile.displayName || profile.username}
                </h1>

                <div className="mt-1 font-mono text-sm font-semibold text-sky-300">
                  @{profile.username}
                </div>

                {profile.role && (
                  <span className="font-gta mt-3 inline-block rounded bg-white px-3 py-0.5 text-xs font-extrabold tracking-wider text-[#141026] uppercase">
                    {profile.role.namePt}
                  </span>
                )}

                <div className="mt-6 w-full border-t border-white/15 pt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-gta font-bold tracking-wider text-white/70 uppercase">
                      Leonida
                    </span>
                    <span className="font-mono font-bold text-white">
                      {profile.stats.completionPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                    <div
                      className="h-full bg-white transition-all"
                      style={{ width: `${profile.stats.completionPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right: GTA 6 Hairline Character Stats Table */}
              <div className="rounded-lg border border-white/15 bg-[#141026]/55 p-6 shadow-2xl backdrop-blur-xl">
                <div className="border-b border-white/25 pb-2.5">
                  <h2 className="font-gta text-2xl font-extrabold tracking-wider text-white uppercase">
                    {profile.displayName || `@${profile.username}`}
                  </h2>
                </div>

                <dl className="divide-y divide-white/15 text-sm">
                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      Cargo
                    </dt>
                    <dd className="font-gta font-bold tracking-wider text-white uppercase">
                      {profile.role?.namePt ?? "Membro"}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      Progresso em Leonida
                    </dt>
                    <dd className="font-mono font-bold text-sky-300">
                      {profile.stats.completionPercent}%
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      Locais encontrados
                    </dt>
                    <dd className="font-mono font-bold text-emerald-300">
                      {profile.stats.foundPinsCount} / {profile.stats.totalPinsCount}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      Fotos aprovadas
                    </dt>
                    <dd className="font-mono font-bold text-white">
                      {profile.stats.approvedPhotosCount}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      Vídeos aprovados
                    </dt>
                    <dd className="font-mono font-bold text-white">
                      {profile.stats.approvedVideosCount}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      Membro desde
                    </dt>
                    <dd className="font-mono text-white/90">
                      {new Date(profile.createdAt).toLocaleDateString("pt-BR")}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Recent Approved Contributions (GTA 6 Registro Style) */}
            <section className="rounded-lg border border-white/15 bg-[#141026]/65 p-6 backdrop-blur-xl">
              <div className="mb-4 border-b border-white/20 pb-2">
                <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
                  Registro de Contribuições
                </h2>
              </div>

              {profile.recentContributions.length === 0 ? (
                <div className="rounded border border-dashed border-white/15 py-8 text-center text-xs text-white/55">
                  Nenhuma foto ou vídeo publicado ainda por @{profile.username}.
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {profile.recentContributions.map((item, idx) => (
                    <Link
                      key={`${item.type}-${item.pinSlug}-${idx}`}
                      href={`/mapa/${encodeURIComponent(item.regionSlug || "leonida")}/${encodeURIComponent(item.categorySlug)}/${encodeURIComponent(item.pinSlug)}`}
                      className="group flex items-center justify-between gap-3 rounded border border-white/15 bg-black/25 px-3.5 py-3 transition hover:border-white hover:bg-white hover:text-[#141026]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="rounded border border-white/15 bg-white/10 p-2 group-hover:border-[#141026]/20 group-hover:bg-[#141026]/10">
                          {item.type === "photo" ? (
                            <Camera className="size-4 text-sky-300 group-hover:text-[#141026]" />
                          ) : (
                            <Video className="size-4 text-violet-300 group-hover:text-[#141026]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">
                            {item.pinTitlePt}
                          </div>
                          <div className="truncate text-[11px] opacity-65">
                            {item.label}
                          </div>
                        </div>
                      </div>
                      <MapPin className="size-4 shrink-0 opacity-60 group-hover:opacity-100" />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
            )}
          </div>
        )}
      </main>
      <GtaFooter />
    </div>
  );
}
