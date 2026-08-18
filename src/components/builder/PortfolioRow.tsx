import { Link } from 'react-router-dom';
import { Eye, Star } from 'lucide-react';

import { Progress } from '../ui/progress';
import { Badge } from '../ui/badge';
import type { ApiProject } from '../../services/projectsApi';

export function PortfolioRow({ project, rank }: { project: ApiProject; rank: number }) {
  const pct = project.totalUnits > 0 ? Math.round((project.soldUnits / project.totalUnits) * 100) : 0;
  const image = project.images[0]?.url;

  return (
    <Link
      to={`/builder/listings/${project._id}`}
      className="group flex items-center gap-4 rounded-2xl p-3 -mx-3 transition hover:bg-light"
    >
      <span className="relative w-11 h-11 shrink-0 rounded-xl overflow-hidden bg-primary/10">
        {image ? (
          <img src={image} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="w-full h-full flex items-center justify-center text-xs font-semibold text-primary">
            {rank}
          </span>
        )}
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-dark truncate group-hover:text-primary">{project.name}</p>
          {project.isCremVerified && <Badge variant="success">Verified</Badge>}
        </div>
        <p className="text-xs text-secondary truncate mt-0.5">
          {project.locality}, {project.city}
        </p>
        <div className="flex items-center gap-2 mt-2">
          <Progress value={pct} className="h-1.5 flex-1" />
          <span className="text-[11px] text-label tabular-nums shrink-0 w-9 text-right">{pct}%</span>
        </div>
      </div>

      <div className="hidden sm:flex flex-col items-end gap-1 shrink-0 text-xs">
        <span className="text-dark font-medium tabular-nums">
          {project.totalUnits > 0 ? `${project.soldUnits}/${project.totalUnits}` : '—'}
        </span>
        <span className="flex items-center gap-2 text-label">
          <span className="inline-flex items-center gap-1">
            <Eye size={11} /> {project.stats.views.toLocaleString('en-IN')}
          </span>
          {project.rating.count > 0 && (
            <span className="inline-flex items-center gap-1">
              <Star size={11} className="text-star" /> {project.rating.average.toFixed(1)}
            </span>
          )}
        </span>
      </div>
    </Link>
  );
}
