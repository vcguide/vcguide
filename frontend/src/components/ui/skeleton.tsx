import { cn } from "@/lib/utils";
import type React from "react";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "vice-shimmer rounded-md bg-white/10",
        className
      )}
      {...props}
    />
  );
}
