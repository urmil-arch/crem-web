import { Link } from 'react-router-dom';
import { Star, MapPin } from 'lucide-react';
import { Card } from './ui/Card';
import type { Project } from '../types';

const BADGE_STYLES: Record<string, string> = {
  'Most Loved': 'bg-star/15 text-star',
  'Highly Viewed': 'bg-primary/10 text-primary',
  'New Launch': 'bg-green/10 text-green',
};

export function ProjectCard({ project, to }: { project: Project; to: string }) {
  return (
    <Link to={to} className="group block h-full">
      <Card className="h-full overflow-hidden transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_rgba(0,0,0,0.1)] flex flex-col md:flex-row">
        <div
          className="h-44 md:h-auto md:w-2/5 md:shrink-0 relative bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.55)), url(${project.images[0]})`,
            backgroundColor: project.accentColor,
          }}
        >
          {project.badge && (
            <span
              className={`absolute top-3 left-3 text-xs font-medium rounded-full px-3 py-1 backdrop-blur-sm ${BADGE_STYLES[project.badge] ?? 'bg-white/20 text-white'}`}
            >
              {project.badge}
            </span>
          )}
          <span className="absolute bottom-3 right-3 text-xs font-medium text-white/90 bg-black/25 backdrop-blur-sm rounded-full px-3 py-1">
            {project.status}
          </span>
        </div>
        <div className="p-5 flex-1 flex flex-col md:justify-between">
          <div>
            <h3 className="font-semibold text-dark tracking-heading">{project.name}</h3>
            <p className="text-sm text-secondary flex items-center gap-1 mt-1">
              <MapPin size={13} />
              {project.locality}, {project.city}
            </p>
            <div className="flex items-center gap-1 text-sm mt-2.5">
              <Star size={14} className="text-star" fill="currentColor" />
              <span className="text-dark font-medium">{project.rating}</span>
              <span className="text-label">({project.ratingCount})</span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-black/[0.06] flex items-center justify-between">
            <span className="font-semibold text-dark">{project.price}</span>
            <span className="text-xs text-secondary">{project.bhk}</span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
