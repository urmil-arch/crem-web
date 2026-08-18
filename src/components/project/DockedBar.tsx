import { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import { formatPossessionDate, formatRupeeRange } from '../../lib/format';
import { track, projectContext } from '../../services/activityApi';
import type { ApiProject } from '../../services/projectsApi';

/**
 * Sticky-bottom summary bar for the "stone" project page — price range and a
 * one-line summary on the left, "Ask the builder" and the pre-book CTA on the
 * right, per the mockup.
 *
 * `fixed inset-x-0 bottom-0` (not `sticky`) — this bar is the LAST element in
 * the page, so `sticky bottom-0` only "sticks" once you scroll far enough
 * that it would otherwise leave the viewport, i.e. it stayed invisible for
 * the entire page until you reached the very end, which defeats the point of
 * an always-available action bar. `ProjectDetail.tsx` adds matching
 * bottom padding to the page so this fixed bar never covers the last real
 * content (the similar-projects section).
 *
 * Replaces `PriceSidebar.tsx`, which rendered the same information (price,
 * price drop, per-sqft, sold meter, developer card) as a sticky right-hand
 * rail. That is a real layout direction change, not just a restyle — the
 * mockup has no sidebar at all, only this docked bar — so `PriceSidebar` was
 * deleted rather than kept alongside this. Its data (`project.price`,
 * `soldPercent`) and its two actions (`onAsk` scrolls to the inquiry
 * composer, `onPreBook` opens the existing `PreBookModal` via
 * `ProjectDetail.tsx`'s `openPreBook()`) are reused as-is; only where and how
 * they render changed. The developer card and the sold/price-drop meter that
 * used to live in the sidebar now surface elsewhere on the page (the
 * developer card beside "CREM score" in the About section's side column,
 * matching the mockup's own placement).
 */
export function DockedBar({
  project,
  soldPercent,
  ctaLabel,
  onAsk,
  onPreBook,
}: {
  project: ApiProject;
  soldPercent: number | null;
  ctaLabel: string;
  onAsk: () => void;
  onPreBook: () => void;
}) {
  const summaryParts = [
    project.pricePerSqft ? `${formatRupeeRange(project.pricePerSqft)} / sq.ft` : null,
    project.totalUnits > 0 ? `${project.soldUnits}/${project.totalUnits} sold` : null,
    `possession ${formatPossessionDate(project.possessionDate)}`,
  ].filter(Boolean);
  void soldPercent;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-stone-bg/96 backdrop-blur border-t border-stone-border px-6 md:px-14 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="flex items-baseline gap-4 flex-wrap">
        <div className="font-mono text-xl sm:text-2xl font-semibold tracking-tight text-stone-ink tabular-nums">
          {formatRupeeRange(project.price)}
        </div>
        <div className="text-sm text-stone-muted">{summaryParts.join(' · ')}</div>
      </div>
      <div className="flex gap-2.5 shrink-0">
        <ShareButton project={project} />
        <button
          type="button"
          onClick={onAsk}
          className="px-5 py-3 border border-stone-ink text-stone-ink text-[15px] font-semibold"
        >
          Ask the builder
        </button>
        <button
          type="button"
          onClick={onPreBook}
          className="px-6 py-3 bg-accent-blue text-white text-[15px] font-semibold"
        >
          {ctaLabel}
        </button>
      </div>
    </div>
  );
}

/**
 * Share this listing — and record that it happened.
 *
 * Property is rarely bought alone. Sending a listing to a partner or a parent is one of the
 * clearest buying signals there is, which is why the ledger weights `SHARE` at 3.0, the same as
 * downloading the brochure and triple a plain view. The app had no share control at all, so
 * that signal could never fire; this is the surface it needs, not just an instrument.
 *
 * `navigator.share` where the browser has it (every mobile browser, which is where sharing a
 * property link actually happens), clipboard everywhere else. An `AbortError` means the buyer
 * opened the sheet and backed out — no share, and nothing to record.
 */
function ShareButton({ project }: { project: ApiProject }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = `${window.location.origin}/projects/${project.slug ?? project._id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: project.name, text: `${project.name} — ${project.locality}, ${project.city}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      console.warn('Could not share this listing', err);
      return;
    }
    track('SHARE', project._id, projectContext(project, 'project_detail'));
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={`Share ${project.name}`}
      className="px-4 py-3 border border-stone-border text-stone-ink text-[15px] font-semibold flex items-center gap-2"
    >
      {copied ? <Check size={16} /> : <Share2 size={16} />}
      <span className="hidden sm:inline">{copied ? 'Link copied' : 'Share'}</span>
    </button>
  );
}
