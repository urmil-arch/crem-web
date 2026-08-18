import type { ApiProject } from '../../services/projectsApi';

/**
 * "Documents on file" card for the "stone" page's Legal & verification
 * section — new alongside the 2026-08-11 rebuild. Extends what the previous
 * `ReraPanel` showed (RERA certificates + approval documents only) with the
 * two fields added to `ApiProject` this session: `titleDocuments` and
 * `sitePlan`. Each row is on-file/pending, matching the mockup's checkmark
 * vs. up-arrow icon and badge treatment.
 */

interface Row {
  name: string;
  meta: string;
  ok: boolean;
}

export function DocumentsPanel({ project }: { project: ApiProject }) {
  const rows: Row[] = [
    {
      name: 'RERA certificate',
      meta:
        project.rera.certificates.length > 0
          ? `${project.rera.certificates.length} file${project.rera.certificates.length === 1 ? '' : 's'}`
          : 'Awaiting upload',
      ok: project.rera.certificates.length > 0,
    },
    {
      name: 'Approval documents',
      meta:
        project.approvalDocuments.length > 0
          ? `${project.approvalDocuments.length} file${project.approvalDocuments.length === 1 ? '' : 's'}`
          : 'No files uploaded yet',
      ok: project.approvalDocuments.length > 0,
    },
    {
      name: 'Land title / ownership',
      meta:
        project.titleDocuments.length > 0
          ? `${project.titleDocuments.length} file${project.titleDocuments.length === 1 ? '' : 's'}`
          : 'No files uploaded yet',
      ok: project.titleDocuments.length > 0,
    },
    {
      name: 'Site / master plan',
      meta: project.sitePlan ? '1 file' : 'Awaiting upload',
      ok: Boolean(project.sitePlan),
    },
  ];

  return (
    <div className="border border-stone-border bg-stone-card p-7">
      <div className="text-lg font-semibold text-stone-ink">Documents on file</div>
      <div className="text-sm text-stone-muted mt-0.5">Checked by CREM before the listing goes live</div>
      <div className="mt-5 flex flex-col">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center gap-3.5 py-3.5 border-t border-stone-hairline-soft">
            <div
              className={`w-[34px] h-[34px] shrink-0 flex items-center justify-center text-sm border ${
                row.ok
                  ? 'bg-success-bg border-success-border text-success-text'
                  : 'bg-stone-plate border-stone-border text-stone-faint'
              }`}
            >
              {row.ok ? '✓' : '↑'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] text-stone-ink">{row.name}</div>
              <div className="text-[13px] text-stone-faint mt-0.5">{row.meta}</div>
            </div>
            <div
              className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider border ${
                row.ok
                  ? 'border-success-border bg-success-bg text-success-text'
                  : 'border-warn-border bg-warn-bg text-warn-text'
              }`}
            >
              {row.ok ? 'On file' : 'Pending'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
