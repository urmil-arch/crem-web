import type { ApiProject } from '../../services/projectsApi';

/**
 * "Listing completeness" meter for the "stone" page's Contact section.
 *
 * IMPORTANT: this is a client-computed heuristic, not a server-provided
 * score. There is no backend field or endpoint behind this — it is a fixed
 * checklist of fields that are commonly missing on a fresh listing, weighted
 * equally, evaluated locally from whatever `ApiProject` the page already has
 * in hand. A future reader must not assume this number is authoritative or
 * that it is persisted/queryable anywhere; it recomputes on every render from
 * the same project object this page already fetched.
 */

interface ChecklistItem {
  label: string;
  missingLabel: string;
  present: boolean;
}

function buildChecklist(project: ApiProject): ChecklistItem[] {
  return [
    { label: 'RERA number', missingLabel: 'RERA number not provided', present: Boolean(project.rera.number) },
    {
      label: 'Title or approval documents',
      missingLabel: 'Title documents not uploaded',
      present: project.titleDocuments.length > 0 || project.approvalDocuments.length > 0,
    },
    { label: 'At least one photo', missingLabel: 'No photos uploaded', present: project.images.length > 0 },
    {
      label: 'Possession date',
      missingLabel: 'Possession date not set',
      present: Boolean(project.possessionDate),
    },
    {
      label: 'Contact information',
      missingLabel: 'Contact phone or email missing',
      present: Boolean(project.contactPhone || project.contactEmail),
    },
    {
      label: 'Video walkthrough',
      missingLabel: 'Video walkthrough missing',
      present: Boolean(project.videoWalkthroughUrl),
    },
  ];
}

export function ListingCompletenessCard({ project }: { project: ApiProject }) {
  const checklist = buildChecklist(project);
  const missing = checklist.filter((item) => !item.present);
  const percent = Math.round(((checklist.length - missing.length) / checklist.length) * 100);

  return (
    <div className="border border-stone-border bg-stone-card p-[26px]">
      <div className="text-base font-semibold text-stone-ink mb-3.5">Listing completeness</div>
      <div className="flex items-baseline gap-2.5">
        <div className="font-mono text-[30px] font-semibold text-accent-blue">{percent}%</div>
        <div className="text-[13px] text-stone-faint">
          {missing.length > 0 ? `${missing.length} item${missing.length === 1 ? '' : 's'} pending` : 'All set'}
        </div>
      </div>
      <div className="mt-3.5 h-1.5 bg-stone-hairline-soft">
        <div className="h-1.5 bg-accent-blue" style={{ width: `${percent}%` }} />
      </div>
      {missing.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 text-[13px] text-stone-muted">
          {missing.slice(0, 3).map((item) => (
            <div key={item.label}>&middot; {item.missingLabel}</div>
          ))}
        </div>
      )}
    </div>
  );
}
