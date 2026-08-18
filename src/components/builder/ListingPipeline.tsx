import { Link } from 'react-router-dom';

import type { BuilderStats } from '../../services/projectsApi';

const STAGES: { key: keyof BuilderStats['listings']; label: string; dot: string; bar: string }[] = [
  { key: 'draft', label: 'Draft', dot: 'bg-label', bar: 'bg-label' },
  { key: 'pendingReview', label: 'In review', dot: 'bg-star', bar: 'bg-star' },
  { key: 'live', label: 'Live', dot: 'bg-green', bar: 'bg-green' },
  { key: 'archived', label: 'Archived', dot: 'bg-surface', bar: 'bg-surface' },
  { key: 'rejected', label: 'Rejected', dot: 'bg-red-400', bar: 'bg-red-400' },
];

export function ListingPipeline({ listings }: { listings: BuilderStats['listings'] }) {
  const total = listings.total;

  return (
    <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="text-base font-semibold text-dark">Listing pipeline</h3>
          <p className="text-xs text-secondary mt-0.5">{total} listings total</p>
        </div>
        <Link to="/builder/listings" className="text-xs font-medium text-primary hover:underline shrink-0">
          Manage
        </Link>
      </div>

      {total === 0 ? (
        <p className="text-sm text-secondary">Nothing in the pipeline yet.</p>
      ) : (
        <>
          <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full mb-5">
            {STAGES.filter((s) => listings[s.key] > 0).map((s) => (
              <div
                key={s.key}
                className={`${s.bar} h-full first:rounded-l-full last:rounded-r-full`}
                style={{ width: `${(listings[s.key] / total) * 100}%` }}
                title={`${s.label}: ${listings[s.key]}`}
              />
            ))}
          </div>

          <ul className="space-y-2.5">
            {STAGES.map((s) => (
              <li key={s.key} className="flex items-center gap-2.5 text-sm">
                <span className={`w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
                <span className="text-secondary flex-1">{s.label}</span>
                <span className="font-medium text-dark tabular-nums">{listings[s.key]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
