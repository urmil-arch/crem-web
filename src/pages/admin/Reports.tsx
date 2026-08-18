import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Search, Plus, Loader2, MoreVertical, Pencil, CheckCircle2, RotateCcw, Trash2, ImageOff, ExternalLink,
} from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { formatRelativeTime } from '../../lib/format';
import { ApiError } from '../../lib/api';
import {
  listReports, publishReport, unpublishReport, deleteReport,
  REPORT_STATUS_LABELS, type ApiReportSummary, type ReportStatus,
} from '../../services/reportsApi';

/**
 * Admin report list — mirrors `Projects.tsx`'s table/row-menu structure.
 *
 * Unlike `Projects.tsx` (fetch-all, filter in memory), this uses real
 * server-side filtering: `listReports` already supports `status`/`search`,
 * so there is no reason to fetch everything and filter client-side.
 */

const STATUS_FILTERS = ['All', 'Draft', 'Published'] as const;
const STATUS_FOR_FILTER: Record<typeof STATUS_FILTERS[number], ReportStatus | undefined> = {
  All: undefined,
  Draft: 'DRAFT',
  Published: 'PUBLISHED',
};

const STATUS_BADGE: Record<ReportStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-700',
  PUBLISHED: 'bg-green/10 text-green',
};

function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

export function AdminReports() {
  const [status, setStatus] = useState<typeof STATUS_FILTERS[number]>('All');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [reports, setReports] = useState<ApiReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await listReports({ status: STATUS_FOR_FILTER[status], search: debouncedQuery, limit: 100 });
      setReports(data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load reports');
    } finally {
      setLoading(false);
    }
  }, [status, debouncedQuery]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!openMenuId) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenuId(null);
    }
    function handleScroll() {
      setOpenMenuId(null);
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [openMenuId]);

  const replaceRow = (updated: ApiReportSummary) =>
    setReports((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));

  async function togglePublish(r: ApiReportSummary) {
    setOpenMenuId(null);
    try {
      const updated = r.status === 'PUBLISHED' ? await unpublishReport(r._id) : await publishReport(r._id);
      replaceRow(updated);
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : "Could not update this report's status");
    }
  }

  async function removeReport(r: ApiReportSummary) {
    setOpenMenuId(null);
    if (!window.confirm(`Delete the report for "${r.projectSnapshot.name}" permanently? This cannot be undone.`)) return;

    const snapshot = reports;
    setReports((prev) => prev.filter((x) => x._id !== r._id));
    try {
      await deleteReport(r._id);
    } catch (err) {
      setReports(snapshot);
      window.alert(err instanceof ApiError ? err.message : 'Could not delete this report');
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Reports</h1>
          <p className="text-sm text-secondary mt-2">
            {loading ? 'Loading…' : `${reports.length} report${reports.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <Link
          to="/admin/reports/new"
          className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-full bg-dark text-white hover:bg-dark/90 transition shrink-0"
        >
          <Plus size={16} /> New report
        </Link>
      </Reveal>

      <Reveal delay={0.05} className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
        <div className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 flex-1">
          <Search size={16} className="text-label shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project, locality, or city"
            className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
          />
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option}
              onClick={() => setStatus(option)}
              className={`text-sm font-medium px-3.5 py-2 rounded-full border transition whitespace-nowrap ${
                status === option ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="rounded-[28px] border border-black/[0.06] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-label uppercase text-xs">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Builder</th>
                <th className="px-5 py-3">Score</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Updated</th>
                <th className="px-5 py-3">Published</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r._id} className="border-t border-black/[0.06] hover:bg-black/[0.02]">
                  <td className="px-5 py-3">
                    <Link to={`/admin/reports/${r._id}`} className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
                        {r.projectSnapshot.heroImageUrl ? (
                          <img src={r.projectSnapshot.heroImageUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <ImageOff size={14} className="text-label" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-dark truncate">{r.projectSnapshot.name}</p>
                        <p className="text-xs text-label truncate">{r.projectSnapshot.locality}, {r.projectSnapshot.city}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-secondary">{r.projectSnapshot.builderName}</td>
                  <td className="px-5 py-3 text-secondary">{r.overallScore.toFixed(1)}/10</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-medium rounded-full px-3 py-1 ${STATUS_BADGE[r.status]}`}>
                      {REPORT_STATUS_LABELS[r.status]}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-secondary whitespace-nowrap">{formatRelativeTime(r.updatedAt)}</td>
                  <td className="px-5 py-3 text-secondary whitespace-nowrap">{formatDate(r.publishedAt)}</td>
                  <td className="px-5 py-3 text-right relative">
                    {/* Publishing a finished draft is the highest-frequency action, same reasoning as Projects.tsx's inline approve/reject. */}
                    {r.status === 'DRAFT' && (
                      <button
                        onClick={() => void togglePublish(r)}
                        title="Publish"
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center text-green hover:bg-green/10 mr-1 align-middle"
                      >
                        <CheckCircle2 size={15} />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        if (openMenuId === r._id) {
                          setOpenMenuId(null);
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        setMenuPos({ top: rect.bottom + 6, left: rect.right - 176 });
                        setOpenMenuId(r._id);
                      }}
                      aria-label="Row actions"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark align-middle"
                    >
                      <MoreVertical size={16} />
                    </button>
                    {openMenuId === r._id && menuPos && createPortal(
                      <div
                        ref={menuRef}
                        style={{ top: menuPos.top, left: menuPos.left }}
                        className="fixed z-50 w-44 rounded-xl border border-black/[0.06] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.1)] py-1.5 text-left"
                      >
                        <Link
                          to={`/admin/reports/${r._id}`}
                          onClick={() => setOpenMenuId(null)}
                          className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03]"
                        >
                          <Pencil size={14} /> Edit
                        </Link>
                        <Link
                          to={`/projects/${r.projectSnapshot.slug || r.projectId}`}
                          onClick={() => setOpenMenuId(null)}
                          className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03]"
                        >
                          <ExternalLink size={14} /> View project
                        </Link>
                        {r.status === 'PUBLISHED' && (
                          <button
                            onClick={() => void togglePublish(r)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03] w-full"
                          >
                            <RotateCcw size={14} /> Unpublish
                          </button>
                        )}
                        <button
                          onClick={() => void removeReport(r)}
                          className="flex items-center gap-2 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 w-full"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>,
                      document.body,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {loading && (
            <div className="flex items-center gap-2 text-secondary text-sm p-5">
              <Loader2 size={15} className="animate-spin" /> Loading reports…
            </div>
          )}
          {!loading && loadError && (
            <div className="p-5 text-sm">
              <p className="text-red-600">{loadError}</p>
              <button onClick={() => void load()} className="mt-2 text-primary font-medium">Try again</button>
            </div>
          )}
          {!loading && !loadError && reports.length === 0 && (
            <p className="text-secondary text-sm p-5">
              {status === 'All' && !debouncedQuery ? 'No reports yet. Create the first one.' : 'No reports match your filters.'}
            </p>
          )}
        </div>
      </Reveal>
    </div>
  );
}
