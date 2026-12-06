"use client";

import { Skeleton } from "@/components/ui/skeleton";

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
      <div className="flex items-center gap-6 border-b border-border/70 bg-muted/40 px-4 py-3.5">
        {Array.from({ length: columns }).map((_, idx) => (
          <Skeleton key={`head-${idx}`} className="h-3." style={{ width: `${60 + ((idx * 23) % 50)}px` }} />
        ))}
      </div>
      <div className="divide-y divide-border/60">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={`row-${rIdx}`} className="flex items-center gap-6 px-4 py-3.5">
            {Array.from({ length: columns }).map((_, cIdx) => (
              <Skeleton
                key={`cell-${rIdx}-${cIdx}`}
                className="h-4"
                style={{ width: `${50 + ((cIdx * 31 + rIdx * 11) % 60)}px` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
