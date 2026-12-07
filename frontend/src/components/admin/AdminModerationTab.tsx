"use client";

import {
  Car,
  Check,
  ExternalLink,
  MapPin,
  Pencil,
  Shirt,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { AdminPaginationBar } from "@/components/admin/AdminPaginationBar";
import { useTranslation } from "@/context/TranslationContext";
import type {
  EasterEggGuideSummaryDto,
  OutfitSummaryDto,
  StoreItemDto,
  VehicleDto,
} from "@/types/catalog";
import type { PaginationMetaDto, PinSubmissionDto } from "@/types/config";

function isSafeExternalUrl(raw: unknown): raw is string {
  return typeof raw === "string" && /^https?:\/\//i.test(raw.trim());
}

function isSafeImageSrc(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith("/") ||
    /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)
  );
}

interface AdminModerationTabProps {
  statusFilter: string;
  submissions: PinSubmissionDto[];
  fashionItems?: StoreItemDto[];
  outfits?: OutfitSummaryDto[];
  vehicles?: VehicleDto[];
  easterEggGuides?: EasterEggGuideSummaryDto[];
  pagination?: PaginationMetaDto;
  isLoading: boolean;
  busyKey: string | null;
  modNotes: Record<number, string>;
  onChangeStatusFilter: (status: string) => void;
  onChangePage?: (page: number) => void;
  onChangeModNote: (id: number, note: string) => void;
  onReview: (id: number, decision: "approved" | "rejected") => void;
  onEditSubmission?: (submission: PinSubmissionDto) => void;
  onDeleteSubmission?: (id: number) => void;
  onReviewFashionItem?: (id: number, decision: "approved" | "rejected") => void;
  onEditFashionItem?: (item: StoreItemDto) => void;
  onDeleteFashionItem?: (id: number) => void;
  onReviewOutfit?: (id: number, decision: "approved" | "rejected") => void;
  onEditOutfit?: (outfit: OutfitSummaryDto) => void;
  onDeleteOutfit?: (id: number) => void;
  onReviewVehicle?: (id: number, decision: "approved" | "rejected") => void;
  onEditVehicle?: (vehicle: VehicleDto) => void;
  onDeleteVehicle?: (id: number) => void;
  onReviewEasterEgg?: (id: number, decision: "approved" | "rejected") => void;
  onEditEasterEgg?: (guide: EasterEggGuideSummaryDto) => void;
  onDeleteEasterEgg?: (id: number) => void;
}

const QUICK_MOD_NOTES = [
  "Duplicado",
  "Local incorreto",
  "Sem comprovação",
  "Fora das diretrizes",
] as const;

function buildSubmissionMapHref(item: PinSubmissionDto): string | null {
  if (item.targetPinSlug) {
    return `/?pin=${encodeURIComponent(item.targetPinSlug)}`;
  }
  if (
    item.submissionType === "new_pin" &&
    item.payload.x !== undefined &&
    item.payload.y !== undefined
  ) {
    const px = Number(item.payload.x);
    const py = Number(item.payload.y);
    if (Number.isFinite(px) && Number.isFinite(py)) {
      const title = encodeURIComponent(
        String(item.payload.titlePt ?? "Novo Local")
      );
      const cat = encodeURIComponent(String(item.payload.categorySlug ?? ""));
      return `/?at=${Math.round(px)}_${Math.round(py)}_5.5&previewTitle=${title}&previewCat=${cat}`;
    }
  }
  return null;
}

interface CatalogQueueItem {
  id: number;
  status: string;
  imageUrl?: string | null;
  metaLine: string;
  title: string;
  subtitle?: string | null;
  mapHref?: string | null;
}

