export function SkeletonCatalog() {
  return (
    <div className="space-y-6 lg:space-y-8" aria-label="Loading catalog">
      {/* Mobile showcase header card skeleton */}
      <div className="lg:hidden rounded-2xl bg-[#111828] border border-amber-400/15 p-4 space-y-3.5 skeleton-shimmer">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#1C2640]" />
            <div className="space-y-2">
              <div className="h-4 w-28 rounded-lg bg-[#1C2640]" />
              <div className="h-2.5 w-24 rounded-lg bg-[#1C2640]" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-full bg-[#1C2640]" />
            <div className="h-10 w-10 rounded-full bg-[#1C2640]" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="h-11 rounded-xl bg-[#1C2640]" />
          <div className="h-11 rounded-xl bg-[#1C2640]" />
        </div>
      </div>

      {/* Desktop action bar skeleton */}
      <div className="hidden lg:flex items-center justify-between gap-4">
        <div className="h-10 w-64 rounded-xl bg-[#111828] skeleton-shimmer" />
        <div className="flex items-center gap-3">
          <div className="h-11 w-40 rounded-xl bg-[#111828] skeleton-shimmer" />
          <div className="h-11 w-72 rounded-xl bg-[#111828] skeleton-shimmer" />
        </div>
      </div>

      {/* Hero carousel skeleton */}
      <div className="h-[210px] sm:h-[250px] w-full rounded-3xl bg-[#111828] border border-amber-400/15 p-6 flex flex-col justify-end skeleton-shimmer">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-[#1C2640]" />
          <div className="flex-1 space-y-2.5">
            <div className="h-5 w-40 rounded-lg bg-[#1C2640]" />
            <div className="h-3.5 w-28 rounded-lg bg-[#1C2640]" />
          </div>
          <div className="h-11 w-20 rounded-xl bg-[#1C2640]" />
        </div>
      </div>

      {/* Filter chips skeleton */}
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-10 w-24 shrink-0 rounded-full bg-[#111828] border border-white/[0.06] skeleton-shimmer"
          />
        ))}
      </div>

      {/* 2-col mobile / 3-col tablet / 4-col desktop grid skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-[#111828] border border-white/[0.06] p-4 flex flex-col items-center gap-3 skeleton-shimmer"
          >
            <div className="h-[76px] w-[76px] rounded-[20px] bg-[#1C2640]" />
            <div className="h-4 w-24 rounded-lg bg-[#1C2640]" />
            <div className="h-3 w-16 rounded-lg bg-[#1C2640]" />
            <div className="h-9 w-full rounded-xl bg-[#1C2640] mt-1" />
          </div>
        ))}
      </div>
    </div>
  );
}
