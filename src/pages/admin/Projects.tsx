import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Search, ShieldCheck, ShieldAlert, MoreVertical, Pencil, Ban, Trash2,
  RotateCcw, Plus, Loader2, Check, XCircle,
} from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Modal } from '../../components/ui/Modal';
import { formatLakhsCrore } from '../../lib/format';
import { ApiError } from '../../lib/api';
import { ProjectForm } from '../../components/project/ProjectForm';
import { useProjectForm, toPayload, bhkLabelFor, floorPlanImagesFromProject } from '../../components/project/useProjectForm';
import {
  listProjects, createProject, updateProject, archiveProject, restoreProject,
  deleteProject as apiDeleteProject, moderateProject,
  displayProjectStatus,
  type ApiProject, type ProjectDocument,
} from '../../services/projectsApi';

/**
 * Admin project management — fully backed by the catalog service.
 *
 * Everything crossing the wire is numeric. The form collects prices in lakhs
 * because that is how Indian listings are written; `toPayload` converts at the
 * boundary and the database never sees lakhs.
 *
 * The form itself is shared with the builder dashboard (`ProjectForm`), with
 * `variant` controlling the two genuine differences: only an admin can
 * attribute a listing to a builder or leave internal review notes.
 */

const STATUS_FILTERS = ['All', 'Pending review', 'New Launch', 'Under Construction', 'Ready to Move'] as const;
const LAKH = 100_000;

const formatPriceRange = (p: ApiProject['price']): string => {
  if (!p || (p.min == null && p.max == null)) return '—';
  const fmt = (rupees: number) => formatLakhsCrore(String(rupees / LAKH)) ?? '—';
  if (p.min != null && p.max != null && p.min !== p.max) return `${fmt(p.min)} – ${fmt(p.max)}`;
  return fmt((p.min ?? p.max) as number);
};

