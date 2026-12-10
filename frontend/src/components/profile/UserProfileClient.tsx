"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Camera,
  Car,
  Check,
  Clock,
  Download,
  Heart,
  KeyRound,
  Mail,
  MapPin,
  NotebookPen,
  Route,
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
import { useEffect, useMemo, useState } from "react";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { useTranslation } from "@/context/TranslationContext";
import {
  authApi,
  easterEggApi,
  fashionApi,
  mapApi,
  vehicleApi,
} from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";
import {
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import type {
  PersonalNoteTargetType,
  PinSubmissionDto,
  PublicUserProfileDto,
  UserSessionDto,
} from "@/types/config";

interface UserProfileClientProps {
  username: string;
}

type ProfileTab = "sheet" | "collection" | "notes" | "submissions" | "settings";

const SEVEN_DAYS_MS = 7 * 86_400_000;
const THIRTY_DAYS_MS = 30 * 86_400_000;

function formatCooldownStatus(
  lastUpdatedAt: number | null | undefined,
  cooldownMs: number
): { allowed: boolean; remainingDays: number } {
  if (!lastUpdatedAt || !Number.isFinite(lastUpdatedAt)) {
    return { allowed: true, remainingDays: 0 };
  }
  const elapsed = Date.now() - lastUpdatedAt;
  if (elapsed >= cooldownMs) {
    return { allowed: true, remainingDays: 0 };
  }
  const remainingDays = Math.max(1, Math.ceil((cooldownMs - elapsed) / 86_400_000));
  return { allowed: false, remainingDays };
}

function getNoteHref(targetType: PersonalNoteTargetType, targetSlug: string): string {
  switch (targetType) {
    case "pin":
      return `/?pin=${encodeURIComponent(targetSlug)}`;
    case "outfit":
      return `/outfits?outfit=${encodeURIComponent(targetSlug)}`;
    case "vehicle":
      return `/veiculos?vehicle=${encodeURIComponent(targetSlug)}`;
    case "easter_egg":
      return `/easter-eggs?guia=${encodeURIComponent(targetSlug)}`;
    case "cheat":
      return `/codigos?codigo=${encodeURIComponent(targetSlug)}`;
  }
}

const NOTE_TYPE_LABELS: Record<
  PersonalNoteTargetType,
  { pt: string; en: string }
> = {
  pin: { pt: "Local / Pino", en: "Map Pin" },
  outfit: { pt: "Outfit", en: "Outfit" },
  vehicle: { pt: "Veículo", en: "Vehicle" },
  easter_egg: { pt: "Easter Egg", en: "Easter Egg" },
  cheat: { pt: "Código", en: "Cheat" },
};

export function UserProfileClient({ username }: UserProfileClientProps) {
  const { language } = useTranslation();
  const isEn = language === "en-US";
  const queryClient = useQueryClient();
  const router = useRouter();

  const authUser = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [activeTab, setActiveTab] = useState<ProfileTab>("sheet");
  const [collectionFilter, setCollectionFilter] = useState<
    "all" | "outfits" | "vehicles" | "easter_eggs"
  >("all");
  const [onlyLikedCollection, setOnlyLikedCollection] = useState(false);
  const [noteFilter, setNoteFilter] = useState<PersonalNoteTargetType | "all">(
    "all"
  );
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteUsernameConfirm, setDeleteUsernameConfirm] = useState("");
  const [deleteEmailConfirm, setDeleteEmailConfirm] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const hydrateFromCloud = usePersonalNotesStore((s) => s.hydrateFromCloud);
  const isHydratingNotes = usePersonalNotesStore((s) => s.isHydrating);

  const { data: profile, isLoading, isError } = useQuery<PublicUserProfileDto>({
    queryKey: ["public-profile", username],
    queryFn: () => mapApi.getPublicUserProfile(username),
    retry: 1,
  });

  const isOwnProfile = Boolean(
    isAuthenticated &&
      authUser &&
      profile &&
      authUser.username.toLowerCase() === profile.username.toLowerCase()
  );

  const { data: mySubmissions = [], isLoading: loadingSubmissions } = useQuery<
    PinSubmissionDto[]
  >({
    queryKey: ["my-submissions", authUser?.id],
    queryFn: () => mapApi.listMySubmissions(),
    enabled: isOwnProfile && activeTab === "submissions",
  });

  const { data: sessionsPayload, isLoading: loadingSessions } = useQuery<{
    sessions: UserSessionDto[];
  }>({
    queryKey: ["my-sessions", authUser?.id],
    queryFn: () => authApi.listSessions(undefined, { page: 1, limit: 15 }),
    enabled: isOwnProfile && activeTab === "settings",
  });

  const { data: myOutfitsData } = useQuery({
    queryKey: ["profile-my-outfits", authUser?.id],
    queryFn: () => fashionApi.listMyOutfits(),
    enabled: isOwnProfile && activeTab === "collection",
  });

  const { data: myGarageData } = useQuery({
    queryKey: ["profile-my-garage", authUser?.id],
    queryFn: () => vehicleApi.listGarage(),
    enabled: isOwnProfile && activeTab === "collection",
  });

  const { data: myEasterEggData } = useQuery({
    queryKey: ["profile-my-easter-eggs", authUser?.id],
    queryFn: () => easterEggApi.listMyProgress(),
    enabled: isOwnProfile && activeTab === "collection",
  });

  const handleCancelSubmission = async (submissionId: number) => {
    if (!isAuthenticated) return;
    setFeedback(null);
    try {
      await mapApi.cancelMySubmission(submissionId);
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
    if (!isAuthenticated) return;
    setFeedback(null);
    try {
      await authApi.revokeSession(undefined, sessionId);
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
    if (!isAuthenticated) return;
    setFeedback(null);
    try {
      const res = await authApi.revokeOtherSessions();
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
    if (!isAuthenticated) return;
    setExportingData(true);
    setFeedback(null);
    try {
      const data = await authApi.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vcguide-${username}-dados-lgpd.json`;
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

  const noteScope = getNoteScope(authUser?.id);

  useEffect(() => {
    if (isOwnProfile && isAuthenticated && authUser?.id) {
      void hydrateFromCloud(undefined, authUser.id);
    }
  }, [isOwnProfile, isAuthenticated, authUser?.id, hydrateFromCloud]);

  const personalNotes = useMemo(() => {
    const prefix = `${noteScope}:`;
    return Object.entries(notesByKey)
      .filter(([key, note]) => {
        if (!key.startsWith(prefix)) return false;
        if (noteFilter !== "all" && note.targetType !== noteFilter) return false;
        return true;
      })
      .map(([, note]) => note)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notesByKey, noteScope, noteFilter]);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !authUser) return;
    const cleanUsername = deleteUsernameConfirm.trim().replace(/^@/, "");
    const cleanEmail = deleteEmailConfirm.trim();
    if (!cleanUsername || !cleanEmail || !deletePassword) return;
    setDeletingAccount(true);
    setFeedback(null);
    try {
      await authApi.deleteMyAccount(undefined, {
        username: cleanUsername,
        email: cleanEmail,
        password: deletePassword,
      });
      clearSession();
      router.push("/");
    } catch (err) {
      setFeedback({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Não foi possível excluir a conta. Confirme @, e-mail e senha atual.",
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || displayNameInput.trim().length < 2) return;
    setSavingProfile(true);
    setFeedback(null);
    try {
      const updated = await authApi.updateProfile(undefined, {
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

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    const normalized = usernameInput.trim().replace(/^@/, "").toLowerCase();
    if (normalized.length < 3) return;
    setSavingUsername(true);
    setFeedback(null);
    try {
      const updated = await authApi.updateProfile(undefined, {
        username: normalized,
      });
      setUser(updated);
      setUsernameInput(updated.username);
      await queryClient.invalidateQueries({
        queryKey: ["public-profile", updated.username],
      });
      setFeedback({ kind: "ok", text: `@username atualizado para @${updated.username}.` });
      if (updated.username.toLowerCase() !== username.toLowerCase()) {
        router.replace(`/perfil/${encodeURIComponent(updated.username)}`);
      }
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Erro ao atualizar @username.",
      });
    } finally {
      setSavingUsername(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    const normalized = emailInput.trim().toLowerCase();
    if (!normalized.includes("@")) return;
    setSavingEmail(true);
    setFeedback(null);
    try {
      const updated = await authApi.updateProfile(undefined, {
        email: normalized,
      });
      setUser(updated);
      setEmailInput(updated.email);
      setFeedback({ kind: "ok", text: "E-mail da conta atualizado com sucesso." });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Erro ao atualizar e-mail.",
      });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !currentPassword || newPassword.length < 8) return;
    setSavingPassword(true);
    setFeedback(null);
    try {
      await authApi.changePassword(undefined, {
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
            {/* Own-Profile Sub-Navigation Tabs (Ficha | Coleção | Anotações | Meus Envios | Editar Conta) */}
            {isOwnProfile && (
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    {
                      id: "sheet",
                      label: isEn ? "Player Sheet" : "Ficha do Jogador",
                    },
                    {
                      id: "collection",
                      label: isEn ? "Liked & Collection" : "Curtidos & Coleção",
                    },
                    {
                      id: "notes",
                      label: isEn ? "My Notes" : "Minhas Anotações",
                    },
                    {
                      id: "submissions",
                      label: isEn ? "My Submissions" : "Meus Envios",
                    },
                    {
                      id: "settings",
                      label: isEn ? "Edit Account" : "Editar Conta",
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setFeedback(null);
                      if (tab.id === "settings") {
                        setDisplayNameInput(
                          authUser?.displayName ||
                            profile.displayName ||
                            profile.username
                        );
                        setUsernameInput(authUser?.username ?? profile.username);
                        setEmailInput(authUser?.email ?? "");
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
              (() => {
                type OutfitMerged = {
                  slug: string;
                  titlePt: string;
                  characterCode: string;
                  styleTag: string;
                  totalPriceUsd: number;
                  coverUrl: string | null;
                  storePinSlugs: string[];
                  votesCount: number;
                  isCreated: boolean;
                  isSaved: boolean;
                  isLiked: boolean;
                };
                const outfitMap = new Map<string, OutfitMerged>();
                const addOutfitFlag = (
                  list: NonNullable<typeof myOutfitsData>["created"],
                  flag: "isCreated" | "isSaved" | "isLiked"
                ) => {
                  for (const o of list) {
                    const existing = outfitMap.get(o.slug);
                    const cover = o.imageUrls?.[0] ?? o.coverImageUrl ?? null;
                    if (existing) {
                      existing[flag] = true;
                      if (!existing.coverUrl && cover) existing.coverUrl = cover;
                    } else {
                      outfitMap.set(o.slug, {
                        slug: o.slug,
                        titlePt: o.titlePt,
                        characterCode: o.characterCode,
                        styleTag: o.styleTag,
                        totalPriceUsd: o.totalPriceUsd,
                        coverUrl: cover,
                        storePinSlugs: o.storePinSlugs ?? [],
                        votesCount: o.votesCount ?? 0,
                        isCreated: flag === "isCreated",
                        isSaved: flag === "isSaved",
                        isLiked: flag === "isLiked",
                      });
                    }
                  }
                };
                addOutfitFlag(myOutfitsData?.liked ?? [], "isLiked");
                addOutfitFlag(myOutfitsData?.saved ?? [], "isSaved");
                addOutfitFlag(myOutfitsData?.created ?? [], "isCreated");

                const outfitCards = Array.from(outfitMap.values()).filter((o) =>
                  onlyLikedCollection ? o.isLiked : true
                );

                type VehicleMerged = {
                  id: number;
                  slug: string;
                  title: string;
                  vehicleClass: string;
                  priceUsd: number | null;
                  coverUrl: string | null;
                  primaryPinSlug: string | null;
                  votesCount: number;
                  inGarage: boolean;
                  isLiked: boolean;
                };
                const vehicleMap = new Map<number, VehicleMerged>();
                for (const v of myGarageData?.likedVehicles ?? []) {
                  vehicleMap.set(v.id, {
                    id: v.id,
                    slug: v.slug,
                    title: `${v.manufacturer} ${v.modelName}`,
                    vehicleClass: v.vehicleClass,
                    priceUsd: v.priceUsd ?? null,
                    coverUrl: v.imageUrls?.[0] ?? v.imageUrl ?? null,
                    primaryPinSlug: v.locations?.[0]?.pinSlug ?? v.recommendedModShopPinSlug ?? null,
                    votesCount: v.votesCount ?? 0,
                    inGarage: false,
                    isLiked: true,
                  });
                }
                for (const v of myGarageData?.garageVehicles ?? []) {
                  const existing = vehicleMap.get(v.id);
                  if (existing) {
                    existing.inGarage = true;
                  } else {
                    vehicleMap.set(v.id, {
                      id: v.id,
                      slug: v.slug,
                      title: `${v.manufacturer} ${v.modelName}`,
                      vehicleClass: v.vehicleClass,
                      priceUsd: v.priceUsd ?? null,
                      coverUrl: v.imageUrls?.[0] ?? v.imageUrl ?? null,
                      primaryPinSlug: v.locations?.[0]?.pinSlug ?? v.recommendedModShopPinSlug ?? null,
                      votesCount: v.votesCount ?? 0,
                      inGarage: true,
                      isLiked: false,
                    });
                  }
                }
                const vehicleCards = Array.from(vehicleMap.values()).filter((v) =>
                  onlyLikedCollection ? v.isLiked : true
                );

                const likedGuides = myEasterEggData?.likedGuides ?? [];
                const showOutfits =
                  collectionFilter === "all" || collectionFilter === "outfits";
                const showVehicles =
                  collectionFilter === "all" || collectionFilter === "vehicles";
                const showEasterEggs =
                  collectionFilter === "all" || collectionFilter === "easter_eggs";

                return (
              <section className="flex flex-col gap-5 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/20 pb-3">
                  <div>
                    <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                      <Heart className="size-4 fill-pink-400 text-pink-400" />
                      {isEn
                        ? "Likes & Leonida Collection"
                        : "Curtidos & Coleção em Leonida"}
                    </h2>
                    <p className="mt-1 text-xs text-white/65">
                      {isEn
                        ? "Everything you liked, bookmarked, or added to your garage and progress."
                        : "Tudo o que você curtiu com Gostei, salvou nos favoritos ou adicionou à sua garagem e progresso."}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-pressed={onlyLikedCollection}
                    onClick={() => setOnlyLikedCollection((p) => !p)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      onlyLikedCollection
                        ? "border-pink-400/60 bg-pink-500/25 text-pink-100"
                        : "border-white/15 bg-white/5 text-white/75 hover:text-white"
                    }`}
                  >
                    <Heart className={`size-3.5 ${onlyLikedCollection ? "fill-current text-pink-400" : ""}`} />
                    {onlyLikedCollection
                      ? isEn
                        ? "Showing Likes only"
                        : "Mostrando apenas Gostei"
                      : isEn
                        ? "Filter Likes only"
                        : "Filtrar apenas Gostei"}
                  </button>
                </div>

                {/* KPI Summary Row */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setCollectionFilter("outfits")}
                    className={`cursor-pointer rounded-lg border p-3.5 text-left transition ${
                      collectionFilter === "outfits"
                        ? "border-pink-400 bg-pink-500/20"
                        : "border-pink-400/25 bg-pink-500/10 hover:border-pink-400/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-pink-300 uppercase">
                      <Shirt className="size-4" />
                      Outfits
                    </div>
                    <div className="mt-1.5 font-mono text-2xl font-extrabold text-white">
                      {outfitCards.length}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/65">
                      {myOutfitsData?.liked?.length ?? 0}{" "}
                      {isEn ? "liked" : "curtido(s)"} •{" "}
                      {myOutfitsData?.saved.length ?? 0}{" "}
                      {isEn ? "saved" : "salvo(s)"} •{" "}
                      {myOutfitsData?.created.length ?? 0}{" "}
                      {isEn ? "created" : "criado(s)"}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCollectionFilter("vehicles")}
                    className={`cursor-pointer rounded-lg border p-3.5 text-left transition ${
                      collectionFilter === "vehicles"
                        ? "border-amber-400 bg-amber-500/20"
                        : "border-amber-400/25 bg-amber-500/10 hover:border-amber-400/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
                      <Car className="size-4" />
                      {isEn ? "Vehicles & Garage" : "Veículos & Garagem"}
                    </div>
                    <div className="mt-1.5 font-mono text-2xl font-extrabold text-white">
                      {vehicleCards.length}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/65">
                      {myGarageData?.likedVehicles?.length ?? 0}{" "}
                      {isEn ? "liked" : "curtido(s)"} •{" "}
                      {myGarageData?.totalCount ?? 0}{" "}
                      {isEn ? "in garage" : "na garagem"}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCollectionFilter("easter_eggs")}
                    className={`cursor-pointer rounded-lg border p-3.5 text-left transition ${
                      collectionFilter === "easter_eggs"
                        ? "border-purple-400 bg-purple-500/20"
                        : "border-purple-400/25 bg-purple-500/10 hover:border-purple-400/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-purple-300 uppercase">
                      <Sparkles className="size-4" />
                      Easter Eggs
                    </div>
                    <div className="mt-1.5 font-mono text-2xl font-extrabold text-white">
                      {likedGuides.length}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/65">
                      {likedGuides.length} {isEn ? "liked" : "curtido(s)"} •{" "}
                      {myEasterEggData?.totalCount ?? 0}{" "}
                      {isEn ? "steps completed" : "passo(s) concluído(s)"}
                    </div>
                  </button>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "all", label: "Tudo" },
                      { id: "outfits", label: `Outfits (${outfitCards.length})` },
                      { id: "vehicles", label: `Veículos (${vehicleCards.length})` },
                      { id: "easter_eggs", label: `Easter Eggs (${likedGuides.length})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setCollectionFilter(pill.id)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                        collectionFilter === pill.id
                          ? "bg-white text-[#141026]"
                          : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* Outfits Section */}
                {showOutfits && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-gta flex items-center gap-1.5 text-sm font-extrabold tracking-wider text-pink-200 uppercase">
                        <Shirt className="size-4 text-pink-400" />
                        Outfits ({outfitCards.length})
                      </h3>
                      <Link
                        href="/outfits"
                        className="text-[11px] font-semibold text-pink-300 hover:underline"
                      >
                        Explorar Lookbook &rarr;
                      </Link>
                    </div>

                    {outfitCards.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-white/15 bg-black/25 p-5 text-center text-xs text-white/55">
                        Nenhum outfit {onlyLikedCollection ? "curtido" : "salvo ou curtido"} ainda.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {outfitCards.map((outfit) => (
                          <article
                            key={outfit.slug}
                            className="flex flex-col overflow-hidden rounded-xl border border-white/15 bg-black/35 transition hover:border-pink-400/45"
                          >
                            <div className="relative h-32 w-full overflow-hidden bg-[#0e0b1a]">
                              {outfit.coverUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={outfit.coverUrl}
                                  alt={outfit.titlePt}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_top_right,rgba(236,72,153,0.22),transparent_60%)]">
                                  <Shirt className="size-7 text-pink-300/60" />
                                </div>
                              )}
                              <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                                <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-pink-200 uppercase backdrop-blur-sm">
                                  {outfit.characterCode}
                                </span>
                                {outfit.isLiked && (
                                  <span className="inline-flex items-center gap-1 rounded bg-pink-500/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    <Heart className="size-2.5 fill-current" />
                                    Gostei
                                  </span>
                                )}
                                {outfit.isSaved && (
                                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/85 px-1.5 py-0.5 text-[10px] font-bold text-[#141026]">
                                    <Bookmark className="size-2.5 fill-current" />
                                    Salvo
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col gap-2 p-3">
                              <div className="flex items-start justify-between gap-2">
                                <span className="line-clamp-1 text-xs font-extrabold text-white uppercase">
                                  {outfit.titlePt}
                                </span>
                                <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-300">
                                  ${outfit.totalPriceUsd.toLocaleString("en-US")}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/outfits?outfit=${encodeURIComponent(outfit.slug)}`}
                                  className="flex-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-center text-[11px] font-bold text-white/85 hover:bg-white/15"
                                >
                                  Abrir Outfit
                                </Link>
                                {outfit.storePinSlugs.length > 0 && (
                                  <Link
                                    href={`/?routeSlugs=${encodeURIComponent(
                                      outfit.storePinSlugs.join(",")
                                    )}&routeLabel=${encodeURIComponent(outfit.titlePt)}`}
                                    className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
                                  >
                                    <Route className="size-3" />
                                    Rota
                                  </Link>
                                )}
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Vehicles Section */}
                {showVehicles && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-gta flex items-center gap-1.5 text-sm font-extrabold tracking-wider text-amber-200 uppercase">
                        <Car className="size-4 text-amber-400" />
                        Veículos &amp; Garagem ({vehicleCards.length})
                      </h3>
                      <Link
                        href="/veiculos"
                        className="text-[11px] font-semibold text-amber-300 hover:underline"
                      >
                        Abrir Catálogo &rarr;
                      </Link>
                    </div>

                    {vehicleCards.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-white/15 bg-black/25 p-5 text-center text-xs text-white/55">
                        Nenhum veículo {onlyLikedCollection ? "curtido" : "curtido ou na garagem"} ainda.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {vehicleCards.map((vehicle) => (
                          <article
                            key={vehicle.id}
                            className="flex flex-col overflow-hidden rounded-xl border border-white/15 bg-black/35 transition hover:border-amber-400/45"
                          >
                            <div className="relative h-32 w-full overflow-hidden bg-[#0e0b1a]">
                              {vehicle.coverUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={vehicle.coverUrl}
                                  alt={vehicle.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.22),transparent_60%)]">
                                  <Car className="size-7 text-amber-300/60" />
                                </div>
                              )}
                              <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                                <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase backdrop-blur-sm">
                                  {vehicle.vehicleClass}
                                </span>
                                {vehicle.isLiked && (
                                  <span className="inline-flex items-center gap-1 rounded bg-pink-500/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    <Heart className="size-2.5 fill-current" />
                                    Gostei
                                  </span>
                                )}
                                {vehicle.inGarage && (
                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/85 px-1.5 py-0.5 text-[10px] font-bold text-[#141026]">
                                    <Check className="size-2.5" />
                                    Garagem
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col gap-2 p-3">
                              <div className="flex items-start justify-between gap-2">
                                <span className="line-clamp-1 text-xs font-extrabold text-white uppercase">
                                  {vehicle.title}
                                </span>
                                {vehicle.priceUsd !== null && (
                                  <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-300">
                                    ${vehicle.priceUsd.toLocaleString("en-US")}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/veiculos?vehicle=${encodeURIComponent(vehicle.slug)}`}
                                  className="flex-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-center text-[11px] font-bold text-white/85 hover:bg-white/15"
                                >
                                  Ver Ficha
                                </Link>
                                {vehicle.primaryPinSlug && (
                                  <Link
                                    href={`/?pin=${encodeURIComponent(vehicle.primaryPinSlug)}`}
                                    className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
                                  >
                                    <MapPin className="size-3" />
                                    Mapa
                                  </Link>
                                )}
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Easter Eggs Section */}
                {showEasterEggs && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-gta flex items-center gap-1.5 text-sm font-extrabold tracking-wider text-purple-200 uppercase">
                        <Sparkles className="size-4 text-purple-400" />
                        Easter Eggs Curtidos ({likedGuides.length})
                      </h3>
                      <Link
                        href="/easter-eggs"
                        className="text-[11px] font-semibold text-purple-300 hover:underline"
                      >
                        Explorar Guias &rarr;
                      </Link>
                    </div>

                    {likedGuides.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-white/15 bg-black/25 p-5 text-center text-xs text-white/55">
                        Você ainda não marcou nenhum Easter Egg com Gostei ❤️.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {likedGuides.map((guide) => {
                          const cover =
                            guide.imageUrls?.[0] ?? guide.coverImageUrl ?? null;
                          return (
                            <article
                              key={guide.slug}
                              className="flex flex-col overflow-hidden rounded-xl border border-white/15 bg-black/35 transition hover:border-purple-400/45"
                            >
                              <div className="relative h-32 w-full overflow-hidden bg-[#0e0b1a]">
                                {cover ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={cover}
                                    alt={guide.titlePt}
                                    loading="lazy"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_top_right,rgba(168,85,247,0.25),transparent_60%)]">
                                    <Sparkles className="size-7 text-purple-300/60" />
                                  </div>
                                )}
                                <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                                  <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-purple-200 uppercase backdrop-blur-sm">
                                    {guide.categoryCode}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded bg-pink-500/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    <Heart className="size-2.5 fill-current" />
                                    Gostei
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-col gap-2 p-3">
                                <span className="line-clamp-1 text-xs font-extrabold text-white uppercase">
                                  {guide.titlePt}
                                </span>
                                {guide.rewardDescriptionPt && (
                                  <p className="line-clamp-2 text-[11px] text-white/60">
                                    {guide.rewardDescriptionPt}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Link
                                    href={`/easter-eggs?guia=${encodeURIComponent(guide.slug)}`}
                                    className="flex-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-center text-[11px] font-bold text-white/85 hover:bg-white/15"
                                  >
                                    Abrir Guia
                                  </Link>
                                  <Link
                                    href={`/?pin=${encodeURIComponent(guide.pinSlug)}`}
                                    className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
                                  >
                                    <MapPin className="size-3" />
                                    Mapa
                                  </Link>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
                );
              })()
            ) : activeTab === "notes" && isOwnProfile ? (
              <section className="flex flex-col gap-4 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/20 pb-3">
                  <div>
                    <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                      <NotebookPen className="size-4 text-amber-300" />
                      {isEn
                        ? "My Personal Notes"
                        : "Minhas Anotações Pessoais"}
                    </h2>
                    <p className="mt-1 text-xs text-white/65">
                      {isEn
                        ? "Private reminders visible only in your account for pins, outfits, vehicles, easter eggs, and cheats."
                        : "Lembretes privados visíveis apenas na sua conta sobre pinos, outfits, veículos, easter eggs e códigos."}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-white/60">
                    {personalNotes.length} {isEn ? "note(s)" : "anotação(ões)"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      "all",
                      "pin",
                      "outfit",
                      "vehicle",
                      "easter_egg",
                      "cheat",
                    ] as const
                  ).map((filterKey) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => setNoteFilter(filterKey)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                        noteFilter === filterKey
                          ? "bg-amber-400 text-[#141026]"
                          : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                      }`}
                    >
                      {filterKey === "all"
                        ? isEn
                          ? "All"
                          : "Todas"
                        : isEn
                          ? NOTE_TYPE_LABELS[filterKey].en
                          : NOTE_TYPE_LABELS[filterKey].pt}
                    </button>
                  ))}
                </div>

                {isHydratingNotes && personalNotes.length === 0 ? (
                  <div className="py-8 text-center text-xs text-white/60">
                    {isEn ? "Syncing notes..." : "Sincronizando suas anotações..."}
                  </div>
                ) : personalNotes.length === 0 ? (
                  <div className="rounded border border-dashed border-white/15 py-8 text-center text-xs text-white/55">
                    {isEn
                      ? "No personal notes found in this category."
                      : "Nenhuma anotação pessoal encontrada nesta categoria."}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {personalNotes.map((note) => (
                      <article
                        key={`${note.targetType}:${note.targetSlug}`}
                        className="rounded-lg border border-white/15 bg-black/30 p-3.5"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                              {isEn
                                ? NOTE_TYPE_LABELS[note.targetType].en
                                : NOTE_TYPE_LABELS[note.targetType].pt}
                            </span>
                            <span className="text-xs font-bold text-white">
                              {note.targetTitle || note.targetSlug}
                            </span>
                          </div>
                          <Link
                            href={getNoteHref(note.targetType, note.targetSlug)}
                            className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                          >
                            <MapPin className="size-3" />
                            Abrir item
                          </Link>
                        </div>

                        <PersonalNoteBox
                          targetType={note.targetType}
                          targetSlug={note.targetSlug}
                          targetTitle={note.targetTitle}
                          compact
                        />
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : activeTab === "submissions" && isOwnProfile ? (
              <section className="rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl">
                <div className="mb-4 flex items-center justify-between border-b border-white/20 pb-2.5">
                  <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                    <Send className="size-4 text-sky-300" />
                    {isEn
                      ? "My Community Submissions"
                      : "Meus Envios para a Comunidade"}
                  </h2>
                  <span className="font-mono text-xs text-white/60">
                    {mySubmissions.length}{" "}
                    {isEn ? "submission(s)" : "registro(s)"}
                  </span>
                </div>

                {loadingSubmissions ? (
                  <div className="py-8 text-center text-xs text-white/60">
                    {isEn ? "Loading submissions..." : "Carregando envios..."}
                  </div>
                ) : mySubmissions.length === 0 ? (
                  <div className="rounded border border-dashed border-white/15 py-8 text-center text-xs text-white/55">
                    {isEn
                      ? "You haven't submitted any photos, videos, or new map markers yet."
                      : "Você ainda não enviou fotos, vídeos ou novos locais no mapa."}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {mySubmissions.map((item) => {
                      const badge =
                        item.status === "approved"
                          ? {
                              cls: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
                              label: isEn ? "Approved" : "Aprovado",
                              icon: <Check className="size-3" />,
                            }
                          : item.status === "rejected"
                            ? {
                                cls: "border-red-400/40 bg-red-500/15 text-red-300",
                                label: isEn ? "Rejected" : "Rejeitado",
                                icon: <XCircle className="size-3" />,
                              }
                            : {
                                cls: "border-amber-400/40 bg-amber-500/15 text-amber-300",
                                label: isEn ? "Pending" : "Pendente",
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
                              {item.submissionType === "photo" ||
                              item.submissionType === "pin_photo"
                                ? isEn
                                  ? "Photo"
                                  : "Foto"
                                : item.submissionType === "new_pin"
                                  ? isEn
                                    ? "New Location"
                                    : "Novo Local"
                                  : isEn
                                    ? "Video Guide"
                                    : "Guia em Vídeo"}{" "}
                              •{" "}
                              {new Date(item.createdAt).toLocaleDateString(
                                isEn ? "en-US" : "pt-BR"
                              )}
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
              (() => {
                const displayCooldown = formatCooldownStatus(
                  authUser?.displayNameUpdatedAt,
                  SEVEN_DAYS_MS
                );
                const usernameCooldown = formatCooldownStatus(
                  authUser?.usernameUpdatedAt,
                  THIRTY_DAYS_MS
                );
                const emailCooldown = formatCooldownStatus(
                  authUser?.emailUpdatedAt,
                  THIRTY_DAYS_MS
                );
                const cleanDeleteHandle = deleteUsernameConfirm
                  .trim()
                  .replace(/^@/, "")
                  .toLowerCase();
                const cleanDeleteEmail = deleteEmailConfirm.trim().toLowerCase();
                const canConfirmDelete = Boolean(
                  authUser &&
                    cleanDeleteHandle === authUser.username.toLowerCase() &&
                    cleanDeleteEmail === authUser.email.toLowerCase() &&
                    deletePassword.length >= 1
                );

                return (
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                      <UserCog className="size-4 text-sky-300" />
                      Nome de Exibição
                    </h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        displayCooldown.allowed
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                          : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                      }`}
                    >
                      {displayCooldown.allowed
                        ? "Disponível (a cada 7d)"
                        : `Disponível em ${displayCooldown.remainingDays} dia(s)`}
                    </span>
                  </div>
                  <label className="text-xs text-white/70">
                    Como seu nome aparece no perfil e nos créditos (1 alteração a cada 7 dias)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    disabled={!displayCooldown.allowed || savingProfile}
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    className="h-10 rounded border border-white/20 bg-black/40 px-3 text-sm text-white focus:border-sky-300 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile || !displayCooldown.allowed}
                    className="font-gta mt-1 h-10 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingProfile ? "Salvando..." : "Salvar Nome"}
                  </button>
                </form>

                <form
                  onSubmit={(e) => void handleSaveUsername(e)}
                  className="flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                      <UserCog className="size-4 text-fuchsia-300" />
                      Arroba (@username)
                    </h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        usernameCooldown.allowed
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                          : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                      }`}
                    >
                      {usernameCooldown.allowed
                        ? "Disponível (a cada 30d)"
                        : `Disponível em ${usernameCooldown.remainingDays} dia(s)`}
                    </span>
                  </div>
                  <label className="text-xs text-white/70">
                    Identificador único de perfil e login (1 alteração a cada 30 dias)
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-sm font-bold text-white/45">
                      @
                    </span>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={32}
                      pattern="^[a-zA-Z0-9_.-]+$"
                      disabled={!usernameCooldown.allowed || savingUsername}
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      className="h-10 w-full rounded border border-white/20 bg-black/40 pr-3 pl-7 text-sm text-white focus:border-fuchsia-300 focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingUsername || !usernameCooldown.allowed}
                    className="font-gta mt-1 h-10 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-fuchsia-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingUsername ? "Salvando..." : "Atualizar @username"}
                  </button>
                </form>

                <form
                  onSubmit={(e) => void handleSaveEmail(e)}
                  className="flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/70 p-6 backdrop-blur-xl"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider text-white uppercase">
                      <Mail className="size-4 text-sky-300" />
                      {isEn ? "Account Email" : "E-mail da Conta"}
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {authUser?.emailVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                          <Check className="size-3" />
                          {isEn ? "Email verified" : "E-mail verificado"}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof window !== "undefined") {
                              window.dispatchEvent(
                                new Event("vcguide:open-email-verify")
                              );
                            }
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200 transition hover:bg-amber-400/30"
                        >
                          <ShieldCheck className="size-3" />
                          {isEn
                            ? "Pending verification • Verify now"
                            : "Pendente • Verificar agora"}
                        </button>
                      )}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          emailCooldown.allowed
                            ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                            : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                        }`}
                      >
                        {emailCooldown.allowed
                          ? "Disponível (a cada 30d)"
                          : `Disponível em ${emailCooldown.remainingDays} dia(s)`}
                      </span>
                    </div>
                  </div>
                  <label className="text-xs text-white/70">
                    Usado para login e recuperação (1 alteração a cada 30 dias)
                  </label>
                  <input
                    type="email"
                    required
                    disabled={!emailCooldown.allowed || savingEmail}
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="h-10 rounded border border-white/20 bg-black/40 px-3 text-sm text-white focus:border-sky-300 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={savingEmail || !emailCooldown.allowed}
                    className="font-gta mt-1 h-10 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingEmail ? "Salvando..." : "Atualizar E-mail"}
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
                        preferências, anotações pessoais, histórico recente de
                        sessões e checklist salvo em formato JSON estruturado.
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
                      Para confirmar a exclusão definitiva (e revogar todas as
                      sessões), informe exatamente seu <strong>@{authUser?.username}</strong>,{" "}
                      <strong>{authUser?.email}</strong> e sua senha atual:
                    </p>
                    <input
                      type="text"
                      required
                      value={deleteUsernameConfirm}
                      onChange={(e) => setDeleteUsernameConfirm(e.target.value)}
                      placeholder={`Confirme seu @ (@${authUser?.username ?? "usuario"})`}
                      className="h-10 rounded border border-red-400/30 bg-black/40 px-3 text-sm text-white placeholder:text-white/40 focus:border-red-300 focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      value={deleteEmailConfirm}
                      onChange={(e) => setDeleteEmailConfirm(e.target.value)}
                      placeholder="Confirme o e-mail da conta"
                      className="h-10 rounded border border-red-400/30 bg-black/40 px-3 text-sm text-white placeholder:text-white/40 focus:border-red-300 focus:outline-none"
                    />
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Confirme sua senha atual"
                      className="h-10 rounded border border-red-400/30 bg-black/40 px-3 text-sm text-white placeholder:text-white/40 focus:border-red-300 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={deletingAccount || !canConfirmDelete}
                      className="font-gta inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded bg-red-600 px-4 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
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
                      {isEn
                        ? "Recent Sessions & Devices"
                        : "Sessões Recentes & Dispositivos"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleRevokeOtherSessions()}
                      className="cursor-pointer rounded border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500 hover:text-[#141026]"
                    >
                      {isEn
                        ? "Sign out other sessions"
                        : "Encerrar outras sessões"}
                    </button>
                  </div>

                  {loadingSessions ? (
                    <div className="py-4 text-xs text-white/60">
                      {isEn ? "Loading sessions..." : "Carregando sessões..."}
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
                              {new Date(sess.loginTime).toLocaleString(
                                isEn ? "en-US" : "pt-BR"
                              )}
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
                                {isEn ? "Revoke" : "Encerrar"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
                );
              })()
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
                      {isEn ? "Role" : "Cargo"}
                    </dt>
                    <dd className="font-gta font-bold tracking-wider text-white uppercase">
                      {profile.role?.namePt ?? (isEn ? "Member" : "Membro")}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      {isEn ? "Leonida Progress" : "Progresso em Leonida"}
                    </dt>
                    <dd className="font-mono font-bold text-sky-300">
                      {profile.stats.completionPercent}%
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      {isEn ? "Locations Found" : "Locais encontrados"}
                    </dt>
                    <dd className="font-mono font-bold text-emerald-300">
                      {profile.stats.foundPinsCount} / {profile.stats.totalPinsCount}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      {isEn ? "Approved Photos" : "Fotos aprovadas"}
                    </dt>
                    <dd className="font-mono font-bold text-white">
                      {profile.stats.approvedPhotosCount}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      {isEn ? "Approved Videos" : "Vídeos aprovados"}
                    </dt>
                    <dd className="font-mono font-bold text-white">
                      {profile.stats.approvedVideosCount}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between py-3">
                    <dt className="font-gta font-bold tracking-wider text-white/75 uppercase">
                      {isEn ? "Member Since" : "Membro desde"}
                    </dt>
                    <dd className="font-mono text-white/90">
                      {new Date(profile.createdAt).toLocaleDateString(
                        isEn ? "en-US" : "pt-BR"
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Recent Approved Contributions (GTA 6 Registro Style) */}
            <section className="rounded-lg border border-white/15 bg-[#141026]/65 p-6 backdrop-blur-xl">
              <div className="mb-4 border-b border-white/20 pb-2">
                <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
                  {isEn ? "Contributions Log" : "Registro de Contribuições"}
                </h2>
              </div>

              {profile.recentContributions.length === 0 ? (
                <div className="rounded border border-dashed border-white/15 py-8 text-center text-xs text-white/55">
                  {isEn
                    ? `No photos or videos published yet by @${profile.username}.`
                    : `Nenhuma foto ou vídeo publicado ainda por @${profile.username}.`}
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
