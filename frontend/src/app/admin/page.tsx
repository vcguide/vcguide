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
    <div className="h-[100dvh] overflow-y-auto bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Link
          href="/"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400 hover:text-pink-300"
        >
          <ArrowLeft className="size-3.5" />
          Voltar para o Mapa
        </Link>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <ShieldCheck className="size-7 text-amber-400" />
              Painel de Moderação — GTA6Maps Brasil
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Aprove ou rejeite guias em vídeo e submissões enviadas pela
              comunidade brasileira.
            </p>
          </div>

          <div className="flex gap-1.5">
            {(["pending", "approved", "rejected"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                  statusFilter === st
                    ? "bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white"
                    : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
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
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
            <p className="text-sm font-semibold text-amber-200">
              Acesso restrito a Moderadores, Administradores e Fundadores.
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {user
                ? `Conta atual: @${user.username} (${role?.namePt ?? "Membro"}).`
                : "Faça login no mapa com uma conta autorizada para acessar a fila."}
            </p>
          </div>
        ) : isLoading ? (
          <div className="text-xs text-zinc-400">
            Carregando fila de moderação...
          </div>
        ) : submissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-zinc-400">
            Nenhuma submissão encontrada com status &ldquo;{statusFilter}&rdquo;.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {submissions.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-zinc-900/80 p-4 md:flex-row md:items-center"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-pink-400 uppercase">
                    #{item.id} •{" "}
                    {item.submissionType === "pin_photo"
                      ? `Nova Foto (${item.payload.kind === "real" ? "Flórida Real" : "GTA VI"})`
                      : "Guia em Vídeo"}{" "}
                    • {item.targetPinTitlePt ?? item.targetPinSlug ?? "Pino"}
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
                          className="h-16 w-28 rounded-lg border border-white/15 object-cover"
                        />
                      )}
                      <span className="truncate text-xs text-zinc-400">
                        {String(item.payload.photoUrl ?? "").slice(0, 70)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="mt-1 text-sm font-bold text-white">
                        {String(item.payload.titlePt ?? "Sem título")}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-400">
                        Criador: {String(item.payload.creatorName ?? "—")} • URL:{" "}
                        <a
                          href={String(item.payload.originalUrl ?? "#")}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-400 underline"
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <Check className="size-3.5" />
                      Aprovar
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleReview(item.id, "rejected")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-red-600/80 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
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
