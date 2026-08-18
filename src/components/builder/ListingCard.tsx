import { Link } from 'react-router-dom';
import { MapPin, Pencil, Eye, MessageSquare, ArrowUpRight, BedDouble } from 'lucide-react';

import { Progress } from '../ui/progress';
import { ModerationBadge } from './ModerationBadge';
import { formatRupeeRange } from '../../lib/format';
import { displayProjectStatus, type ApiProject } from '../../services/projectsApi';

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=60';

export function ListingCard({ project }: { project: ApiProject }) {
  const pct = project.totalUnits > 0 ? Math.round((project.soldUnits / project.totalUnits) * 100) : 0;
  const bhk = project.bhk.length > 0 ? `${project.bhk.join(', ')} BHK` : null;

  return (
    // Stretched-link pattern rather than one wrapping anchor: the Edit shortcut
    // needs its own destination, and an <a> inside an <a> is invalid HTML.
    <div className="group relative flex flex-col overflow-hidden rounded-[22px] bg-white border border-black/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(0,0,0,0.10)] hover:border-black/[0.10]">
      <Link
        to={`/builder/listings/${project._id}`}
        aria-label={`View ${project.name}`}
        className="absolute inset-0 z-10 rounded-[22px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />

      <Link
        to={`/builder/listings/${project._id}/edit`}
        aria-label={`Edit ${project.name}`}
        className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/95 backdrop-blur shadow-sm flex items-center justify-center text-dark opacity-0 -translate-y-1 transition duration-300 hover:bg-white group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0"
      >
        <Pencil size={13} />
      </Link>

      <div className="relative h-44 overflow-hidden bg-light">
        <img
          src={project.images[0]?.url ?? PLACEHOLDER}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover transition duration-500 group-hover:scale-[1.06]"
        />
        {/* Bottom scrim so the white overlay text stays legible on a bright photo. */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-2">
          <ModerationBadge project={project} className="bg-white/95 backdrop-blur shadow-sm" />
        </div>

        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="text-white font-semibold text-lg leading-tight tracking-heading line-clamp-1">
            {project.name}
          </p>
          <p className="text-white/75 text-xs flex items-center gap-1 mt-1">
            <MapPin size={11} />
            <span className="truncate">{project.locality}, {project.city}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold text-dark">{formatRupeeRange(project.price)}</p>
          <span className="text-[11px] text-label rounded-full bg-light px-2 py-1 whitespace-nowrap">
            {displayProjectStatus(project)}
          </span>
        </div>

        {bhk && (
          <p className="text-xs text-secondary flex items-center gap-1.5 mt-2">
            <BedDouble size={12} /> {bhk}
          </p>
        )}

        {project.moderationStatus === 'REJECTED' && project.adminReviewNotes && (
          <p className="text-xs text-red-700 mt-3 line-clamp-2 rounded-lg bg-red-50 px-2.5 py-2">
            {project.adminReviewNotes}
          </p>
        )}

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-secondary">{pct}% sold</span>
            <span className="text-label tabular-nums">
              {project.totalUnits > 0 ? `${project.soldUnits}/${project.totalUnits}` : 'Units not set'}
            </span>
          </div>
          <Progress value={pct} className="h-1.5" />
        </div>

        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-black/[0.05]">
          <div className="flex items-center gap-3 text-xs text-label">
            <span className="inline-flex items-center gap-1">
              <Eye size={12} /> {project.stats.views.toLocaleString('en-IN')}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageSquare size={12} /> {project.stats.inquiries.toLocaleString('en-IN')}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-secondary transition group-hover:text-primary">
            View <ArrowUpRight size={12} />
          </span>
        </div>
      </div>
    </div>
  );
}
