import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  to?: string;
  linkLabel?: string;
  children?: ReactNode;
}

export function PanelHeader({ title, subtitle, to, linkLabel = 'View all', children }: PanelHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 mb-5">
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-dark">{title}</h3>
        {subtitle && <p className="text-xs text-secondary mt-0.5">{subtitle}</p>}
      </div>
      {children}
      {to && (
        <Link
          to={to}
          className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 shrink-0 mt-0.5"
        >
          {linkLabel} <ArrowUpRight size={12} />
        </Link>
      )}
    </div>
  );
}
