"use client";

import { Search, Users } from "lucide-react";
import { AdminPaginationBar } from "@/components/admin/AdminPaginationBar";
import type { AdminUserDto } from "@/services/api/AdminApiService";
import type { PaginationMetaDto } from "@/types/config";

interface RoleOption {
  code: string;
  namePt: string;
}

interface AdminUsersTabProps {
  users: AdminUserDto[];
  pagination?: PaginationMetaDto;
  roleOptions: RoleOption[];
  isLoading: boolean;
  isFullAdmin: boolean;
  busyKey: string | null;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  onChangePage?: (page: number) => void;
  onAssignRole: (user: AdminUserDto, roleCode: string) => void;
  onUpdateStatus?: (
    user: AdminUserDto,
    status: "active" | "pending_verification" | "suspended" | "banned"
  ) => void;
  onUpdatePlan?: (
    user: AdminUserDto,
    plan: "free" | "vip" | "administration"
  ) => void;
}

export function AdminUsersTab({
  users,
  pagination,
  roleOptions,
  isLoading,
  isFullAdmin,
  busyKey,
  searchQuery,
  onChangeSearch,
  onChangePage,
  onAssignRole,
  onUpdateStatus,
  onUpdatePlan,
}: AdminUsersTabProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-gta flex items-center gap-2 text-lg font-extrabold tracking-wider uppercase">
          <Users className="size-5 text-sky-300" />
          Usuários &amp; Cargos (RBAC)
        </h2>
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
          <input
            type="search"
            aria-label="Buscar usuário ou e-mail"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Buscar @usuário ou e-mail..."
            className="h-8 w-full rounded border border-white/20 bg-[#141026]/80 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/60">
          Carregando contas...
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-white/15 bg-[#141026]/75 p-4">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/15 text-[11px] text-white/60 uppercase">
                <tr>
                  <th className="py-2 pr-3">Usuário</th>
                  <th className="px-3 py-2">E-mail</th>
                  <th className="px-3 py-2">Cargo</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Plano</th>
                  <th className="px-3 py-2">Último IP</th>
                  <th className="py-2 pl-3 text-right">Cadastro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.04]">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-white">
                        {u.displayName || u.username}
                      </div>
                      <div className="font-mono text-[11px] text-sky-300">
                        @{u.username} (#{u.id})
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-white/75">{u.email}</td>
                    <td className="px-3 py-2.5">
                      {isFullAdmin && roleOptions.length > 0 ? (
                        <select
                          aria-label={`Cargo de ${u.username}`}
                          disabled={busyKey === `usr-${u.id}`}
                          value={u.roleCode}
                          onChange={(e) => onAssignRole(u, e.target.value)}
                          className="rounded border border-white/20 bg-black/50 px-2 py-1 text-xs font-semibold text-white focus:border-sky-300 focus:outline-none"
                        >
                          {roleOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.namePt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white">
                          {u.roleNamePt}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {isFullAdmin && onUpdateStatus ? (
                        <select
                          aria-label={`Status de ${u.username}`}
                          disabled={busyKey === `usr-${u.id}`}
                          value={u.status}
                          onChange={(e) =>
                            onUpdateStatus(
                              u,
                              e.target.value as
                                | "active"
                                | "pending_verification"
                                | "suspended"
                                | "banned"
                            )
                          }
                          className="rounded border border-white/20 bg-black/50 px-2 py-1 text-[11px] font-semibold text-white focus:border-sky-300 focus:outline-none"
                        >
                          <option value="active">active</option>
                          <option value="pending_verification">pending</option>
                          <option value="suspended">suspended</option>
                          <option value="banned">banned</option>
                        </select>
                      ) : (
                        <span className="font-mono text-[11px] text-white/75">
                          {u.status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {isFullAdmin && onUpdatePlan ? (
                        <select
                          aria-label={`Plano de ${u.username}`}
                          disabled={busyKey === `usr-${u.id}`}
                          value={u.plan}
                          onChange={(e) =>
                            onUpdatePlan(
                              u,
                              e.target.value as "free" | "vip" | "administration"
                            )
                          }
                          className="rounded border border-white/20 bg-black/50 px-2 py-1 text-[11px] font-semibold text-white focus:border-sky-300 focus:outline-none"
                        >
                          <option value="free">free</option>
                          <option value="vip">vip</option>
                          <option value="administration">administration</option>
                        </select>
                      ) : (
                        <span className="font-mono text-[11px] text-white/75">
                          {u.plan}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-white/65">
                      {u.lastIp}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-white/65">
                      {new Date(u.registeredAt).toLocaleDateString("pt-BR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {onChangePage && (
            <AdminPaginationBar
              pagination={pagination}
              onChangePage={onChangePage}
            />
          )}
        </>
      )}
    </section>
  );
}
