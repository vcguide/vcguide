"use client";

import { GtaTopBar, type GtaTopBarTab } from "@/components/common/GtaTopBar";

interface ContentPageShellSkeletonProps {
  activeTab: GtaTopBarTab;
}

/**
 * Unified Vice-gradient page shell skeleton with persistent sticky GtaTopBar
 * so navigating directly to /perfil/[username], /admin, /outfits, /veiculos,
 * /easter-eggs, or /codigos never falls back to the Map skeleton or flickers the top bar.
 */
export function ContentPageShellSkeleton({
  activeTab,
}: ContentPageShellSkeletonProps) {
  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab={activeTab} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-col gap-2 border-b border-white/15 pb-4">
          <div className="h-8 w-64 animate-pulse rounded bg-white/15" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-white/10" />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-xl border border-white/15 bg-[#141026]/65 p-5"
            >
              <div className="h-4 w-24 rounded bg-white/15" />
              <div className="mt-3 h-6 w-3/4 rounded bg-white/15" />
              <div className="mt-3 h-14 w-full rounded bg-white/10" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
