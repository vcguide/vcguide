"use client";

import { History, Plus, Shield, Trash2 } from "lucide-react";
import React, { useState } from "react";
import { AdminPaginationBar } from "@/components/admin/AdminPaginationBar";
import type { AdminRoleDto, RoleHistoryDto } from "@/services/api/AdminApiService";
import type { PaginationMetaDto } from "@/types/config";

interface AdminRolesTabProps {
  roles: AdminRoleDto[];
  history: RoleHistoryDto[];
  historyPagination?: PaginationMetaDto;
  isFullAdmin: boolean;
  busyKey: string | null;
  onCreateRole: (payload: {
    code: string;
    namePt: string;
    prefix: string;
    weight: number;
    permissions: string[];
  }) => Promise<void>;
  onDeleteRole: (id: number) => Promise<void>;
  onChangeHistoryPage: (page: number) => void;
}

export function AdminRolesTab({
  roles,
  history,
  historyPagination,
  isFullAdmin,
  busyKey,
  onCreateRole,
  onDeleteRole,
  onChangeHistoryPage,
}: AdminRolesTabProps) {
  const [code, setCode] = useState("");
  const [namePt, setNamePt] = useState("");
  const [prefix, setPrefix] = useState("");
  const [weight, setWeight] = useState("15");
  const [permissionsRaw, setPermissionsRaw] = useState(
    "pins:read, checklist:own, pins:submit"
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !namePt.trim()) return;
    await onCreateRole({
      code: code.trim().toLowerCase(),
      namePt: namePt.trim(),
      prefix: prefix.trim(),
      weight: Number(weight) || 10,
      permissions: permissionsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setCode("");
    setNamePt("");
    setPrefix("");
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/75 p-4">
        <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider uppercase">
          <Shield className="size-5 text-sky-300" />
          Cargos &amp; Permissões ({roles.length})
        </h2>

        {isFullAdmin && (
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="grid gap-2 rounded border border-white/15 bg-black/30 p-3 md:grid-cols-6"
          >
            <input
              type="text"
              required
              pattern="^[a-z0-9_]{2,50}$"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="código (ex: tester)"
              className="h-9 rounded border border-white/20 bg-black/50 px-2.5 text-xs text-white"
            />
            <input
              type="text"
              required
              value={namePt}
              onChange={(e) => setNamePt(e.target.value)}
              placeholder="Nome (ex: Testador)"
              className="h-9 rounded border border-white/20 bg-black/50 px-2.5 text-xs text-white"
            />
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="Prefixo [QA]"
              className="h-9 rounded border border-white/20 bg-black/50 px-2.5 text-xs text-white"
            />
            <input
              type="number"
              min={0}
              max={999}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="Peso"
              className="h-9 rounded border border-white/20 bg-black/50 px-2.5 text-xs text-white"
            />
            <input
              type="text"
              value={permissionsRaw}
              onChange={(e) => setPermissionsRaw(e.target.value)}
              placeholder="Permissões separadas por vírgula"
              className="h-9 rounded border border-white/20 bg-black/50 px-2.5 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busyKey === "role-create"}
              className="font-gta inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-sky-200 disabled:opacity-50"
            >
              <Plus className="size-3.5" />
              Criar Cargo
            </button>
          </form>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {roles.map((role) => (
            <div
              key={role.id}
              className="flex items-start justify-between gap-2 rounded border border-white/15 bg-black/25 p-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded px-2 py-0.5 font-mono text-[11px] font-bold text-[#141026]"
                    style={{ backgroundColor: role.colorHex || "#94a3b8" }}
                  >
                    {role.code} (w:{role.weight})
                  </span>
                  <span className="font-bold text-white">{role.namePt}</span>
                  {role.isSystem && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70">
                      sistema
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {role.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-sky-300"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
              {isFullAdmin && !role.isSystem && (
                <button
                  type="button"
                  disabled={busyKey === `role-del-${role.id}`}
                  onClick={() => void onDeleteRole(role.id)}
                  title="Excluir cargo customizado"
                  className="cursor-pointer rounded border border-red-400/35 bg-red-500/15 p-1.5 text-red-200 hover:bg-red-500 hover:text-white disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/75 p-4">
        <h3 className="font-gta flex items-center gap-2 text-base font-extrabold tracking-wider uppercase">
          <History className="size-4 text-amber-300" />
          Histórico Auditável de Cargos
        </h3>
        <div className="flex flex-col gap-2">
          {history.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-black/25 px-3 py-2 text-xs"
            >
              <div>
                <span className="font-mono font-bold text-sky-300">
                  @{item.username ?? item.userId}
                </span>{" "}
                • <span className="font-semibold text-white">{item.action}</span>{" "}
                •{" "}
                <span className="font-mono text-amber-300">
                  {item.roleCode}
                </span>
                {item.actorUsername && (
                  <span className="text-white/60">
                    {" "}
                    por @{item.actorUsername}
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-white/55">
                {new Date(item.createdAt).toLocaleString("pt-BR")}
              </span>
            </div>
          ))}
        </div>
        <AdminPaginationBar
          pagination={historyPagination}
          onChangePage={onChangeHistoryPage}
        />
      </div>
    </section>
  );
}
