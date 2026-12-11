"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Code2,
  ExternalLink,
  Eye,
  FlaskConical,
  Mail,
  Monitor,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { AdminAutomatedEmailTemplateDto } from "@/services/api/AdminApiService";
import { adminApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";
import { useAuthStore } from "@/store/useAuthStore";

type EditorViewMode = "split" | "code" | "preview";
type PreviewViewport = "desktop" | "mobile";

interface AdminEmailsTabProps {
  showDedicatedPageLink?: boolean;
  onNotify?: (kind: "ok" | "err", text: string) => void;
}

function formatEpochPtBr(epochMs: number | null): string {
  if (!epochMs) return "Nunca";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(epochMs));
  } catch {
    return "—";
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function interpolatePreviewHtml(
  rawHtml: string,
  sample: {
    user: string;
    username: string;
    pinsFound: number;
    pinsTotal: number;
  }
): string {
  const safeTotal = Math.max(1, sample.pinsTotal);
  const safeFound = Math.min(Math.max(0, sample.pinsFound), safeTotal);
  const remaining = Math.max(0, safeTotal - safeFound);
  const pct = Math.round((safeFound / safeTotal) * 1000) / 10;
  const progressFormatted = `${pct.toFixed(1).replace(/\.0$/, "")}%`;

  return rawHtml
    .replaceAll("{user}", escapeHtml(sample.user))
    .replaceAll("{username}", escapeHtml(sample.username))
    .replaceAll("{progress}", progressFormatted)
    .replaceAll("{progress_percent}", String(pct))
    .replaceAll("{pins_found}", String(safeFound))
    .replaceAll("{pins_total}", String(safeTotal))
    .replaceAll("{pins_remaining}", String(remaining))
    .replaceAll("{site_url}", "https://vcguide.com.br");
}

export function AdminEmailsTab({
  showDedicatedPageLink = false,
  onNotify,
}: AdminEmailsTabProps) {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [selectedSlug, setSelectedSlug] = useState<string>("weekend_call");
  const [draftOverrides, setDraftOverrides] = useState<{
    name?: string;
    description?: string;
    subject?: string;
    htmlBody?: string;
    enabled?: boolean;
  }>({});
  const [viewMode, setViewMode] = useState<EditorViewMode>("split");
  const [previewViewport, setPreviewViewport] =
    useState<PreviewViewport>("desktop");
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [localBanner, setLocalBanner] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const notify = (kind: "ok" | "err", text: string) => {
    setLocalBanner({ kind, text });
    onNotify?.(kind, text);
  };

  const { data: bundle, isLoading, error } = useQuery({
    queryKey: ["admin-automated-emails"],
    queryFn: () => adminApi.listAutomatedEmails(),
  });

  const activeTemplate: AdminAutomatedEmailTemplateDto | null = useMemo(() => {
    const list = bundle?.templates ?? [];
    if (list.length === 0) return null;
    return list.find((t) => t.slug === selectedSlug) ?? list[0] ?? null;
  }, [bundle?.templates, selectedSlug]);

  const draftName = draftOverrides.name ?? activeTemplate?.name ?? "";
  const draftDescription =
    draftOverrides.description ?? activeTemplate?.description ?? "";
  const draftSubject = draftOverrides.subject ?? activeTemplate?.subject ?? "";
  const draftHtml = draftOverrides.htmlBody ?? activeTemplate?.htmlBody ?? "";
  const draftEnabled =
    draftOverrides.enabled ?? activeTemplate?.enabled ?? true;

  const hasUnsavedChanges = useMemo(() => {
    if (!activeTemplate) return false;
    return (
      draftName !== activeTemplate.name ||
      draftDescription !== activeTemplate.description ||
      draftSubject !== activeTemplate.subject ||
      draftHtml !== activeTemplate.htmlBody ||
      draftEnabled !== activeTemplate.enabled
    );
  }, [
    activeTemplate,
    draftDescription,
    draftEnabled,
    draftHtml,
    draftName,
    draftSubject,
  ]);

  const previewHtml = useMemo(() => {
    const totalPins = bundle?.totalPublishedPins ?? 336;
    const sampleFound = Math.max(12, Math.round(totalPins * 0.14));
    return interpolatePreviewHtml(draftHtml, {
      user: currentUser?.displayName?.trim() || `@${currentUser?.username ?? "jogador"}`,
      username: currentUser?.username ?? "jogador",
      pinsFound: sampleFound,
      pinsTotal: totalPins,
    });
  }, [
    bundle?.totalPublishedPins,
    currentUser?.displayName,
    currentUser?.username,
    draftHtml,
  ]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeTemplate) throw new Error("Nenhum template selecionado.");
      return adminApi.updateAutomatedEmail(undefined, activeTemplate.slug, {
        name: draftName.trim(),
        description: draftDescription.trim(),
        subject: draftSubject.trim(),
        htmlBody: draftHtml,
        enabled: draftEnabled,
      });
    },
    onSuccess: (updated) => {
      setDraftOverrides({});
      void queryClient.invalidateQueries({
        queryKey: ["admin-automated-emails"],
      });
      notify(
        "ok",
        `Template "${updated.name}" salvo com sucesso no PostgreSQL.`
      );
    },
    onError: (err) => {
      notify(
        "err",
        err instanceof ApiProblemError ? err.message : "Erro ao salvar template."
      );
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!activeTemplate) throw new Error("Nenhum template selecionado.");
      return adminApi.resetAutomatedEmail(undefined, activeTemplate.slug);
    },
    onSuccess: (restored) => {
      setDraftOverrides({});
      setConfirmResetOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["admin-automated-emails"],
      });
      notify(
        "ok",
        `Template "${restored.name}" restaurado para o HTML/CSS padrão.`
      );
    },
    onError: (err) => {
      setConfirmResetOpen(false);
      notify(
        "err",
        err instanceof ApiProblemError
          ? err.message
          : "Erro ao restaurar template."
      );
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      if (!activeTemplate) throw new Error("Nenhum template selecionado.");
      return adminApi.sendTestAutomatedEmail(undefined, activeTemplate.slug, {
        subject: draftSubject.trim(),
        htmlBody: draftHtml,
      });
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: ["admin-automated-emails"],
      });
      notify(
        "ok",
        `E-mail de teste enviado para ${result.to} (${result.subject}).`
      );
    },
    onError: (err) => {
      notify(
        "err",
        err instanceof ApiProblemError
          ? err.message
          : "Falha ao enviar e-mail de teste."
      );
    },
  });

  const broadcastMutation = useMutation({
    mutationFn: async () => {
      if (!activeTemplate) throw new Error("Nenhum template selecionado.");
      if (hasUnsavedChanges) {
        await adminApi.updateAutomatedEmail(undefined, activeTemplate.slug, {
          name: draftName.trim(),
          description: draftDescription.trim(),
          subject: draftSubject.trim(),
          htmlBody: draftHtml,
          enabled: draftEnabled,
        });
      }
      return adminApi.sendBroadcastAutomatedEmail(
        undefined,
        activeTemplate.slug
      );
    },
    onSuccess: (result) => {
      setDraftOverrides({});
      setConfirmBroadcastOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["admin-automated-emails"],
      });
      if (result.failedCount > 0) {
        notify(
          "err",
          `Disparo concluído com avisos: ${result.sentCount}/${result.totalRecipients} enviados, ${result.failedCount} falha(s).`
        );
      } else {
        notify(
          "ok",
          `Disparo em massa concluído! ${result.sentCount} de ${result.totalRecipients} usuários receberam o e-mail personalizado.`
        );
      }
    },
    onError: (err) => {
      setConfirmBroadcastOpen(false);
      notify(
        "err",
        err instanceof ApiProblemError
          ? err.message
          : "Falha ao executar disparo em massa."
      );
    },
  });

  const insertToken = (token: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraftOverrides((prev) => ({
        ...prev,
        htmlBody: `${draftHtml}${token}`,
      }));
      return;
    }
    const start = el.selectionStart ?? draftHtml.length;
    const end = el.selectionEnd ?? draftHtml.length;
    const next = `${draftHtml.slice(0, start)}${token}${draftHtml.slice(end)}`;
    setDraftOverrides((prev) => ({ ...prev, htmlBody: next }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-6 text-xs text-white/70">
        Carregando templates de e-mails automáticos...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-400/40 bg-red-500/15 p-4 text-xs text-red-200">
        Não foi possível carregar os e-mails automáticos:{" "}
        {error instanceof Error ? error.message : "Erro desconhecido"}
      </div>
    );
  }

  const anyBusy =
    saveMutation.isPending ||
    resetMutation.isPending ||
    testMutation.isPending ||
    broadcastMutation.isPending;

  return (
    <section className="flex flex-col gap-5">
      {/* KPI Header Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4">
          <div className="text-[11px] font-bold tracking-wider text-white/55 uppercase">
            Base de Usuários Alcançada
          </div>
          <div className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-white">
            <Users className="size-5 text-violet-300" />
            {bundle?.totalRecipients ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-white/60">
            Contas ativas e pendentes de verificação
          </div>
        </div>

        <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4">
          <div className="text-[11px] font-bold tracking-wider text-white/55 uppercase">
            Destino Fixo de Teste
          </div>
          <div className="mt-1 truncate font-mono text-sm font-bold text-sky-300">
            {bundle?.testRecipient ?? "contato@vcguide.com.br"}
          </div>
          <div className="mt-2 text-[11px] text-white/60">
            Todo envio de teste vai apenas para esta caixa
          </div>
        </div>

        <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4">
          <div className="text-[11px] font-bold tracking-wider text-white/55 uppercase">
            Pinos no Mapa (Base 100%)
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-300">
            {bundle?.totalPublishedPins ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-white/60">
            Calculado ao vivo no envio para cada jogador
          </div>
        </div>

        <div className="rounded-lg border border-white/15 bg-[#141026]/75 p-4">
          <div className="text-[11px] font-bold tracking-wider text-white/55 uppercase">
            Provedor SMTP
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold uppercase ${
                bundle?.mailConfigured
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-amber-500/20 text-amber-200"
              }`}
            >
              {bundle?.mailConfigured ? "Stalwart Ativo" : "Não Configurado"}
            </span>
          </div>
          {showDedicatedPageLink && (
            <Link
              href="/admin/emails"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:underline"
            >
              Abrir tela dedicada
              <ExternalLink className="size-3" />
            </Link>
          )}
        </div>
      </div>

      {localBanner && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            localBanner.kind === "ok"
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
              : "border-red-400/40 bg-red-500/15 text-red-200"
          }`}
        >
          {localBanner.text}
        </div>
      )}

      {/* Template Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/15 bg-[#141026]/75 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(bundle?.templates ?? []).map((tpl) => (
            <button
              key={tpl.slug}
              type="button"
              onClick={() => {
                setSelectedSlug(tpl.slug);
                setDraftOverrides({});
              }}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-left transition ${
                activeTemplate?.slug === tpl.slug
                  ? "border-violet-400 bg-violet-500/25 text-white shadow"
                  : "border-white/15 bg-black/30 text-white/75 hover:bg-white/10"
              }`}
            >
              <Sparkles className="size-4 text-violet-300" />
              <div>
                <div className="font-gta text-xs font-extrabold tracking-wider uppercase">
                  {tpl.name}
                </div>
                <div className="text-[11px] text-white/60">
                  Último envio geral:{" "}
                  {tpl.lastBroadcastAt
                    ? `${formatEpochPtBr(tpl.lastBroadcastAt)} (${tpl.lastBroadcastCount} env.)`
                    : "Nunca"}
                </div>
              </div>
            </button>
          ))}
        </div>

        {activeTemplate && (
          <div className="text-right text-[11px] text-white/60">
            <div>
              Último teste:{" "}
              <span className="text-white/85">
                {formatEpochPtBr(activeTemplate.lastTestSentAt)}
              </span>
            </div>
            <div>
              Atualizado em:{" "}
              <span className="text-white/85">
                {formatEpochPtBr(activeTemplate.updatedAt)}
              </span>
            </div>
          </div>
        )}
      </div>

      {activeTemplate && (
        <div className="flex flex-col gap-4 rounded-lg border border-white/15 bg-[#141026]/80 p-4 md:p-5">
          {/* Subject + Metadata Row */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/65 uppercase">
                Título do E-mail (Assunto)
              </label>
              <input
                type="text"
                value={draftSubject}
                onChange={(e) =>
                  setDraftOverrides((prev) => ({
                    ...prev,
                    subject: e.target.value,
                  }))
                }
                maxLength={200}
                placeholder="Ex.: O final de semana pede GTA 6!"
                className="h-10 w-full rounded border border-white/20 bg-black/45 px-3 text-sm font-semibold text-white outline-none focus:border-violet-400"
              />
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/65 uppercase">
                Nome da Campanha
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) =>
                  setDraftOverrides((prev) => ({
                    ...prev,
                    name: e.target.value,
                  }))
                }
                maxLength={140}
                className="h-10 w-full rounded border border-white/20 bg-black/45 px-3 text-sm text-white outline-none focus:border-violet-400"
              />
            </div>

            <div className="flex items-end md:col-span-3">
              <label className="flex h-10 w-full cursor-pointer items-center justify-between rounded border border-white/20 bg-black/35 px-3 text-xs font-semibold text-white/85">
                <span>Campanha Ativa</span>
                <input
                  type="checkbox"
                  checked={draftEnabled}
                  onChange={(e) =>
                    setDraftOverrides((prev) => ({
                      ...prev,
                      enabled: e.target.checked,
                    }))
                  }
                  className="size-4 accent-violet-500"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/65 uppercase">
              Descrição Interna
            </label>
            <input
              type="text"
              value={draftDescription}
              onChange={(e) =>
                setDraftOverrides((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              maxLength={400}
              className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white/85 outline-none focus:border-violet-400"
            />
          </div>

          {/* Clickable Dynamic Variables */}
          <div className="rounded-lg border border-white/10 bg-black/30 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-wider text-violet-300 uppercase">
                Variáveis Dinâmicas (clique para inserir no HTML)
              </span>
              <span className="text-[11px] text-white/55">
                Substituídas automaticamente pelos dados reais de cada usuário
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(bundle?.variables ?? []).map((v) => (
                <button
                  key={v.token}
                  type="button"
                  title={`${v.label} — ex.: ${v.example}`}
                  onClick={() => insertToken(v.token)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-violet-400/30 bg-violet-500/15 px-2.5 py-1 font-mono text-[11px] text-violet-200 transition hover:bg-violet-500/30"
                >
                  <span className="font-bold">{v.token}</span>
                  <span className="font-sans text-[10px] text-white/60">
                    ({v.label})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Editor Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/10 py-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode("split")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-bold transition ${
                  viewMode === "split"
                    ? "bg-white text-[#141026]"
                    : "bg-white/10 text-white/75 hover:bg-white/20"
                }`}
              >
                <Code2 className="size-3.5" />
                Dividido
              </button>
              <button
                type="button"
                onClick={() => setViewMode("code")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-bold transition ${
                  viewMode === "code"
                    ? "bg-white text-[#141026]"
                    : "bg-white/10 text-white/75 hover:bg-white/20"
                }`}
              >
                <Code2 className="size-3.5" />
                HTML / CSS
              </button>
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-bold transition ${
                  viewMode === "preview"
                    ? "bg-white text-[#141026]"
                    : "bg-white/10 text-white/75 hover:bg-white/20"
                }`}
              >
                <Eye className="size-3.5" />
                Preview
              </button>

              {hasUnsavedChanges && (
                <span className="ml-2 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  Alterações não salvas
                </span>
              )}
            </div>

            {viewMode !== "code" && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewViewport("desktop")}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                    previewViewport === "desktop"
                      ? "bg-sky-400/25 text-sky-200"
                      : "bg-white/10 text-white/65 hover:bg-white/15"
                  }`}
                >
                  <Monitor className="size-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport("mobile")}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                    previewViewport === "mobile"
                      ? "bg-sky-400/25 text-sky-200"
                      : "bg-white/10 text-white/65 hover:bg-white/15"
                  }`}
                >
                  <Smartphone className="size-3.5" />
                  Celular
                </button>
              </div>
            )}
          </div>

          {/* Code + Preview Grid */}
          <div
            className={`grid gap-4 ${
              viewMode === "split" ? "lg:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {viewMode !== "preview" && (
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-bold tracking-wider text-white/60 uppercase">
                  Editor HTML + CSS Inline
                </div>
                <textarea
                  ref={textareaRef}
                  value={draftHtml}
                  onChange={(e) =>
                    setDraftOverrides((prev) => ({
                      ...prev,
                      htmlBody: e.target.value,
                    }))
                  }
                  spellCheck={false}
                  rows={24}
                  className="min-h-[520px] w-full rounded-lg border border-white/20 bg-[#0b0816] p-3 font-mono text-xs leading-relaxed text-violet-100 outline-none focus:border-violet-400"
                />
              </div>
            )}

            {viewMode !== "code" && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-white/60 uppercase">
                  <span>Pré-visualização em Tempo Real</span>
                  <span className="font-mono text-[10px] text-white/45">
                    Assunto: {draftSubject || "(vazio)"}
                  </span>
                </div>
                <div className="flex min-h-[520px] justify-center overflow-auto rounded-lg border border-white/20 bg-[#090712] p-3">
                  <iframe
                    title="Preview do e-mail automático"
                    sandbox=""
                    srcDoc={previewHtml}
                    className={`min-h-[500px] rounded border border-white/10 bg-[#0d0a1a] transition-all ${
                      previewViewport === "mobile"
                        ? "w-[375px] max-w-full"
                        : "w-full max-w-[640px]"
                    }`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => saveMutation.mutate()}
                className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-violet-200 disabled:opacity-50"
              >
                <Save className="size-3.5" />
                {saveMutation.isPending ? "Salvando..." : "Salvar HTML & Título"}
              </button>

              <button
                type="button"
                disabled={anyBusy}
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-white/80 transition hover:bg-white/15 disabled:opacity-50"
              >
                <RotateCcw className="size-3.5" />
                Restaurar Padrão
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={anyBusy || !bundle?.mailConfigured}
                onClick={() => testMutation.mutate()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-sky-400/45 bg-sky-500/20 px-4 py-2 text-xs font-extrabold tracking-wider text-sky-200 uppercase transition hover:bg-sky-500/35 disabled:opacity-50"
              >
                <FlaskConical className="size-3.5" />
                {testMutation.isPending
                  ? "Enviando teste..."
                  : `Enviar Teste (${bundle?.testRecipient ?? "contato@vcguide.com.br"})`}
              </button>

              <button
                type="button"
                disabled={
                  anyBusy ||
                  !bundle?.mailConfigured ||
                  !draftEnabled ||
                  (bundle?.totalRecipients ?? 0) === 0
                }
                onClick={() => setConfirmBroadcastOpen(true)}
                className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-400/50 bg-emerald-500/25 px-4 py-2 text-xs font-extrabold tracking-wider text-emerald-100 uppercase transition hover:bg-emerald-500/40 disabled:opacity-50"
              >
                <Send className="size-3.5" />
                {broadcastMutation.isPending
                  ? "Disparando..."
                  : `Enviar para Todos (${bundle?.totalRecipients ?? 0})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Envio em Massa */}
      {confirmBroadcastOpen && activeTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-amber-400/40 bg-[#17122b] p-5 text-white shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-amber-500/20 p-2 text-amber-300">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <h3 className="font-gta text-base font-extrabold tracking-wider uppercase">
                  Confirmar Disparo para Todos
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-white/75">
                  Você está prestes a enviar{" "}
                  <strong className="text-white">{activeTemplate.name}</strong>{" "}
                  (assunto:{" "}
                  <span className="text-violet-200">{draftSubject}</span>) para{" "}
                  <strong className="text-emerald-300">
                    {bundle?.totalRecipients ?? 0} usuários cadastrados
                  </strong>
                  , personalizado com o progresso e pinos de cada conta.
                </p>
                {hasUnsavedChanges && (
                  <p className="mt-2 rounded border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                    As alterações não salvas no editor serão salvas
                    automaticamente antes do envio.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={broadcastMutation.isPending}
                onClick={() => setConfirmBroadcastOpen(false)}
                className="cursor-pointer rounded border border-white/20 px-3.5 py-2 text-xs font-semibold text-white/80 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={broadcastMutation.isPending}
                onClick={() => broadcastMutation.mutate()}
                className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-500 px-4 py-2 text-xs font-extrabold tracking-wider text-[#081711] uppercase hover:bg-emerald-400 disabled:opacity-50"
              >
                <Mail className="size-3.5" />
                {broadcastMutation.isPending
                  ? "Enviando..."
                  : "Confirmar e Enviar Agora"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação para Restaurar Padrão */}
      {confirmResetOpen && activeTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-white/20 bg-[#17122b] p-5 text-white shadow-2xl">
            <h3 className="font-gta text-base font-extrabold tracking-wider uppercase">
              Restaurar HTML/CSS Padrão?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-white/75">
              O título e o código HTML/CSS de{" "}
              <strong className="text-white">{activeTemplate.name}</strong>{" "}
              voltarão ao modelo visual padrão do VC Guide.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={resetMutation.isPending}
                onClick={() => setConfirmResetOpen(false)}
                className="cursor-pointer rounded border border-white/20 px-3.5 py-2 text-xs font-semibold text-white/80 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={resetMutation.isPending}
                onClick={() => resetMutation.mutate()}
                className="font-gta cursor-pointer rounded bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-violet-200 disabled:opacity-50"
              >
                {resetMutation.isPending
                  ? "Restaurando..."
                  : "Sim, Restaurar Padrão"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
