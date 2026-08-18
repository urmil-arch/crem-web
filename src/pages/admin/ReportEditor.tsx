import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImageOff, Loader2, Smartphone } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Card } from '../../components/ui/Card';
import { PhoneFrame } from '../../components/ui/PhoneFrame';
import { ReportForm } from '../../components/report/ReportForm';
import { MobileReportPreview } from '../../components/report/MobileReportPreview';
import { ProjectPicker } from '../../components/report/ProjectPicker';
import { useReportForm, toPayload } from '../../components/report/useReportForm';
import { ApiError } from '../../lib/api';
import type { ApiProject } from '../../services/projectsApi';
import {
  getReport, createReport, updateReport, publishReport, unpublishReport, deleteReport,
  snapshotFromProject, REPORT_STATUS_LABELS,
  type ApiReport, type ReportStatus,
} from '../../services/reportsApi';

/**
 * One component for both `/admin/reports/new` and `/admin/reports/:reportId`
 * — it loads the report when an id is present, so the create and edit forms
 * cannot drift apart (same reasoning as the builder listing form).
 *
 * The project binding is immutable after creation (see `reportsApi.ts`), so
 * this only ever shows the search picker in create mode; once a report
 * exists, the property section is a read-only snapshot card.
 */

const STATUS_BADGE: Record<ReportStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-700',
  PUBLISHED: 'bg-green/10 text-green',
};

export function AdminReportEditor() {
  const { reportId } = useParams<{ reportId?: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(reportId);

  const [existing, setExisting] = useState<ApiReport | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');

  const { form, set, reset, isValid } = useReportForm();
  const [projectQuery, setProjectQuery] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    if (!reportId) return;
    setLoading(true);
    setLoadError('');
    try {
      const report = await getReport(reportId);
      setExisting(report);
      reset(report);
      setProjectQuery(report.projectSnapshot.name);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load this report');
    } finally {
      setLoading(false);
    }
  }, [reportId, reset]);

  useEffect(() => { void load(); }, [load]);

  function selectProject(project: ApiProject) {
    set('projectId', project._id);
    set('projectSnapshot', snapshotFromProject(project));
    setProjectQuery(project.name);
  }

  async function save() {
    if (!isValid || saving) return;
    setSaveError('');
    try {
      setSaving(true);
      const payload = toPayload(form);

      if (existing) {
        // projectId/projectSnapshot are create-only — the binding is immutable.
        const { projectId: _projectId, projectSnapshot: _projectSnapshot, ...editable } = payload;
        const updated = await updateReport(existing._id, editable);
        setExisting(updated);
        reset(updated);
      } else {
        const created = await createReport(payload);
        // replace, not push: back must not land on an empty create form that would resubmit.
        navigate(`/admin/reports/${created._id}`, { replace: true });
      }
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Could not save this report');
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish() {
    if (!existing || publishing) return;
    setSaveError('');
    try {
      setPublishing(true);
      const updated = existing.status === 'PUBLISHED'
        ? await unpublishReport(existing._id)
        : await publishReport(existing._id);
      setExisting(updated);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Could not update this report's status");
    } finally {
      setPublishing(false);
    }
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm(`Delete the report for "${existing.projectSnapshot.name}" permanently? This cannot be undone.`)) return;
    try {
      await deleteReport(existing._id);
      navigate('/admin/reports', { replace: true });
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not delete this report');
    }
  }

  const projectLinkPath = existing ? `/projects/${existing.projectSnapshot.slug || existing.projectId}` : '#';

  return (
    <div className="pb-8">
      <Reveal className="mb-6">
        <Link to="/admin/reports" className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-dark mb-4">
          <ArrowLeft size={15} /> Back to reports
        </Link>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-4xl font-bold tracking-tight text-dark">
            {existing ? existing.projectSnapshot.name : 'New report'}
          </h1>
          {existing && (
            <span className={`text-xs font-medium rounded-full px-3 py-1 ${STATUS_BADGE[existing.status]}`}>
              {REPORT_STATUS_LABELS[existing.status]}
            </span>
          )}
          <button
            onClick={() => setShowPreview((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-1.5 rounded-full border transition ml-auto ${
              showPreview ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
            }`}
          >
            <Smartphone size={14} /> {showPreview ? 'Hide mobile preview' : 'Preview on mobile'}
          </button>
        </div>
      </Reveal>

      {loading && (
        <div className="flex items-center gap-2 text-secondary text-sm py-16">
          <Loader2 size={16} className="animate-spin" /> Loading report…
        </div>
      )}

      {!loading && loadError && <p className="text-sm text-red-600">{loadError}</p>}

      {!loading && !loadError && (
        <>
          <Reveal delay={0.05}>
            <Card className="p-6 mb-6 max-w-xl">
              <p className="text-sm font-semibold text-dark mb-3">Property</p>
              {existing ? (
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
                    {existing.projectSnapshot.heroImageUrl ? (
                      <img src={existing.projectSnapshot.heroImageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ImageOff size={18} className="text-label" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-dark truncate">{existing.projectSnapshot.name}</p>
                    <p className="text-xs text-secondary truncate">
                      {existing.projectSnapshot.locality}, {existing.projectSnapshot.city} · {existing.projectSnapshot.builderName}
                    </p>
                    <Link to={projectLinkPath} className="text-xs text-primary hover:underline">View project</Link>
                  </div>
                </div>
              ) : (
                <ProjectPicker
                  query={projectQuery}
                  onQueryChange={setProjectQuery}
                  selected={form.projectSnapshot}
                  onSelect={selectProject}
                />
              )}
            </Card>
          </Reveal>

          <div className="flex items-start gap-6">
            <Reveal delay={0.1} className="flex-1 min-w-0">
              <Card className="p-6 mb-6">
                <ReportForm form={form} set={set} />

                {saveError && <p className="text-sm text-red-600 mt-4 mb-2">{saveError}</p>}

                <div className="flex items-center gap-2 pt-4 flex-wrap">
                  <button
                    onClick={() => void save()}
                    disabled={!isValid || saving}
                    className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
                  >
                    {saving ? 'Saving…' : existing ? 'Save changes' : 'Create report'}
                  </button>

                  {existing && (
                    <button
                      onClick={() => void togglePublish()}
                      disabled={publishing}
                      className="text-sm font-medium px-4 py-2 rounded-full border border-black/10 text-dark hover:bg-black/[0.03] disabled:opacity-40 transition"
                    >
                      {publishing ? 'Working…' : existing.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                    </button>
                  )}

                  {existing && (
                    <button
                      onClick={() => void remove()}
                      className="text-sm font-medium px-4 py-2 rounded-full text-red-600 hover:bg-red-50 transition ml-auto"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </Card>
            </Reveal>

            {showPreview && (
              <Reveal delay={0.05} className="shrink-0 sticky top-6 hidden lg:block">
                <p className="text-xs font-medium text-label uppercase tracking-wide text-center mb-3">Mobile preview</p>
                <PhoneFrame>
                  <MobileReportPreview form={form} />
                </PhoneFrame>
              </Reveal>
            )}
          </div>
        </>
      )}
    </div>
  );
}
