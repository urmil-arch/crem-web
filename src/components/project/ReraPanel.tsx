import type { ApiProject, ReraStatus } from '../../services/projectsApi';

/**
 * RERA registration card for the "stone" page's Legal & verification section.
 *
 * This used to also render the approval-document list inline; the mockup
 * splits that into its own "Documents on file" card (see `DocumentsPanel.tsx`,
 * which now owns every document — RERA certificates, approvals, title docs,
 * site plan), so this component is RERA-status-only. The status→label/tone
 * mapping is unchanged from the previous version of this file.
 */

const STATUS_LABEL: Record<ReraStatus, string> = {
  REGISTERED: 'Registered',
  PENDING: 'Pending',
  EXPIRED: 'Expired',
  MISMATCH: 'Mismatch',
};

const STATUS_TONE: Record<ReraStatus, string> = {
  REGISTERED: 'border-success-border bg-success-bg text-success-text',
  PENDING: 'border-warn-border bg-warn-bg text-warn-text',
  EXPIRED: 'border-red-200 bg-red-50 text-red-700',
  MISMATCH: 'border-red-200 bg-red-50 text-red-700',
};

export function ReraPanel({
  rera,
  ownershipLabel,
  validTillLabel,
}: {
  rera: ApiProject['rera'];
  ownershipLabel: string | null;
  /** Pre-formatted by the caller so this stays free of date logic. */
  validTillLabel: string | null;
}) {
  return (
    <div className="border border-stone-border bg-stone-card p-7">
      <div className="flex items-start justify-between gap-5">
        <div>
          <div className="text-lg font-semibold text-stone-ink">RERA registration</div>
          <div className="text-sm text-stone-muted mt-0.5">Verified against the state RERA portal</div>
        </div>
        <span
          className={`px-3 py-1.5 border text-xs font-semibold uppercase tracking-wider ${STATUS_TONE[rera.status]}`}
        >
          {STATUS_LABEL[rera.status]}
        </span>
      </div>

      <div className="mt-5 flex flex-col">
        <div className="flex justify-between gap-5 py-3 border-t border-stone-hairline-soft text-[15px] text-stone-ink">
          <span className="text-stone-muted">Registration number</span>
          <span className="font-mono text-[13px] text-stone-faint">{rera.number ?? 'Not provided'}</span>
        </div>
        <div className="flex justify-between py-3 border-t border-stone-hairline-soft text-[15px] text-stone-ink">
          <span className="text-stone-muted">Valid till</span>
          <span className={validTillLabel ? '' : 'text-stone-faint'}>{validTillLabel ?? 'Not specified'}</span>
        </div>
        <div className="flex justify-between py-3 border-t border-b border-stone-hairline-soft text-[15px] text-stone-ink">
          <span className="text-stone-muted">Ownership type</span>
          <span>{ownershipLabel ?? 'Not specified'}</span>
        </div>
      </div>
    </div>
  );
}
