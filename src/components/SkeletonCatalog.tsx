export function SkeletonCatalog() {
  return (
    <div className="space-y-8 lg:space-y-10" aria-label="Loading catalog">
      {/* Header + search skeleton */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-3.5 w-28 rounded-lg bg-[#191926] skeleton-shimmer" />
          <div className="h-9 w-52 rounded-xl bg-[#191926] skeleton-shimmer" />
        </div>
        <div className="h-11 w-full md:max-w-sm rounded-xl bg-[#13131C] border border-white/[0.06] skeleton-shimmer" />
      </div>

      {/* Featured carousel skeleton */}
      <div className="flex gap-4 overflow-hidden">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="shrink-0 w-[86%] sm:w-[420px] h-52 rounded-3xl bg-[#13131C] border border-white/[0.06] p-6 flex flex-col justify-between skeleton-shimmer"
          >
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-2xl bg-[#1E1E2E]" />
              <div className="flex-1 space-y-2.5">
                <div className="h-5 w-36 rounded-lg bg-[#1E1E2E]" />
                <div className="h-3.5 w-24 rounded-lg bg-[#1E1E2E]" />
              </div>
            </div>
            <div className="h-12 w-full rounded-2xl bg-[#1E1E2E]" />
          </div>
        ))}
      </div>

      {/* Telegram strip skeleton */}
      <div className="h-16 w-full rounded-2xl bg-[#13131C] border border-white/[0.06] skeleton-shimmer" />

      {/* App list skeleton (mobile compact rows / desktop cards) */}
      <div className="md:hidden divide-y divide-white/[0.06] rounded-2xl bg-[#13131C] border border-white/[0.06] px-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="flex items-center gap-3.5 py-3.5">
            <div className="h-14 w-14 rounded-2xl bg-[#1E1E2E] skeleton-shimmer shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-32 rounded-lg bg-[#1E1E2E] skeleton-shimmer" />
              <div className="h-3 w-44 rounded-lg bg-[#1E1E2E] skeleton-shimmer" />
            </div>
            <div className="h-9 w-16 rounded-xl bg-[#1E1E2E] skeleton-shimmer shrink-0" />
          </div>
        ))}
      </div>

      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="h-44 rounded-2xl bg-[#13131C] border border-white/[0.06] p-5 flex flex-col justify-between skeleton-shimmer"
          >
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-2xl bg-[#1E1E2E]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 rounded-lg bg-[#1E1E2E]" />
                <div className="h-3 w-24 rounded-lg bg-[#1E1E2E]" />
              </div>
            </div>
            <div className="h-8 w-full rounded-xl bg-[#1E1E2E]" />
          </div>
        ))}
      </div>
    </div>
  );
}
