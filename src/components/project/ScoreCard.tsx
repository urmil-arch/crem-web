/**
 * CREM score card for the "stone" project page — big mono number over a thin
 * progress bar, plus the buyer-rating row below a hairline, per the mockup.
 * Same data (`cremScore`, `rating`) as the previous SVG-arc version of this
 * file; only the presentation changed; the score is still 0-10 and the
 * progress bar's fill is still `cremScore / 10`.
 */
export function ScoreCard({
  cremScore,
  rating,
}: {
  cremScore: number | null;
  rating: { average: number; count: number };
  isCremVerified: boolean;
}) {
  const filledPercent = cremScore != null ? Math.max(0, Math.min(100, (cremScore / 10) * 100)) : 0;

  return (
    <div className="border border-accent-blue-border bg-accent-blue-bg-strong p-7">
      <div className="text-[17px] font-semibold text-stone-ink">CREM score</div>
      <div className="text-sm text-stone-body mt-0.5">How this project rates on our checks</div>

      <div className="flex items-end gap-2.5 mt-5">
        <div className="font-mono text-[60px] leading-[0.9] font-semibold tracking-tight text-accent-blue">
          {cremScore != null ? cremScore : '—'}
        </div>
        <div className="text-sm text-accent-blue-soft pb-1.5">out of 10</div>
      </div>

      <div className="mt-[18px] h-1 bg-accent-blue-border-soft">
        <div className="h-1 bg-accent-blue" style={{ width: `${filledPercent}%` }} />
      </div>

      <div className="mt-5 pt-[18px] border-t border-accent-blue-border-soft flex justify-between text-sm text-stone-body">
        <span>Buyer rating</span>
        <span className={rating.count > 0 ? 'text-stone-ink' : 'text-stone-faint'}>
          {rating.count > 0 ? `${rating.average.toFixed(1)} (${rating.count})` : 'Not rated yet'}
        </span>
      </div>
    </div>
  );
}
