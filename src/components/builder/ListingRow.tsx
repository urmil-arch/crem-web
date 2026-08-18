import { Link } from 'react-router-dom';
import { MapPin, Pencil, ChevronRight, Eye, MessageSquare } from 'lucide-react';

import { Progress } from '../ui/progress';
import { ModerationBadge } from './ModerationBadge';
import { formatRupeeRange } from '../../lib/format';
import { displayProjectStatus, type ApiProject } from '../../services/projectsApi';

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=60';

export function ListingRow({ project }: { project: ApiProject }) {
  const pct = project.totalUnits > 0 ? Math.round((project.soldUnits / project.totalUnits) * 100) : 0;

  return (
    // Stretched-link pattern — see the note in ListingCard.
    <div className="group relative flex flex-col sm:flex-row sm:items-center gap-5 rounded-[22px] bg-white border border-black/[0.06] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:border-black/[0.12] hover:shadow-[0_10px_28px_rgba(0,0,0,0.07)]">
      <Link
        to={`/builder/listings/${project._id}`}
        aria-label={`View ${project.name}`}
        className="absolute inset-0 z-10 rounded-[22px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      <div className="w-full sm:w-28 h-32 sm:h-24 rounded-2xl overflow-hidden shrink-0 bg-light">
        <img
          src={project.images[0]?.url ?? PLACEHOLDER}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-semibold text-dark tracking-heading truncate">{project.name}</h3>
          <ModerationBadge project={project} />
          <span className="text-xs text-label">{displayProjectStatus(project)}</span>
        </div>
        <p className="text-sm text-secondary flex items-center gap-1 mt-1.5">
          <MapPin size={13} />
          {project.locality}, {project.city}
        </p>
        <div className="flex items-center gap-4 mt-2">
          <p className="font-semibold text-dark">{formatRupeeRange(project.price)}</p>
          <span className="inline-flex items-center gap-1 text-xs text-label">
            <Eye size={12} /> {project.stats.views.toLocaleString('en-IN')}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-label">
            <MessageSquare size={12} /> {project.stats.inquiries.toLocaleString('en-IN')}
          </span>
        </div>
        {project.moderationStatus === 'REJECTED' && project.adminReviewNotes && (
          <p className="text-xs text-red-700 mt-1.5">{project.adminReviewNotes}</p>
        )}
      </div>

      <div className="w-full sm:w-40 shrink-0">
        <div className="flex items-center justify-between text-xs text-secondary mb-1.5">
          <span>{pct}% sold</span>
          <span className="text-label tabular-nums">
            {project.soldUnits}/{project.totalUnits}
          </span>
        </div>
        <Progress value={pct} className="h-1.5" />
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <Link
          to={`/builder/listings/${project._id}/edit`}
          aria-label={`Edit ${project.name}`}
          className="relative z-20 w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-secondary transition hover:text-dark hover:border-black/20 hover:bg-light"
        >
          <Pencil size={14} />
        </Link>
        <span className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-secondary group-hover:text-dark group-hover:border-black/20 transition">
          <ChevronRight size={16} />
        </span>
      </div>
    </div>
  );
}
