import { Skeleton } from "@/components/ui/skeleton";
import { CategoryListSkeleton } from "./CategoryListSkeleton";

export function MapShellSkeleton() {
  return (
    <div
      className="relative h-[100dvh] w-screen overflow-hidden overscroll-none bg-[#2f90b0]"
      aria-busy="true"
      aria-label="Carregando mapa interativo de Leonida"
    >
      {/* Ocean radial sheen + stylized Leonida island placeholder silhouette */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.22),transparent_65%)]">
        <div className="h-[62vh] w-[42vh] animate-pulse rounded-[44%_56%_62%_38%/38%_42%_58%_62%] border border-emerald-200/20 bg-emerald-400/15 blur-xl" />
      </div>

      {/* Floating Sidebar Skeleton */}
      <aside className="absolute top-3 left-3 z-20 hidden w-[345px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/90 shadow-2xl backdrop-blur-xl md:bottom-3 md:flex">
        <div className="bg-gradient-to-br from-fuchsia-600/80 via-rose-500/80 to-orange-500/80 p-4">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton className="h-7 w-32 rounded-lg bg-white/25" />
            <Skeleton className="h-7 w-24 rounded-full bg-white/25" />
          </div>
          <Skeleton className="mb-2 h-6 w-56 bg-white/30" />
          <Skeleton className="mb-4 h-3.5 w-64 bg-white/20" />
          <Skeleton className="h-10 w-full rounded-full bg-white/25" />
        </div>

        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
          <Skeleton className="h-8 flex-1 rounded-full" />
          <Skeleton className="h-8 flex-1 rounded-full" />
          <Skeleton className="h-6 w-24 rounded" />
        </div>

        <div className="flex-1 overflow-hidden">
          <CategoryListSkeleton groups={3} />
        </div>
      </aside>

      {/* Mobile compact search skeleton */}
      <div className="absolute top-3 right-3 left-3 z-20 flex items-center gap-2 md:hidden">
        <Skeleton className="h-11 flex-1 rounded-2xl border border-white/15 bg-zinc-950/80" />
        <Skeleton className="size-11 rounded-2xl border border-white/15 bg-zinc-950/80" />
      </div>

      {/* Map controls skeleton */}
      <div className="absolute top-3 right-3 z-20 hidden items-center gap-2 md:flex">
        <Skeleton className="h-10 w-44 rounded-xl border border-white/15 bg-zinc-950/80" />
      </div>
    </div>
  );
}
