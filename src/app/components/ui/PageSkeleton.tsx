interface PageSkeletonProps {
  rows?: number;
}

export function PageSkeleton({ rows = 4 }: PageSkeletonProps) {
  return (
    <div className="space-y-5 rounded-[28px] border border-[#E8D5C4] bg-white/70 p-5 shadow-sm">
      <div className="space-y-3">
        <div className="h-4 w-32 animate-pulse rounded-full bg-[#E8D5C4]/70" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded-2xl bg-[#E8D5C4]/60" />
        <div className="h-4 w-[420px] max-w-full animate-pulse rounded-full bg-[#E8D5C4]/45" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-[22px] bg-[#F4E8DE]" />
        ))}
      </div>

      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="h-14 animate-pulse rounded-[18px] bg-[#F4E8DE]/80" />
        ))}
      </div>
    </div>
  );
}
