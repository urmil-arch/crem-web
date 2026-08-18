import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useImpressionTracking } from '../lib/useImpressionTracking';
import { track, projectContext, type ActivityContext } from '../services/activityApi';
import { formatPossessionDate, formatRupeeRange } from '../lib/format';
import type { RecommendedProject } from '../services/recommendationsApi';

/**
 * A listing in the "picked for you" strip.
 *
 * Separate from {@link ProjectCard} rather than a variant of it, because this card carries the
 * three things only a recommendation has: the reason it was chosen, an impression it needs to
 * report, and a way for the buyer to reject it. Folding those into the general catalogue card
 * would put recommendation concerns on every listing on the site.
 */

/** What the ledger records about this listing, so the rollup can learn from the interaction. */
function contextOf(item: RecommendedProject, source: string): ActivityContext {
  return projectContext(item.project, source, { rank: item.rank, exploration: item.exploration });
}

export function RecommendedCard({
  item,
  variant = 'small',
  source = 'home_recommended',
  onDismiss,
}: {
  item: RecommendedProject;
  variant?: 'hero' | 'small';
  /** Which strip this card is rendered in, e.g. "projects_recommended" — see {@link ActivityContext.source}. */
  source?: string;
  onDismiss?: (projectId: string) => void;
}) {
  const { project, matchReasons } = item;
  const context = contextOf(item, source);
  const setNode = useImpressionTracking(project._id, context);

  const target = `/projects/${project.slug ?? project._id}`;
  const image = project.images[0]?.url;
  const isHero = variant === 'hero';

  return (
    <div ref={setNode} className="relative group/rec">
      <Link
        to={target}
        onClick={() => track('CARD_CLICK', project._id, context)}
        className="block"
      >
        <div
          className={`${isHero ? 'h-[26rem] rounded-[28px]' : 'h-[10rem] rounded-2xl'} bg-cover bg-center`}
          style={{
            backgroundImage: image ? `url(${image})` : undefined,
            backgroundColor: project.accentColor,
          }}
        />
        <p className="text-sm text-label mt-3">{formatPossessionDate(project.possessionDate)}</p>
        <p className="text-base font-medium text-dark">{project.name}</p>
        {isHero && (
          <p className="text-sm text-secondary mt-1 max-w-sm">
            {project.bhk.length > 0 ? `${project.bhk.join(', ')} BHK · ` : ''}
            {project.locality}, {project.city}
          </p>
        )}
        {matchReasons.length > 0 && (
          <p className="text-xs text-secondary mt-1.5">
            {/* One reason on a small card, two on the hero — the grid cards are narrow and a
                wrapped second line pushes the row out of alignment. */}
            {matchReasons.slice(0, isHero ? 2 : 1).join(' · ')}
          </p>
        )}
        {isHero && project.price && (
          <p className="text-sm font-medium text-dark mt-1">{formatRupeeRange(project.price)}</p>
        )}
      </Link>

      {onDismiss && (
        <button
          type="button"
          aria-label={`Not interested in ${project.name}`}
          // Hidden until hover or keyboard focus: a dismiss control on every card competes
          // with the listings for attention, and the buyers who want it will look for it.
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/40 backdrop-blur-sm text-white
                     flex items-center justify-center opacity-0 group-hover/rec:opacity-100
                     focus:opacity-100 focus-visible:ring-2 focus-visible:ring-white transition"
          onClick={(e) => {
            e.preventDefault();
            track('DISMISS', project._id, context);
            onDismiss(project._id);
          }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
