"use client";

import {
  Archive,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import React, { useState } from "react";
import { AdminPaginationBar } from "@/components/admin/AdminPaginationBar";
import type { AdminPinDto } from "@/services/api/AdminApiService";
import type { PaginationMetaDto } from "@/types/config";

interface AdminPinsTabProps {
  pins: AdminPinDto[];
  pagination?: PaginationMetaDto;
  isLoading: boolean;
  busyKey: string | null;
  statusFilter: string;
  searchQuery: string;
  onChangeStatusFilter: (status: string) => void;
  onChangeSearch: (q: string) => void;
  onChangePage: (page: number) => void;
  onCreatePin: (payload: {
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    x: number;
    y: number;
    verified: boolean;
  }) => Promise<void>;
  onEditPin?: (pin: AdminPinDto) => void;
  onToggleVerifyPin: (pin: AdminPinDto) => Promise<void>;
  onArchivePin: (id: number, hard?: boolean) => Promise<void>;
}

export function AdminPinsTab({
  pins,
  pagination,
  isLoading,
  busyKey,
  statusFilter,
  searchQuery,
  onChangeStatusFilter,
  onChangeSearch,
  onChangePage,
  onCreatePin,
  onEditPin,
  onToggleVerifyPin,
  onArchivePin,
}: AdminPinsTabProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [titlePt, setTitlePt] = useState("");
  const [categorySlug, setCategorySlug] = useState("bars");
  const [regionSlug, setRegionSlug] = useState("vice-city");
  const [xInput, setXInput] = useState("0");
  const [yInput, setYInput] = useState("0");
  const [verified, setVerified] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titlePt.trim()) return;
    await onCreatePin({
      titlePt: titlePt.trim(),
      categorySlug: categorySlug.trim(),
      regionSlug: regionSlug.trim() || null,
      x: Number(xInput) || 0,
      y: Number(yInput) || 0,
      verified,
    });
    setTitlePt("");
    setShowCreate(false);
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider uppercase">
          <MapPin className="size-5 text-sky-300" />
          Catálogo Administrativo de Pinos
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-white/45" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Buscar título ou slug..."
              className="h-8 rounded border border-white/20 bg-[#141026]/80 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
            />
          </div>
          {(["ALL", "published", "pending", "archived"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onChangeStatusFilter(st)}
              className={`font-gta cursor-pointer rounded px-3 py-1.5 text-[11px] font-extrabold tracking-wider uppercase transition ${
                statusFilter === st
                  ? "bg-white text-[#141026]"
                  : "border border-white/20 bg-[#141026]/65 text-white/75 hover:text-white"
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="font-gta inline-flex cursor-pointer items-center gap-1 rounded bg-sky-400 px-3 py-1.5 text-[11px] font-extrabold tracking-wider text-[#141026] uppercase hover:bg-sky-300"
          >
            <Plus className="size-3.5" />
            Novo Pino
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="grid gap-3 rounded-lg border border-sky-400/35 bg-[#141026]/85 p-4 md:grid-cols-6"
        >
          <input
            type="text"
            required
            value={titlePt}
            onChange={(e) => setTitlePt(e.target.value)}
            placeholder="Título (PT-BR)"
            className="h-9 rounded border border-white/20 bg-black/40 px-3 text-xs text-white md:col-span-2"
          />
          <input
            type="text"
            required
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            placeholder="Categoria slug (ex: bars)"
            className="h-9 rounded border border-white/20 bg-black/40 px-3 text-xs text-white"
          />
          <input
            type="text"
            value={regionSlug}
            onChange={(e) => setRegionSlug(e.target.value)}
            placeholder="Região slug"
            className="h-9 rounded border border-white/20 bg-black/40 px-3 text-xs text-white"
          />
          <input
            type="number"
            value={xInput}
            onChange={(e) => setXInput(e.target.value)}
            placeholder="X"
            className="h-9 rounded border border-white/20 bg-black/40 px-3 text-xs text-white"
          />
          <input
            type="number"
            value={yInput}
            onChange={(e) => setYInput(e.target.value)}
            placeholder="Y"
            className="h-9 rounded border border-white/20 bg-black/40 px-3 text-xs text-white"
          />
          <label className="flex items-center gap-2 text-xs text-white/80">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
            />
            Verificado
          </label>
          <button
            type="submit"
            disabled={busyKey === "pin-create"}
            className="font-gta h-9 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-sky-200"
          >
            Criar Pino
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Carregando pinos...
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-white/15 bg-[#141026]/75 p-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/15 text-[11px] text-white/60 uppercase">
                <tr>
                  <th className="py-2 pr-3">Pino</th>
                  <th className="px-3 py-2">Categoria / Região</th>
                  <th className="px-3 py-2">Coords</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="py-2 pl-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {pins.map((pin) => (
                  <tr key={pin.id} className="hover:bg-white/[0.04]">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-white">{pin.titlePt}</div>
                      <div className="font-mono text-[11px] text-sky-300">
                        #{pin.id} • {pin.slug}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-white/80">
                      {pin.categoryNamePt} • {pin.regionNamePt ?? "Leonida"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-white/65">
                      ({pin.x}, {pin.y})
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white">
                        {pin.status}
                        {pin.verified ? " ✓" : ""}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {onEditPin && (
                          <button
                            type="button"
                            disabled={busyKey === `pin-${pin.id}`}
                            onClick={() => onEditPin(pin)}
                            title="Editar pino completo"
                            className="cursor-pointer rounded border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500 hover:text-[#141026]"
                          >
                            <Pencil className="inline size-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey === `pin-${pin.id}`}
                          onClick={() => void onToggleVerifyPin(pin)}
                          title="Alternar verificação"
                          className="cursor-pointer rounded border border-white/20 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white hover:text-[#141026]"
                        >
                          <ShieldCheck className="inline size-3.5 text-emerald-300" />
                        </button>
                        {pin.status !== "archived" && (
                          <button
                            type="button"
                            disabled={busyKey === `pin-${pin.id}`}
                            onClick={() => void onArchivePin(pin.id, false)}
                            title="Arquivar pino"
                            className="cursor-pointer rounded border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500 hover:text-[#141026]"
                          >
                            <Archive className="inline size-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKey === `pin-${pin.id}`}
                          onClick={() => void onArchivePin(pin.id, true)}
                          title="Excluir permanentemente"
                          className="cursor-pointer rounded border border-red-400/35 bg-red-500/15 px-2 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500 hover:text-white"
                        >
                          <Trash2 className="inline size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPaginationBar pagination={pagination} onChangePage={onChangePage} />
        </>
      )}
    </section>
  );
}
