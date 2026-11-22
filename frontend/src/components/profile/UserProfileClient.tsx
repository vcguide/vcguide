"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  MapPin,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { MapApiService } from "@/services/api/MapApiService";
import type { PublicUserProfileDto } from "@/types/config";

interface UserProfileClientProps {
  username: string;
}

export function UserProfileClient({ username }: UserProfileClientProps) {
  const { t } = useTranslation();
  const mapApi = useMemo(() => new MapApiService(), []);

  const { data: profile, isLoading, isError } = useQuery<PublicUserProfileDto>({
    queryKey: ["public-profile", username],
    queryFn: () => mapApi.getPublicUserProfile(username),
    retry: 1,
  });

  return (
    <div className="h-[100dvh] overflow-y-auto bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Link
          href="/"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400 hover:text-pink-300"
        >
          <ArrowLeft className="size-3.5" />
          {t("ui.profile.back_to_map", "Voltar para o Mapa")}
        </Link>

        {isLoading ? (
          <div className="animate-pulse rounded-2xl border border-white/10 bg-zinc-900/70 p-8">
            <div className="h-16 w-16 rounded-2xl bg-white/10" />
            <div className="mt-4 h-6 w-48 rounded bg-white/10" />
          </div>
        ) : isError || !profile ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-8 text-center">
            <h1 className="text-lg font-bold text-white">
              Perfil @{username} não encontrado
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Verifique o @usuário ou volte para explorar Leonida.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Profile Hero Card */}
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/80 shadow-2xl">
              <div className="h-24 bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500" />
              <div className="px-6 pb-6">
                <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <div className="flex size-20 items-center justify-center rounded-2xl border-4 border-zinc-900 bg-gradient-to-br from-fuchsia-600 to-orange-500 text-2xl font-black text-white shadow-xl">
                      {profile.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-xl font-extrabold text-white md:text-2xl">
                          {profile.displayName || `@${profile.username}`}
                        </h1>
                        {profile.role && (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                            style={{
                              backgroundColor: profile.role.colorHex,
                            }}
                          >
                            {profile.role.namePt}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                        <span className="font-mono text-pink-400">
                          @{profile.username}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3" />
                          {t("ui.profile.member_since", "Membro desde")}{" "}
                          {new Date(profile.createdAt).toLocaleDateString(
                            "pt-BR"
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-6">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-300">
                      Progresso em Leonida
                    </span>
                    <span className="font-mono font-bold text-pink-400">
                      {profile.stats.completionPercent}% (
                      {profile.stats.foundPinsCount}/
                      {profile.stats.totalPinsCount})
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-rose-500 to-orange-500 transition-all"
                      style={{ width: `${profile.stats.completionPercent}%` }}
                    />
                  </div>
                </div>

                {/* Stat Cards */}
                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <CheckCircle2 className="size-3.5 text-emerald-400" />
                      {t("ui.profile.found_pins", "Locais encontrados")}
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-white">
                      {profile.stats.foundPinsCount}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <Camera className="size-3.5 text-pink-400" />
                      {t("ui.profile.approved_photos", "Fotos aprovadas")}
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-white">
                      {profile.stats.approvedPhotosCount}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <Video className="size-3.5 text-amber-400" />
                      {t("ui.profile.approved_videos", "Guias em vídeo")}
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-white">
                      {profile.stats.approvedVideosCount}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Recent Approved Contributions */}
            <section className="rounded-2xl border border-white/10 bg-zinc-900/80 p-6">
              <h2 className="mb-4 text-sm font-bold tracking-wide text-zinc-200 uppercase">
                Contribuições Recentes na Comunidade
              </h2>

              {profile.recentContributions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-zinc-500">
                  Nenhuma foto ou vídeo publicado ainda por @{profile.username}.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {profile.recentContributions.map((item, idx) => (
                    <Link
                      key={`${item.type}-${item.pinSlug}-${idx}`}
                      href={`/mapa/${encodeURIComponent(item.regionSlug || "leonida")}/${encodeURIComponent(item.categorySlug)}/${encodeURIComponent(item.pinSlug)}`}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-zinc-950/70 p-3.5 transition hover:border-pink-500/45"
                    >
                      <div className="mt-0.5 rounded-lg bg-white/5 p-2">
                        {item.type === "photo" ? (
                          <Camera className="size-4 text-pink-400" />
                        ) : (
                          <Video className="size-4 text-amber-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {item.pinTitlePt}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                          {item.label}
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-pink-400">
                          <MapPin className="size-3" />
                          Ver no mapa
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
