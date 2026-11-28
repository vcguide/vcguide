"use client";

import type { PaginationMetaDto } from "@/types/config";

interface AdminPaginationBarProps {
  pagination?: PaginationMetaDto;
  onChangePage: (page: number) => void;
}

export function AdminPaginationBar({
  pagination,
  onChangePage,
}: AdminPaginationBarProps) {
  if (!pagination || pagination.totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/15 bg-[#141026]/70 px-4 py-2.5 text-xs">
      <span className="font-mono text-white/70">
        Página {pagination.page} de {pagination.totalPages} •{" "}
        {pagination.totalItems} registro(s)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagination.page <= 1}
          onClick={() => onChangePage(pagination.page - 1)}
          className="cursor-pointer rounded border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/85 transition hover:bg-white hover:text-[#141026] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={!pagination.hasNext}
          onClick={() => onChangePage(pagination.page + 1)}
          className="cursor-pointer rounded border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/85 transition hover:bg-white hover:text-[#141026] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Próxima
        </button>
      </div>
    </div>
  );
}
