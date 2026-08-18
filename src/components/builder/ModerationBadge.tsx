import { Clock, CheckCircle2, XCircle, FileEdit, Archive } from 'lucide-react';

import { cn } from '../../lib/utils';
import type { ApiProject } from '../../services/projectsApi';

/**
 * A listing's state as one pill. Archived wins over moderation status — an
 * archived-but-approved listing is not live, and saying "Live" there would be
 * a lie the builder acts on.
 */
export function ModerationBadge({ project, className }: { project: ApiProject; className?: string }) {
  const base = 'inline-flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-1 whitespace-nowrap';

  if (project.listingStatus === 'ARCHIVED') {
    return (
      <span className={cn(base, 'bg-black/[0.06] text-secondary', className)}>
        <Archive size={11} /> Archived
      </span>
    );
  }

  switch (project.moderationStatus) {
    case 'PENDING_REVIEW':
      return (
        <span className={cn(base, 'bg-amber-50 text-amber-800', className)}>
          <Clock size={11} /> In review
        </span>
      );
    case 'REJECTED':
      return (
        <span className={cn(base, 'bg-red-50 text-red-700', className)}>
          <XCircle size={11} /> Rejected
        </span>
      );
    case 'APPROVED':
      return (
        <span className={cn(base, 'bg-green/10 text-green', className)}>
          <CheckCircle2 size={11} /> Live
        </span>
      );
    default:
      return (
        <span className={cn(base, 'bg-black/[0.05] text-secondary', className)}>
          <FileEdit size={11} /> Draft
        </span>
      );
  }
}
