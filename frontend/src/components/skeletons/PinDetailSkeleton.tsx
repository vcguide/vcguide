import { Skeleton } from "@/components/ui/skeleton";

export function PinDetailSkeleton() {
  return (
    <div
      className="flex flex-col gap-5 p-5"
      aria-busy="true"
      aria-label="Carregando detalhes do ponto"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
        <Skeleton className="size-8 rounded-full" />
      </div>

      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-4/5" />
        <Skeleton className="h-4 w-36" />
      </div>

      <div className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-3/4" />
      </div>

      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
        <Skeleton className="mb-2 h-3.5 w-24" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="mt-1.5 h-3.5 w-5/6" />
      </div>

      <Skeleton className="h-11 w-full rounded-xl" />

      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="aspect-video w-full rounded-xl" />
      </div>
    </div>
  );
}
