"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Camera, MapPin, Video } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { MapApiService } from "@/services/api/MapApiService";
import type { PublicUserProfileDto } from "@/types/config";

interface UserProfileClientProps {
  username: string;
}

export function UserProfileClient({ username }: UserProfileClientProps) {
  const mapApi = useMemo(() => new MapApiService(), []);

  const { data: profile, isLoading, isError } = useQuery<PublicUserProfileDto>({
    queryKey: ["public-profile", username],
    queryFn: () => mapApi.getPublicUserProfile(username),
    retry: 1,
  });

  return (
    <div
      className="h-[100dvh] overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      {/* GTA 6 PS5-Style Top Pause Bar */}
      <header className="sticky top-0 z-20 border-b border-white/15 bg-[#141026]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="font-gta inline-flex items-center gap-1.5 text-sm font-bold tracking-wider text-white/80 uppercase transition hover:text-white"
          >
            <ArrowLeft className="size-4" />
            Voltar ao Mapa
          </Link>

          <nav className="flex items-center gap-6">
            <Link
              href="/"
              className="font-gta text-sm font-bold tracking-wider text-white/60 uppercase transition hover:text-white"
            >
              Mapa
            </Link>
            <span className="font-gta border-b-2 border-white pb-0.5 text-sm font-extrabold tracking-wider text-white uppercase">
              Perfil
            </span>
            <Link
              href="/codigos"
              className="font-gta text-sm font-bold tracking-wider text-white/60 uppercase transition hover:text-white"
            >
              Códigos
            </Link>
          </nav>

          <div className="font-gta hidden text-xs font-bold tracking-wider text-sky-300 uppercase sm:block">
            GTA6 MAPS
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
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
      </main>
    </div>
  );
}