function CatalogModerationQueue({
  title,
  emptyLabel,
  icon,
  accentClass,
  borderClass,
  busyPrefix,
  items,
  busyKey,
  onReview,
  onEdit,
  onDelete,
  approveLabel,
  rejectLabel,
}: {
  title: string;
  emptyLabel: string;
  icon: ReactNode;
  accentClass: string;
  borderClass: string;
  busyPrefix: string;
  items: CatalogQueueItem[];
  busyKey: string | null;
  onReview?: (id: number, decision: "approved" | "rejected") => void;
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
  approveLabel: string;
  rejectLabel: string;
}) {
  return (
    <div className="mt-4 border-t border-white/15 pt-5">
      <div className="mb-3 flex items-center justify-between">
        <h3
          className={`font-gta flex items-center gap-2 text-base font-extrabold tracking-wider uppercase ${accentClass}`}
        >
          {icon}
          {title}
        </h3>
        <span className="font-mono text-xs text-white/60">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/15 bg-[#141026]/55 p-6 text-center text-xs text-white/60">
          {emptyLabel}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((item) => (
            <article
              key={`${busyPrefix}-${item.id}`}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-[#141026]/80 px-4 py-3 ${borderClass}`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {isSafeImageSrc(item.imageUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-14 w-20 shrink-0 rounded border border-white/15 object-cover"
                  />
                )}
                <div className="min-w-0">
                  <div className={`text-xs font-bold ${accentClass}`}>
                    {item.metaLine}
                  </div>
                  <div className="truncate text-sm font-bold text-white">
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div className="truncate text-xs text-white/65">
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {item.mapHref && (
                  <a
                    href={item.mapHref}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir local no mapa"
                    className="font-gta inline-flex h-8 items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 text-xs font-extrabold tracking-wider text-emerald-200 uppercase hover:bg-emerald-500 hover:text-[#141026]"
                  >
                    <MapPin className="size-3.5" />
                    Mapa
                    <ExternalLink className="size-3 opacity-80" />
                  </a>
                )}
                {onEdit && (
                  <button
                    type="button"
                    disabled={busyKey === `${busyPrefix}-${item.id}`}
                    onClick={() => onEdit(item.id)}
                    title="Editar item"
                    className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 text-xs font-extrabold tracking-wider text-sky-200 uppercase hover:bg-sky-500 hover:text-[#141026] disabled:opacity-50"
                  >
                    <Pencil className="size-3.5" />
                    Editar
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    disabled={busyKey === `${busyPrefix}-${item.id}`}
                    onClick={() => onDelete(item.id)}
                    title="Excluir item permanentemente"
                    className="inline-flex h-8 cursor-pointer items-center rounded border border-red-400/35 bg-red-500/15 px-2.5 text-xs font-bold text-red-200 hover:bg-red-500 hover:text-white disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
                {item.status === "pending" && onReview && (
                  <>
                    <button
                      type="button"
                      disabled={busyKey === `${busyPrefix}-${item.id}`}
                      onClick={() => onReview(item.id, "approved")}
                      className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded bg-white px-3 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                    >
                      <Check className="size-3.5" />
                      {approveLabel}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `${busyPrefix}-${item.id}`}
                      onClick={() => onReview(item.id, "rejected")}
                      className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-red-400/40 bg-red-500/20 px-3 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
                    >
                      <X className="size-3.5" />
                      {rejectLabel}
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminModerationTab({
  statusFilter,
  submissions,
  fashionItems = [],
  outfits = [],
  vehicles = [],
  easterEggGuides = [],
  pagination,
  isLoading,
  busyKey,
  modNotes,
  onChangeStatusFilter,
  onChangePage,
  onChangeModNote,
  onReview,
  onEditSubmission,
  onDeleteSubmission,
  onReviewFashionItem,
  onEditFashionItem,
  onDeleteFashionItem,
  onReviewOutfit,
  onEditOutfit,
  onDeleteOutfit,
  onReviewVehicle,
  onEditVehicle,
  onDeleteVehicle,
  onReviewEasterEgg,
  onEditEasterEgg,
  onDeleteEasterEgg,
}: AdminModerationTabProps) {
  const { t } = useTranslation();
  return (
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
              onClick={() => onChangeStatusFilter(st)}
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

      {isLoading ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Carregando envios...
        </div>
      ) : submissions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/20 bg-[#141026]/55 p-8 text-center text-xs text-white/60">
          Nenhuma submissão com status &ldquo;{statusFilter}&rdquo;.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {submissions.map((item) => {
            const isPhoto =
              item.submissionType === "photo" ||
              item.submissionType === "pin_photo";
            const mapHref = buildSubmissionMapHref(item);
            const createdLabel = item.createdAt
              ? new Date(item.createdAt).toLocaleString("pt-BR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })
              : null;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-gta text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                    #{item.id} •{" "}
                    {isPhoto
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
                    {createdLabel ? ` • ${createdLabel}` : ""}
                  </div>

                  {isPhoto ? (
                  <div className="mt-2 flex items-center gap-3">
                    {isSafeImageSrc(item.payload.photoUrl) && (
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
                      {isSafeExternalUrl(item.payload.originalUrl) ? (
                        <a
                          href={item.payload.originalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-300 underline hover:text-white"
                        >
                          {item.payload.originalUrl}
                        </a>
                      ) : (
                        <span className="text-red-300">URL inválida</span>
                      )}
                    </div>
                  </div>
                )}
                  {item.status !== "pending" && item.moderatorNotes && (
                    <div className="mt-2 rounded border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-white/75">
                      <span className="font-semibold text-amber-200">
                        Nota da moderação:
                      </span>{" "}
                      {item.moderatorNotes}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-col gap-2 sm:w-72">
                  {(mapHref || onEditSubmission || onDeleteSubmission) && (
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {mapHref && (
                        <a
                          href={mapHref}
                          target="_blank"
                          rel="noreferrer"
                          title={
                            item.targetPinSlug
                              ? "Abrir pino no mapa"
                              : "Visualizar coordenada no mapa"
                          }
                          className="font-gta inline-flex h-7 items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 text-[11px] font-extrabold tracking-wider text-emerald-200 uppercase hover:bg-emerald-500 hover:text-[#141026]"
                        >
                          <MapPin className="size-3" />
                          Ver no Mapa
                          <ExternalLink className="size-2.5 opacity-80" />
                        </a>
                      )}
                      {onEditSubmission && (
                      <button
                        type="button"
                        disabled={busyKey === `sub-${item.id}`}
                        onClick={() => onEditSubmission(item)}
                        className="font-gta inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 text-[11px] font-extrabold tracking-wider text-sky-200 uppercase hover:bg-sky-500 hover:text-[#141026] disabled:opacity-50"
                      >
                        <Pencil className="size-3" />
                        Editar
                      </button>
                    )}
                    {onDeleteSubmission && (
                      <button
                        type="button"
                        disabled={busyKey === `sub-${item.id}`}
                        onClick={() => onDeleteSubmission(item.id)}
                        title="Excluir envio"
                        className="inline-flex h-7 cursor-pointer items-center rounded border border-red-400/35 bg-red-500/15 px-2 text-[11px] font-bold text-red-200 hover:bg-red-500 hover:text-white disabled:opacity-50"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    )}
                  </div>
                )}

                {item.status === "pending" && (
                  <>
                    <input
                      type="text"
                      aria-label={`Nota de moderação para submissão ${item.id}`}
                      value={modNotes[item.id] ?? ""}
                      onChange={(e) => onChangeModNote(item.id, e.target.value)}
                      placeholder="Nota opcional ao usuário..."
                      className="h-8 rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-sky-300 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1">
                      {QUICK_MOD_NOTES.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => onChangeModNote(item.id, chip)}
                          className="cursor-pointer rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-white/70 transition hover:border-amber-300/40 hover:bg-amber-400/15 hover:text-amber-200"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `sub-${item.id}`}
                        onClick={() => onReview(item.id, "approved")}
                        className="font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                      >
                        <Check className="size-3.5" />
                        Aprovar
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `sub-${item.id}`}
                        onClick={() => onReview(item.id, "rejected")}
                        className="font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded border border-red-400/40 bg-red-500/20 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
                      >
                        <X className="size-3.5" />
                        Rejeitar
                      </button>
                    </div>
                  </>
                )}
              </div>
            </article>
            );
          })}
          {onChangePage && (
            <AdminPaginationBar
              pagination={pagination}
              onChangePage={onChangePage}
            />
          )}
        </div>
      )}

      {/* Store Items Community Queue */}
      <div className="mt-4 border-t border-white/15 pt-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-gta flex items-center gap-2 text-base font-extrabold tracking-wider text-pink-300 uppercase">
            <Shirt className="size-4" />
            {t("ui.admin.fashion_queue_title", "Peças de Lojas na Moderação")}
          </h3>
          <span className="font-mono text-xs text-white/60">
            {fashionItems.length}
          </span>
        </div>

        {fashionItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 bg-[#141026]/55 p-6 text-center text-xs text-white/60">
            {t(
              "ui.admin.fashion_queue_empty",
              "Nenhuma peça de loja com este status."
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {fashionItems.map((item) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-pink-400/20 bg-[#141026]/80 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-pink-200">
                    #{item.id} • {item.storePinTitlePt} ({item.characterCode} •{" "}
                    {item.slotCode})
                  </div>
                  <div className="text-sm font-bold text-white">
                    {item.namePt}{" "}
                    <span className="font-mono text-xs text-emerald-300">
                      (${item.priceUsd.toLocaleString("en-US")})
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {item.storePinSlug && (
                    <a
                      href={`/?pin=${encodeURIComponent(item.storePinSlug)}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir loja no mapa"
                      className="font-gta inline-flex h-8 items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 text-xs font-extrabold tracking-wider text-emerald-200 uppercase hover:bg-emerald-500 hover:text-[#141026]"
                    >
                      <MapPin className="size-3.5" />
                      Mapa
                      <ExternalLink className="size-3 opacity-80" />
                    </a>
                  )}
                  {onEditFashionItem && (
                    <button
                      type="button"
                      disabled={busyKey === `fashion-${item.id}`}
                      onClick={() => onEditFashionItem(item)}
                      className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 text-xs font-extrabold tracking-wider text-sky-200 uppercase hover:bg-sky-500 hover:text-[#141026] disabled:opacity-50"
                    >
                      <Pencil className="size-3.5" />
                      Editar
                    </button>
                  )}
                  {onDeleteFashionItem && (
                    <button
                      type="button"
                      disabled={busyKey === `fashion-${item.id}`}
                      onClick={() => onDeleteFashionItem(item.id)}
                      title="Excluir peça permanentemente"
                      className="inline-flex h-8 cursor-pointer items-center rounded border border-red-400/35 bg-red-500/15 px-2.5 text-xs font-bold text-red-200 hover:bg-red-500 hover:text-white disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                  {item.status === "pending" && onReviewFashionItem && (
                    <>
                      <button
                        type="button"
                        disabled={busyKey === `fashion-${item.id}`}
                        onClick={() => onReviewFashionItem(item.id, "approved")}
                        className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded bg-white px-3 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
                      >
                        <Check className="size-3.5" />
                        {t("ui.admin.approve_btn", "Aprovar")}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `fashion-${item.id}`}
                        onClick={() => onReviewFashionItem(item.id, "rejected")}
                        className="font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-red-400/40 bg-red-500/20 px-3 text-xs font-extrabold tracking-wider text-red-200 uppercase hover:bg-red-500 hover:text-white disabled:opacity-50"
                      >
                        <X className="size-3.5" />
                        {t("ui.admin.reject_btn", "Rejeitar")}
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Outfits Community Queue */}
      <CatalogModerationQueue
        title={t("ui.admin.outfits_queue_title", "Outfits da Comunidade na Moderação")}
        emptyLabel={t("ui.admin.outfits_queue_empty", "Nenhum outfit com este status.")}
        icon={<Shirt className="size-4" />}
        accentClass="text-pink-200"
        borderClass="border-pink-400/20"
        busyPrefix="outfit"
        items={outfits.map((o) => ({
          id: o.id,
          status: o.status,
          imageUrl: o.coverImageUrl,
          metaLine: `#${o.id} • ${o.characterCode} • ${o.styleTag} • $${o.totalPriceUsd.toLocaleString("en-US")}${o.authorUsername ? ` • @${o.authorUsername}` : ""}`,
          title: o.titlePt,
          subtitle: o.descriptionPt,
        }))}
        busyKey={busyKey}
        onReview={onReviewOutfit}
        onEdit={
          onEditOutfit
            ? (id) => {
                const target = outfits.find((o) => o.id === id);
                if (target) onEditOutfit(target);
              }
            : undefined
        }
        onDelete={onDeleteOutfit}
        approveLabel={t("ui.admin.approve_btn", "Aprovar")}
        rejectLabel={t("ui.admin.reject_btn", "Rejeitar")}
      />

      {/* Vehicles Community Queue */}
      <CatalogModerationQueue
        title={t("ui.admin.vehicles_queue_title", "Veículos da Comunidade na Moderação")}
        emptyLabel={t("ui.admin.vehicles_queue_empty", "Nenhum veículo com este status.")}
        icon={<Car className="size-4" />}
        accentClass="text-amber-300"
        borderClass="border-amber-400/20"
        busyPrefix="vehicle"
        items={vehicles.map((v) => ({
          id: v.id,
          status: v.status,
          imageUrl: v.imageUrl,
          metaLine: `#${v.id} • ${v.vehicleClass} • ${v.acquisitionMethod}${v.priceUsd !== null ? ` • $${v.priceUsd.toLocaleString("en-US")}` : ""}${v.authorUsername ? ` • @${v.authorUsername}` : ""}`,
          title: `${v.manufacturer} ${v.modelName}`,
          subtitle: v.descriptionPt,
        }))}
        busyKey={busyKey}
        onReview={onReviewVehicle}
        onEdit={
          onEditVehicle
            ? (id) => {
                const target = vehicles.find((v) => v.id === id);
                if (target) onEditVehicle(target);
              }
            : undefined
        }
        onDelete={onDeleteVehicle}
        approveLabel={t("ui.admin.approve_btn", "Aprovar")}
        rejectLabel={t("ui.admin.reject_btn", "Rejeitar")}
      />

      {/* Easter Eggs Community Queue */}
      <CatalogModerationQueue
        title={t("ui.admin.easter_eggs_queue_title", "Easter Eggs da Comunidade na Moderação")}
        emptyLabel={t("ui.admin.easter_eggs_queue_empty", "Nenhum guia de Easter Egg com este status.")}
        icon={<Sparkles className="size-4" />}
        accentClass="text-purple-300"
        borderClass="border-purple-400/20"
        busyPrefix="easteregg"
        items={easterEggGuides.map((g) => ({
          id: g.id,
          status: g.status,
          imageUrl: g.coverImageUrl,
          metaLine: `#${g.id} • ${g.categoryCode} • ${g.difficulty} • ${g.pinTitlePt} (${g.stepsCount} passos)${g.authorUsername ? ` • @${g.authorUsername}` : ""}`,
          title: g.titlePt,
          subtitle: g.summaryPt,
          mapHref: g.pinSlug ? `/?pin=${encodeURIComponent(g.pinSlug)}` : null,
        }))}
        busyKey={busyKey}
        onReview={onReviewEasterEgg}
        onEdit={
          onEditEasterEgg
            ? (id) => {
                const target = easterEggGuides.find((g) => g.id === id);
                if (target) onEditEasterEgg(target);
              }
            : undefined
        }
        onDelete={onDeleteEasterEgg}
        approveLabel={t("ui.admin.approve_btn", "Aprovar")}
        rejectLabel={t("ui.admin.reject_btn", "Rejeitar")}
      />
    </section>
  );
}
