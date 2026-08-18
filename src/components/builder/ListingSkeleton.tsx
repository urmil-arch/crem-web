/**
 * Shape-matched placeholders — the bars sit where `ListingCard`/`ListingRow`
 * put their real content, so nothing jumps when the data lands.
 */

function Bar({ className }: { className: string }) {
  return <div className={`rounded-md bg-black/[0.07] ${className}`} />;
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[22px] bg-white border border-black/[0.06] animate-pulse">
      <div className="h-44 bg-black/[0.07]" />
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <Bar className="h-4 w-24" />
          <Bar className="h-4 w-16" />
        </div>
        <Bar className="h-3 w-20 mt-3" />
        <Bar className="h-1.5 w-full mt-6" />
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-black/[0.05]">
          <Bar className="h-3 w-20" />
          <Bar className="h-3 w-14" />
        </div>
      </div>
    </div>
  );
}

export function ListingRowSkeleton() {
  return (
    <div className="flex items-center gap-5 rounded-[22px] bg-white border border-black/[0.06] p-5 animate-pulse">
      <div className="w-28 h-24 rounded-2xl bg-black/[0.07] shrink-0" />
      <div className="flex-1 min-w-0">
        <Bar className="h-4 w-48" />
        <Bar className="h-3 w-32 mt-2.5" />
        <Bar className="h-4 w-24 mt-3" />
      </div>
      <div className="w-40 shrink-0">
        <Bar className="h-3 w-full" />
        <Bar className="h-1.5 w-full mt-2" />
      </div>
    </div>
  );
}
