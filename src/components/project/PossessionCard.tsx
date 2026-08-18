import { cn } from '../../lib/utils';
import { formatPossessionDate } from '../../lib/format';
import { CONSTRUCTION_LABELS, type ApiProject } from '../../services/projectsApi';

/**
 * The 3-stage possession strip inside "About this project" on the "stone"
 * project page — upcoming / under construction / ready to move, whichever is
 * active gets the blue top border and bold label, per the mockup. This used
 * to be its own bordered card (`GlassCard`); the mockup instead runs it
 * directly under the description as a plain 3-column strip, so the card
 * chrome is gone but the possession-math (`monthsUntil`/the countdown string)
 * is unchanged from the previous version of this file.
 */

const STAGES: { key: ApiProject['constructionStatus']; label: string; note: string }[] = [
  { key: 'UPCOMING', label: 'New launch', note: 'Phase booking open' },
  { key: 'UNDER_CONSTRUCTION', label: 'Under construction', note: 'Work in progress' },
  { key: 'READY_TO_MOVE', label: 'Ready to move', note: 'Available now' },
];

/** Whole months from now until the date; negative once it has passed. */
function monthsUntil(iso: string): number {
  const target = new Date(iso);
  const now = new Date();
  return (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
}

export function PossessionCard({
  possessionDate,
  constructionStatus,
}: {
  possessionDate: string | null;
  constructionStatus: ApiProject['constructionStatus'];
}) {
  const currentIndex = STAGES.findIndex((stage) => stage.key === constructionStatus);
  const months = possessionDate ? monthsUntil(possessionDate) : null;

  const countdown =
    months == null
      ? 'Ready to move in'
      : months <= 0
        ? 'Possession date has passed'
        : months < 12
          ? `About ${months} month${months === 1 ? '' : 's'} away`
          : `About ${Math.round((months / 12) * 10) / 10} years away`;

  return (
    <div>
      <div className="flex items-baseline justify-between mb-4">
        <div className="text-base font-semibold text-stone-ink">
          Possession &middot; {formatPossessionDate(possessionDate)}
        </div>
        <div className="text-sm text-stone-muted">
          {countdown} &middot; currently {CONSTRUCTION_LABELS[constructionStatus].toLowerCase()}
        </div>
      </div>
      <div className="grid grid-cols-3">
        {STAGES.map((stage, index) => {
          const reached = currentIndex >= 0 && index === currentIndex;
          return (
            <div
              key={stage.key}
              className={cn('pt-4 border-t-[3px]', reached ? 'border-accent-blue' : 'border-stone-border')}
            >
              <div className={cn('text-[15px]', reached ? 'font-semibold text-stone-ink' : 'text-stone-label')}>
                {stage.label}
              </div>
              <div className={cn('text-[13px] mt-0.5', reached ? 'text-stone-muted' : 'text-stone-faint')}>
                {stage.note}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
