import { Skeleton } from "@/components/ui/skeleton";

export function CategoryListSkeleton({ groups = 3 }: { groups?: number }) {
  return (
    <div className="flex flex-col gap-5 p-3" aria-busy="true" aria-label="Carregando categorias">
      {Array.from({ length: groups }).map((_, gIdx) => (
        <div key={gIdx} className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-32 bg-white/15" />
          <div className="flex flex-col gap-1.5">
            {Array.from({ length: 4 }).map((__, rIdx) => (
              <div
                key={rIdx}
                className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-4 rounded" />
                  <Skeleton className="size-6 rounded-full" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
                <Skeleton className="h-3 w-8" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