export function AdminProjects() {
  const [status, setStatus] = useState<typeof STATUS_FILTERS[number]>('All');
  const [query, setQuery] = useState('');

  const [projects, setProjects] = useState<ApiProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ApiProject | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [images, setImages] = useState<ApiProject['images']>([]);
  const [reraCertificates, setReraCertificates] = useState<ApiProject['rera']['certificates']>([]);
  const [approvalDocuments, setApprovalDocuments] = useState<ApiProject['approvalDocuments']>([]);
  const [titleDocuments, setTitleDocuments] = useState<ApiProject['titleDocuments']>([]);
  const [sitePlan, setSitePlan] = useState<ApiProject['sitePlan']>(null);
  const [brochure, setBrochure] = useState<ApiProject['brochure']>(null);
  const [floorPlanImages, setFloorPlanImages] = useState<Record<string, ProjectDocument | null>>({});

  const { form, set, reset, isValid } = useProjectForm();

  // A company, a builder login, and an exact map pin are all required here,
  // unlike the builder dashboard's own use of this same hook — a builder
  // can't attribute a listing to anyone but themselves, and the pin is
  // optional for them. Checked at this call site rather than inside
  // `isValid` itself so the shared hook stays correct for both callers.
  const canSave =
    isValid && form.companyId.trim() !== '' && form.builderId.trim() !== '' &&
    form.lat.trim() !== '' && form.lng.trim() !== '';

  const load = useCallback(async () => {
    setLoadError('');
    try {
      // The admin token widens this to include drafts and rejected projects;
      // the same endpoint returns only APPROVED + ACTIVE to a buyer.
      const { data } = await listProjects({ limit: 100 });
      setProjects(data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!openMenuId) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenuId(null);
    }
    // A fixed-position menu's coordinates go stale the moment the page
    // scrolls, so close rather than let it drift away from its trigger.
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

  const pendingCount = projects.filter((p) => p.moderationStatus === 'PENDING_REVIEW').length;

  const filtered = useMemo(
    () =>
      projects
        .filter((p) =>
          status === 'All'
            ? true
            : status === 'Pending review'
              ? p.moderationStatus === 'PENDING_REVIEW'
              : displayProjectStatus(p) === status,
        )
        .filter((p) => {
          if (!query) return true;
          const q = query.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.builderName.toLowerCase().includes(q) ||
            p.city.toLowerCase().includes(q)
          );
        }),
    [projects, status, query],
  );

  const replaceRow = (updated: ApiProject) =>
    setProjects((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));

  async function toggleArchived(p: ApiProject) {
    setOpenMenuId(null);
    const archived = p.listingStatus === 'ARCHIVED';

    // Optimistic: the row updates immediately and reverts if the call fails.
    setProjects((prev) =>
      prev.map((x) => (x._id === p._id ? { ...x, listingStatus: archived ? 'ACTIVE' : 'ARCHIVED' } : x)),
    );

    try {
      if (archived) await restoreProject(p._id);
      else await archiveProject(p._id);
    } catch {
      setProjects((prev) => prev.map((x) => (x._id === p._id ? { ...x, listingStatus: p.listingStatus } : x)));
    }
  }

  async function moderate(p: ApiProject, approve: boolean) {
    setOpenMenuId(null);

    let notes: string | undefined;
    if (!approve) {
      // A rejection the builder cannot act on is worse than no rejection.
      const reason = window.prompt(`Why is "${p.name}" being rejected?`);
      if (!reason?.trim()) return;
      notes = reason.trim();
    }

    try {
      const updated = await moderateProject(p._id, approve ? 'APPROVED' : 'REJECTED', notes);
      replaceRow(updated);
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not update the listing');
    }
  }

  async function removeProject(p: ApiProject) {
    setOpenMenuId(null);
    if (!window.confirm(`Delete "${p.name}" permanently? This cannot be undone.`)) return;

    const snapshot = projects;
    setProjects((prev) => prev.filter((x) => x._id !== p._id));

    try {
      await apiDeleteProject(p._id);
    } catch {
      setProjects(snapshot);
    }
  }

  function openCreate() {
    setEditing(null);
    reset();
    setImages([]);
    setReraCertificates([]);
    setApprovalDocuments([]);
    setTitleDocuments([]);
    setSitePlan(null);
    setBrochure(null);
    setFloorPlanImages({});
    setSaveError('');
    setFormOpen(true);
  }

  function openEdit(p: ApiProject) {
    setOpenMenuId(null);
    setEditing(p);
    reset(p);
    setImages(p.images ?? []);
    setReraCertificates(p.rera?.certificates ?? []);
    setApprovalDocuments(p.approvalDocuments ?? []);
    setTitleDocuments(p.titleDocuments ?? []);
    setSitePlan(p.sitePlan ?? null);
    setBrochure(p.brochure ?? null);
    setFloorPlanImages(floorPlanImagesFromProject(p));
    setSaveError('');
    setFormOpen(true);
  }

  async function save() {
    if (!canSave || saving) return;
    setSaveError('');

    try {
      setSaving(true);
      const payload = toPayload(form);

      if (editing) {
        const updated = await updateProject(editing._id, payload);
        replaceRow(updated);
        setFormOpen(false);
      } else {
        const created = await createProject(payload);
        setProjects((prev) => [created, ...prev]);
        // Stay open on create so media can be added — the uploaders need a
        // project id, which only exists now.
        setEditing(created);
        setImages(created.images ?? []);
        setReraCertificates(created.rera?.certificates ?? []);
        setApprovalDocuments(created.approvalDocuments ?? []);
        setTitleDocuments(created.titleDocuments ?? []);
        setSitePlan(created.sitePlan ?? null);
        setBrochure(created.brochure ?? null);
        setFloorPlanImages(floorPlanImagesFromProject(created));
      }
    } catch (err) {
      // The backend's validation message names the offending field, which is
      // more useful than anything generic.
      setSaveError(err instanceof ApiError ? err.message : 'Could not save the project');
    } finally {
      setSaving(false);
    }
  }

  function handleImagesChange(next: ApiProject['images']) {
    setImages(next);
    if (editing) replaceRow({ ...editing, images: next });
  }

  function handleReraCertificatesChange(next: ApiProject['rera']['certificates']) {
    setReraCertificates(next);
    if (editing) replaceRow({ ...editing, rera: { ...editing.rera, certificates: next } });
  }

  function handleApprovalDocumentsChange(next: ApiProject['approvalDocuments']) {
    setApprovalDocuments(next);
    if (editing) replaceRow({ ...editing, approvalDocuments: next });
  }

  function handleTitleDocumentsChange(next: ApiProject['titleDocuments']) {
    setTitleDocuments(next);
    if (editing) replaceRow({ ...editing, titleDocuments: next });
  }

  function handleSitePlanChange(next: ApiProject['sitePlan']) {
    setSitePlan(next);
    if (editing) replaceRow({ ...editing, sitePlan: next });
  }

  function handleBrochureChange(next: ApiProject['brochure']) {
    setBrochure(next);
    if (editing) replaceRow({ ...editing, brochure: next });
  }

  /**
   * Unlike the other media handlers above, a floor plan lives inside
   * `unitTypes[]` keyed by `bhk`, not a top-level field — updating the row
   * means rewriting the one matching entry, same targeting-by-business-key
   * shape the backend uses server-side.
   */
  function handleFloorPlanImageChange(label: string, doc: ProjectDocument | null) {
    setFloorPlanImages((prev) => ({ ...prev, [label]: doc }));
    if (editing) {
      replaceRow({
        ...editing,
        unitTypes: editing.unitTypes.map((ut) => (bhkLabelFor(ut.bhk) === label ? { ...ut, floorPlanImage: doc } : ut)),
      });
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Projects</h1>
          <p className="text-sm text-secondary mt-2">
            {loading
              ? 'Loading…'
              : `${projects.length} listings across all builders${pendingCount ? ` · ${pendingCount} awaiting review` : ''}`}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-full bg-dark text-white hover:bg-dark/90 transition shrink-0"
        >
          <Plus size={16} /> Add project
        </button>
      </Reveal>

      <Reveal delay={0.05} className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
        <div className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 flex-1">
          <Search size={16} className="text-label shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project, builder, or city"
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
              {option === 'Pending review' && pendingCount > 0 && (
                <span className="ml-1.5 text-xs opacity-70">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="rounded-[28px] border border-black/[0.06] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-label uppercase text-xs">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Builder</th>
                <th className="px-5 py-3">City</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">RERA</th>
                <th className="px-5 py-3">Sold</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((project) => {
                // Guard the divide: a project with no units would render NaN%.
                const pct = project.totalUnits > 0
                  ? Math.round((project.soldUnits / project.totalUnits) * 100)
                  : 0;
                const isArchived = project.listingStatus === 'ARCHIVED';
                const isPending = project.moderationStatus === 'PENDING_REVIEW';
                const isRejected = project.moderationStatus === 'REJECTED';

                return (
                  <tr
                    key={project._id}
                    className={`border-t border-black/[0.06] hover:bg-black/[0.02] ${isArchived ? 'opacity-50' : ''}`}
                  >
                    <td className="px-5 py-3 font-medium text-dark">{project.name}</td>
                    <td className="px-5 py-3 text-secondary">{project.builderName}</td>
                    <td className="px-5 py-3 text-secondary">{project.city}</td>
                    <td className="px-5 py-3">
                      {isArchived ? (
                        <span className="text-xs font-medium rounded-full px-3 py-1 bg-black/[0.06] text-secondary">Archived</span>
                      ) : isPending ? (
                        <span className="text-xs font-medium rounded-full px-3 py-1 bg-amber-50 text-amber-700">In review</span>
                      ) : isRejected ? (
                        <span className="text-xs font-medium rounded-full px-3 py-1 bg-red-50 text-red-700">Rejected</span>
                      ) : (
                        <span className="text-xs font-medium rounded-full px-3 py-1 bg-black/[0.05] text-dark">
                          {displayProjectStatus(project)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {project.rera.status === 'REGISTERED' ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green">
                          <ShieldCheck size={13} /> Registered
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-secondary">
                          <ShieldAlert size={13} /> {project.rera.status === 'PENDING' ? 'Pending' : project.rera.status}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 w-28">
                        <div className="h-1.5 flex-1 rounded-full bg-black/[0.06] overflow-hidden">
                          <div className="h-full bg-dark rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-secondary shrink-0">{pct}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-secondary whitespace-nowrap">{formatPriceRange(project.price)}</td>
                    <td className="px-5 py-3 text-right relative">
                      {/* Approve/reject sit inline rather than in the menu:
                          clearing the review queue is the highest-frequency
                          admin action and should not need two clicks. */}
                      {isPending && (
                        <span className="inline-flex gap-1 mr-1 align-middle">
                          <button
                            onClick={() => void moderate(project, true)}
                            title="Approve"
                            className="w-7 h-7 rounded-full flex items-center justify-center text-green hover:bg-green/10"
                          >
                            <Check size={15} />
                          </button>
                          <button
                            onClick={() => void moderate(project, false)}
                            title="Reject"
                            className="w-7 h-7 rounded-full flex items-center justify-center text-red-600 hover:bg-red-50"
                          >
                            <XCircle size={15} />
                          </button>
                        </span>
                      )}
                      <button
                        onClick={(e) => {
                          if (openMenuId === project._id) {
                            setOpenMenuId(null);
                            return;
                          }
                          // Fixed positioning (below) is what lets this menu
                          // escape the table wrapper's `overflow-hidden`
                          // (needed for its rounded corners) — measured from
                          // the trigger since a portal has no layout context
                          // of its own.
                          const rect = e.currentTarget.getBoundingClientRect();
                          setMenuPos({ top: rect.bottom + 6, left: rect.right - 176 });
                          setOpenMenuId(project._id);
                        }}
                        aria-label="Row actions"
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark align-middle"
                      >
                        <MoreVertical size={16} />
                      </button>
                      {openMenuId === project._id && menuPos && createPortal(
                        <div
                          ref={menuRef}
                          style={{ top: menuPos.top, left: menuPos.left }}
                          className="fixed z-50 w-44 rounded-xl border border-black/[0.06] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.1)] py-1.5 text-left"
                        >
                          <button
                            onClick={() => openEdit(project)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03] w-full"
                          >
                            <Pencil size={14} /> Edit
                          </button>
                          <Link
                            to={`/projects/${project.slug ?? project._id}`}
                            onClick={() => setOpenMenuId(null)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03]"
                          >
                            <Search size={14} /> View public page
                          </Link>
                          <button
                            onClick={() => void toggleArchived(project)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03] w-full"
                          >
                            {isArchived ? <RotateCcw size={14} /> : <Ban size={14} />}
                            {isArchived ? 'Restore' : 'Archive'}
                          </button>
                          <button
                            onClick={() => void removeProject(project)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 w-full"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>,
                        document.body,
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {loading && (
            <div className="flex items-center gap-2 text-secondary text-sm p-5">
              <Loader2 size={15} className="animate-spin" /> Loading projects…
            </div>
          )}
          {!loading && loadError && (
            <div className="p-5 text-sm">
              <p className="text-red-600">{loadError}</p>
              <button onClick={() => void load()} className="mt-2 text-primary font-medium">Try again</button>
            </div>
          )}
          {!loading && !loadError && filtered.length === 0 && (
            <p className="text-secondary text-sm p-5">
              {projects.length === 0 ? 'No projects yet. Add the first one.' : 'No projects match your filters.'}
            </p>
          )}
        </div>
      </Reveal>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add project'}
        xwide
        footer={
          <>
            {saveError && <p className="text-sm text-red-600 mr-auto">{saveError}</p>}
            <button
              onClick={() => setFormOpen(false)}
              className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark"
            >
              {editing ? 'Done' : 'Cancel'}
            </button>
            <button
              onClick={() => void save()}
              disabled={!canSave || saving}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add project'}
            </button>
          </>
        }
      >
        <ProjectForm
          form={form}
          set={set}
          variant="admin"
          projectId={editing?._id}
          images={images}
          onImagesChange={handleImagesChange}
          reraCertificates={reraCertificates}
          onReraCertificatesChange={handleReraCertificatesChange}
          approvalDocuments={approvalDocuments}
          onApprovalDocumentsChange={handleApprovalDocumentsChange}
          titleDocuments={titleDocuments}
          onTitleDocumentsChange={handleTitleDocumentsChange}
          sitePlan={sitePlan}
          onSitePlanChange={handleSitePlanChange}
          brochure={brochure}
          onBrochureChange={handleBrochureChange}
          floorPlanImages={floorPlanImages}
          onFloorPlanImageChange={handleFloorPlanImageChange}
        />
      </Modal>
    </div>
  );
}
