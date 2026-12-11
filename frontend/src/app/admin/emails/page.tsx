"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AdminEmailsTab } from "@/components/admin/AdminEmailsTab";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { ContentPageShellSkeleton } from "@/components/skeletons/ContentPageShellSkeleton";
import { useAuthStore } from "@/store/useAuthStore";

export default function AdminEmailsPage() {
  const router = useRouter();
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const storedRole = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const role = storedRole ?? user?.role ?? null;
  const permissions = role?.permissions ?? [];

  const isFullAdmin = Boolean(
    isAuthenticated &&
      role &&
      (permissions.includes("*") ||
        permissions.includes("users:manage") ||
        (permissions.length === 0 && (role.weight ?? 0) >= 90))
  );

  useEffect(() => {
    if (hasHydrated && !isFullAdmin) {
      router.replace("/");
    }
  }, [hasHydrated, isFullAdmin, router]);

  if (!hasHydrated || !isFullAdmin) {
    return <ContentPageShellSkeleton activeTab="admin" />;
  }

  return (
    <div
      className="h-[100dvh] overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="admin" />

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <Link
              href="/admin"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:underline"
            >
              <ArrowLeft className="size-3.5" />
              Voltar para o Painel Admin
            </Link>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <Mail className="size-7 text-violet-300" />
              E-mails Automáticos — VC Guide
            </h1>
            <p className="mt-1 text-xs text-white/70">
              Edite o título e o HTML/CSS dos comunicados automáticos, pré-visualize em tempo real, dispare testes para{" "}
              <span className="font-mono text-sky-300">
                contato@vcguide.com.br
              </span>{" "}
              ou envie para toda a base de usuários.
            </p>
          </div>
        </div>

        <AdminEmailsTab />
      </main>
    </div>
  );
}
