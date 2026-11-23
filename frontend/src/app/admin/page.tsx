"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MapApiService } from "@/services/api/MapApiService";
import { useAuthStore } from "@/store/useAuthStore";
import type { PinSubmissionDto } from "@/types/config";

export default function AdminModerationPage() {
  const mapApi = useMemo(() => new MapApiService(), []);
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [busyId, setBusyId] = useState<number | null>(null);

  const isAuthorized = Boolean(
    token && role && ["moderator", "admin", "owner"].includes(role.code)
  );

  const { data: submissions = [], isLoading } = useQuery<PinSubmissionDto[]>({
    queryKey: ["admin-submissions", statusFilter],
    queryFn: () => mapApi.listSubmissions(token!, statusFilter),
    enabled: isAuthorized,
  });

  const handleReview = async (
    id: number,
    decision: "approved" | "rejected"
  ) => {
    if (!token) return;
    setBusyId(id);
    try {
      await mapApi.reviewSubmission(id, { decision }, token);
      await queryClient.invalidateQueries({ queryKey: ["admin-submissions"] });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-[100dvh] overflow-y-auto bg-gradient-to-br from-[#141026] via-[#1c163a] to-[#120e21] text-white">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Link
          href="/"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-white"
        >
          <ArrowLeft className="size-3.5" />
          Voltar para o Mapa
        </Link>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <ShieldCheck className="size-7 text-sky-300" />
              Moderação — GTA6 Maps
            </h1>
            <p className="mt-1 text-xs text-white/65">
              Aprove ou rejeite fotos, guias em vídeo e novos locais enviados pela comunidade.
            </p>
          </div>

          <div className="flex gap-1.5">
            {(["pending", "approved", "rejected"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`font-gta cursor-pointer rounded px-3.5 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                  statusFilter === st
                    ? "bg-white text-[#141026] shadow"
                    : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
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

        {!isAuthorized ? (
          <div className="rounded border border-amber-400/35 bg-amber-500/10 p-6 text-center">
            <p className="text-sm font-semibold text-amber-200">
              Acesso restrito a Moderadores, Administradores e Fundadores.
            </p>
            <p className="mt-1 text-xs text-white/65">
              {user
                ? `Conta atual: @${user.username} (${role?.namePt ?? "Membro"}).`
                : "Faça login no mapa com uma conta autorizada para acessar a fila."}
            </p>
          </div>
        ) : isLoading ? (
          <div className="text-xs text-white/65">
            Carregando fila de moderação...
          </div>
        ) : submissions.length === 0 ? (
          <div className="rounded border border-dashed border-white/15 p-8 text-center text-sm text-white/60">
            Nenhuma submissão encontrada com status &ldquo;{statusFilter}&rdquo;.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {submissions.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded border border-white/15 bg-[#141026]/85 p-4 backdrop-blur-md md:flex-row md:items-center"
              >
                <div className="min-w-0">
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
                          alt="Prévia da foto enviada"
                          className="h-16 w-28 rounded border border-white/15 object-cover"
                        />
                      )}
                      <span className="truncate text-xs text-white/65">
                        {String(item.payload.photoUrl ?? "").slice(0, 70)}
                      </span>
                    </div>
                  ) : item.submissionType === "new_pin" ? (
                    <div className="mt-1.5 space-y-1">
                      <div className="text-sm font-bold text-white">
                        {String(item.payload.titlePt ?? "Sem título")}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
                        <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                          {String(item.payload.categorySlug ?? "categoria")}
                        </span>
                        <span className="font-mono text-[11px] text-white/60">
                          X:{String(item.payload.x ?? 0)} Y:{String(item.payload.y ?? 0)}
                        </span>
                      </div>
                      {typeof item.payload.descriptionPt === "string" &&
                        item.payload.descriptionPt.trim() && (
                          <p className="text-xs text-white/65">
                            {item.payload.descriptionPt}
                          </p>
                        )}
                    </div>
                  ) : (
                    <>
                      <div className="mt-1 text-sm font-bold text-white">
                        {String(item.payload.titlePt ?? "Sem título")}
                      </div>
                      <div className="mt-0.5 text-xs text-white/65">
                        Criador: {String(item.payload.creatorName ?? "—")} • URL:{" "}
                        <a
                          href={String(item.payload.originalUrl ?? "#")}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-300 underline hover:text-white"
                        >
                          {String(item.payload.originalUrl ?? "—")}
                        </a>
                      </div>
                    </>
                  )}
                </div>

                {item.status === "pending" && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleReview(item.id, "approved")}
                      className="font-gta inline-flex cursor-pointer items-center gap-1 rounded bg-white px-3.5 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                    >
                      <Check className="size-3.5" />
                      Aprovar
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleReview(item.id, "rejected")}
                      className="font-gta inline-flex cursor-pointer items-center gap-1 rounded border border-red-400/40 bg-red-500/20 px-3.5 py-2 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
                    >
                      <X className="size-3.5" />
                      Rejeitar
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
