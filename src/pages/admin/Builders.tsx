import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  HardHat, Building, Search, Plus, Pencil, Trash2, Loader2, X, UserPlus, UserMinus, Check, Shield, Eye,
} from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { LabeledField, TextField, SelectField } from '../../components/ui/FormControls';
import { CompanyAutocomplete } from '../../components/project/CompanyAutocomplete';
import { RolePicker, RolesManager } from '../../components/team/RolesManager';
import { ApiError } from '../../lib/api';
import { getUser } from '../../services/auth';
import { listProjects, type ApiProject } from '../../services/projectsApi';
import {
  listBuilders, addBuilder, updateBuilderLogin, deleteBuilderLogin,
  approveBuilderLogin, rejectBuilderLogin, changeBuilderRole,
  listBuilderRoles, assignBuilderRole, updateBuilderRoleProjects, removeBuilderRole,
  BUILDER_STATUS_LABELS, BUILDER_ROLE_LABELS, type ApiBuilderLogin, type BuilderStatus, type AssignRoleInput,
} from '../../services/companiesApi';

const ID_PROOF_OPTIONS = [
  { value: '', label: 'Not on file' },
  { value: 'AADHAAR', label: 'Aadhaar' },
  { value: 'PAN', label: 'PAN' },
];

/**
 * Admin builder-LOGIN management — individual sign-ins, grouped by the
 * company each belongs to. The company record itself (moderation, RERA
 * status, trust score) lives on the separate Companies page.
 *
 * A login has its own status independent of its company's: joining an
 * already-active company still lands a login at PENDING_APPROVAL until its
 * owner — or an admin, here — approves it. So a login can be grouped under a
 * company well before it is actually one of its members; the status badge
 * and approve/decline actions below exist to make that distinction visible
 * instead of implying every listed login is already an active member.
 *
 * `?companyId=` (set by CompanyDetail's "View builders" link) pre-filters to
 * one company; clearing it shows every login on the platform.
 */

const EMPTY_LOGIN = {
  name: '', phone: '', email: '', designation: '', department: '', yearsOfExperience: '',
  idProofType: '', idProofNumber: '',
};

/** `idProofNumber` is deliberately never pre-filled — the server never echoes it back; see `ApiCompanyBuilder`. */
function loginFormFor(b: ApiBuilderLogin) {
  return {
    name: b.name ?? '', phone: b.phone, email: b.email ?? '',
    designation: b.designation ?? '', department: b.department ?? '',
    yearsOfExperience: b.yearsOfExperience != null ? String(b.yearsOfExperience) : '',
    idProofType: b.idProofType ?? '', idProofNumber: '',
  };
}

const STATUS_BADGE: Record<BuilderStatus, string> = {
  PENDING_APPROVAL: 'bg-star/15 text-star',
  ACTIVE: 'bg-green/10 text-green',
  SUSPENDED: 'bg-black/[0.06] text-secondary',
  REJECTED: 'bg-red-50 text-red-600',
};

function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : null;
}

/** Exact day/time, unlike {@link formatDate} — used for last login so "when did this builder last sign in" is answerable precisely, not just to the month. */
function formatDateTime(iso: string | null) {
  return iso
    ? new Date(iso).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
    })
    : null;
}

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div>
      <p className="text-xs text-label uppercase tracking-wide">{label}</p>
      <p className="text-sm text-dark mt-0.5 break-words">{value ?? '—'}</p>
    </div>
  );
}

export function AdminBuilders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const companyIdFilter = searchParams.get('companyId') ?? '';

  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');

  const [builders, setBuilders] = useState<ApiBuilderLogin[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [editingBuilder, setEditingBuilder] = useState<ApiBuilderLogin | null>(null);
  const [editForm, setEditForm] = useState(EMPTY_LOGIN);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [roleToggleBusy, setRoleToggleBusy] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ApiBuilderLogin | null>(null);

  const canManageRoles = Boolean(getUser()?.permissions?.includes('BUILDERS_MODERATE'));

  const [formOpen, setFormOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [loginForm, setLoginForm] = useState(EMPTY_LOGIN);
  const [pendingRoles, setPendingRoles] = useState<AssignRoleInput[]>([]);
  const [formProjects, setFormProjects] = useState<ApiProject[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  /** Set only for the specific "this phone already has a buyer account" 409 — see save(). */
  const [buyerConflict, setBuyerConflict] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const { data } = await listBuilders({
        limit: 200,
        search: search || undefined,
        companyId: companyIdFilter || undefined,
      });
      setBuilders(data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load builders');
    } finally {
      setLoading(false);
    }
  }, [search, companyIdFilter]);

  useEffect(() => { void load(); }, [load]);

  // Grouped by company, in first-seen order — the backend already sorts by
  // creation date, so this reads as "companies in the order their oldest
  // login joined" rather than an arbitrary re-sort here.
  const grouped = useMemo(() => {
    const byCompany = new Map<string, { companyName: string; logins: ApiBuilderLogin[] }>();
    for (const b of builders) {
      const entry = byCompany.get(b.company._id);
      if (entry) entry.logins.push(b);
      else byCompany.set(b.company._id, { companyName: b.company.name, logins: [b] });
    }
    return [...byCompany.values()];
  }, [builders]);

  const filteredCompanyName = companyIdFilter
    ? builders.find((b) => b.company._id === companyIdFilter)?.company.name
    : undefined;

  function clearCompanyFilter() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('companyId');
      return next;
    });
  }

  function openEdit(b: ApiBuilderLogin) {
    setEditingBuilder(b);
    setEditForm(loginFormFor(b));
    setEditError('');
  }

  const canSaveEdit = /^[6-9]\d{9}$/.test(editForm.phone.trim());

  async function saveEdit() {
    if (!editingBuilder || !canSaveEdit || editSaving) return;
    setEditError('');
    try {
      setEditSaving(true);
      const updated = await updateBuilderLogin(editingBuilder.company._id, editingBuilder._id, {
        name: editForm.name.trim() || undefined,
        phone: editForm.phone.trim(),
        email: editForm.email.trim() || undefined,
        designation: editForm.designation.trim() || undefined,
        department: editForm.department.trim() || undefined,
        yearsOfExperience: editForm.yearsOfExperience.trim() ? Number(editForm.yearsOfExperience) : undefined,
        idProofType: (editForm.idProofType || undefined) as 'AADHAAR' | 'PAN' | undefined,
        idProofNumber: editForm.idProofNumber.trim() || undefined,
      });
      setBuilders((prev) => prev.map((x) => (x._id === updated._id ? { ...x, ...updated } : x)));
      setEditingBuilder({ ...editingBuilder, ...updated });
      setEditForm((f) => ({ ...f, idProofNumber: '' }));
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'Could not update this builder login');
    } finally {
      setEditSaving(false);
    }
  }

  async function toggleOwner() {
    if (!editingBuilder || roleToggleBusy) return;
    const makingOwner = editingBuilder.builderRole === 'MEMBER';
    const message = makingOwner
      ? `Make ${editingBuilder.name ?? editingBuilder.phone} the Owner / Managing Director of ${editingBuilder.company.name}?`
      : `Remove Owner / Managing Director access from ${editingBuilder.name ?? editingBuilder.phone}?`;
    if (!window.confirm(message)) return;
    setRoleToggleBusy(true);
    setEditError('');
    try {
      const updated = await changeBuilderRole(editingBuilder._id, makingOwner ? 'OWNER' : 'MEMBER');
      setBuilders((prev) => prev.map((x) => (x._id === updated._id ? { ...x, ...updated } : x)));
      setEditingBuilder((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'Could not change this builder\'s role');
    } finally {
      setRoleToggleBusy(false);
    }
  }

  async function approve(b: ApiBuilderLogin) {
    if (actioningId) return;
    try {
      setActioningId(b._id);
      const updated = await approveBuilderLogin(b._id);
      setBuilders((prev) => prev.map((x) => (x._id === updated._id ? { ...x, ...updated } : x)));
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not approve this builder');
    } finally {
      setActioningId(null);
    }
  }

  async function reject(b: ApiBuilderLogin) {
    if (actioningId) return;
    if (!window.confirm(`Decline ${b.name ?? b.phone}'s request to join ${b.company.name}?`)) return;
    try {
      setActioningId(b._id);
      const updated = await rejectBuilderLogin(b._id);
      setBuilders((prev) => prev.map((x) => (x._id === updated._id ? { ...x, ...updated } : x)));
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not decline this builder');
    } finally {
      setActioningId(null);
    }
  }

  async function remove(b: ApiBuilderLogin) {
    if (!window.confirm(`Delete the login for "${b.name ?? b.phone}"? This cannot be undone.`)) return;
    try {
      setDeletingId(b._id);
      await deleteBuilderLogin(b.company._id, b._id);
      setBuilders((prev) => prev.filter((x) => x._id !== b._id));
      if (editingBuilder?._id === b._id) setEditingBuilder(null);
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not delete this builder login');
    } finally {
      setDeletingId(null);
    }
  }

  function openForm() {
    setCompanyName('');
    setCompanyId('');
    setLoginForm(EMPTY_LOGIN);
    setPendingRoles([]);
    setFormProjects([]);
    setSaveError('');
    setFormOpen(true);
  }

  const canSave = Boolean(companyId) && /^[6-9]\d{9}$/.test(loginForm.phone.trim()) && loginForm.email.trim().length > 0;

  /** Loads once a company is chosen, so the pending-roles picker can offer that company's projects. */
  async function onCompanySelected(id: string, name: string) {
    setCompanyName(name);
    setCompanyId(id);
    setPendingRoles([]);
    try {
      const { data } = await listProjects({ limit: 100 });
      setFormProjects(data.filter((p) => p.companyId === id));
    } catch {
      setFormProjects([]);
    }
  }

  /** The builder doesn't exist yet, so this just queues the role — `save()` creates them all once the login is created. */
  async function addPendingRole(input: AssignRoleInput): Promise<boolean> {
    if (input.roleKey !== 'OTHER' && pendingRoles.some((r) => r.roleKey === input.roleKey)) {
      window.alert('That role is already queued.');
      return false;
    }
    setPendingRoles((prev) => [...prev, input]);
    return true;
  }

  /**
   * `force` is only ever true when the caller has already seen and dismissed
   * {@link buyerConflict} — the "Convert anyway" button below re-calls this
   * with it set, rather than a second, different code path.
   */
  async function save(force = false) {
    if (!canSave || saving) return;
    setSaveError('');
    if (!force) setBuyerConflict('');
    try {
      setSaving(true);
      const created = await addBuilder(companyId, {
        name: loginForm.name.trim() || undefined,
        phone: loginForm.phone.trim(),
        email: loginForm.email.trim(),
        designation: loginForm.designation.trim() || undefined,
        department: loginForm.department.trim() || undefined,
        yearsOfExperience: loginForm.yearsOfExperience.trim() ? Number(loginForm.yearsOfExperience) : undefined,
        idProofType: (loginForm.idProofType || undefined) as 'AADHAAR' | 'PAN' | undefined,
        idProofNumber: loginForm.idProofNumber.trim() || undefined,
        force,
      });
      const roleFailures: string[] = [];
      for (const role of pendingRoles) {
        try {
          await assignBuilderRole(created._id, role);
        } catch {
          roleFailures.push(role.customName || role.roleKey);
        }
      }
      await load();
      setFormOpen(false);
      setBuyerConflict('');
      if (roleFailures.length > 0) {
        window.alert(`${created.name ?? created.phone} was added, but these roles could not be assigned: ${roleFailures.join(', ')}`);
      }
    } catch (err) {
      // The one 409 the backend raises before ever touching builder_db — every
      // other conflict (duplicate builder phone/email) is a real uniqueness
      // violation that resubmitting with force would not fix.
      if (err instanceof ApiError && err.code === 409 && err.message.includes('already has a buyer account')) {
        setBuyerConflict(err.message);
      } else {
        setSaveError(err instanceof ApiError ? err.message : 'Could not add this builder');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Builders</h1>
          <p className="text-sm text-secondary mt-2">
            {loading ? 'Loading…' : `${builders.length} login${builders.length === 1 ? '' : 's'}${filteredCompanyName ? ` under ${filteredCompanyName}` : ' on the platform'}`}
          </p>
        </div>
        <button
          onClick={openForm}
          className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-full bg-dark text-white hover:bg-dark/90 transition shrink-0"
        >
          <Plus size={16} /> Add builder
        </button>
      </Reveal>

      <Reveal delay={0.05} className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
        <div className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 flex-1">
          <Search size={16} className="text-label shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or phone"
            className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
          />
        </div>
        {companyIdFilter && (
          <button
            onClick={clearCompanyFilter}
            className="inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-full bg-black/[0.05] text-dark hover:bg-black/[0.08] transition shrink-0"
          >
            <Building size={13} /> {filteredCompanyName ?? 'Filtered'} <X size={13} />
          </button>
        )}
      </Reveal>

      <Reveal delay={0.1} className="space-y-8">
        {grouped.map(({ companyName: name, logins }) => {
          const owner = logins.find((l) => l.builderRole === 'OWNER');
          return (
          <div key={logins[0].company._id}>
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <Link
                to={`/admin/companies/${logins[0].company._id}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-dark tracking-heading hover:underline"
              >
                <Building size={14} className="text-secondary" /> {name}
              </Link>
              <span className="text-xs text-label">
                {owner ? `Owner: ${owner.name ?? owner.phone}` : 'No owner yet'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {logins.map((b) => (
                <div key={b._id} className="rounded-[20px] border border-black/[0.06] p-4">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-black/[0.06] text-dark flex items-center justify-center shrink-0">
                        <HardHat size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium text-dark truncate">{b.name ?? b.phone}</p>
                          {b.builderRole === 'OWNER' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium rounded-full bg-primary/10 text-primary px-2 py-0.5 shrink-0">
                              <Shield size={10} /> {BUILDER_ROLE_LABELS.OWNER}
                            </span>
                          )}
                          {b.status !== 'ACTIVE' && (
                            <span className={`text-[10px] font-medium rounded-full px-2 py-0.5 shrink-0 ${STATUS_BADGE[b.status]}`}>
                              {BUILDER_STATUS_LABELS[b.status]}
                            </span>
                          )}
                          {b.roles.map((r) => (
                            <span
                              key={r._id}
                              className="text-[10px] font-medium rounded-full bg-black/[0.05] text-secondary px-2 py-0.5 shrink-0"
                            >
                              {r.displayName}
                            </span>
                          ))}
                        </div>
                        <p className="text-xs text-secondary truncate">
                          {b.phone}
                          {b.email ? ` · ${b.email}` : ''}
                        </p>
                        <p className="text-xs text-label mt-0.5">
                          Last login: {formatDateTime(b.lastLoginAt) ?? 'Never'} · Added: {formatDate(b.createdAt)}
                        </p>
                        {b.statusReason && <p className="text-xs text-secondary mt-0.5">{b.statusReason}</p>}
                      </div>
                      <span className="inline-flex gap-1 shrink-0">
                        {b.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              onClick={() => void approve(b)}
                              disabled={actioningId === b._id}
                              aria-label="Approve join request"
                              title="Approve join request"
                              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-green hover:bg-green/10 disabled:opacity-40"
                            >
                              {actioningId === b._id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                            </button>
                            <button
                              onClick={() => void reject(b)}
                              disabled={actioningId === b._id}
                              aria-label="Decline join request"
                              title="Decline join request"
                              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-red-600 hover:bg-red-50 disabled:opacity-40"
                            >
                              <X size={13} />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setViewing(b)}
                          aria-label="View builder details"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={() => openEdit(b)}
                          aria-label="Edit builder login"
                          title={canManageRoles ? 'Edit builder and manage roles' : 'Edit builder'}
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => void remove(b)}
                          disabled={deletingId === b._id}
                          aria-label="Delete builder login"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-red-600 hover:bg-red-50 disabled:opacity-40"
                        >
                          {deletingId === b._id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                        </button>
                      </span>
                    </div>
                </div>
              ))}
            </div>
          </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-secondary text-sm p-5">
            <Loader2 size={15} className="animate-spin" /> Loading builders…
          </div>
        )}
        {!loading && loadError && (
          <div className="p-5 text-sm">
            <p className="text-red-600">{loadError}</p>
            <button onClick={() => void load()} className="mt-2 text-primary font-medium">Try again</button>
          </div>
        )}
        {!loading && !loadError && builders.length === 0 && (
          <p className="text-secondary text-sm p-5">
            {search || companyIdFilter ? 'No builders match your filters.' : 'No builder logins yet. Add the first one.'}
          </p>
        )}
      </Reveal>

      <Modal
        open={formOpen}
        onClose={() => { setFormOpen(false); setBuyerConflict(''); }}
        title="Add builder"
        wide
        footer={
          <>
            {saveError && <p className="text-sm text-red-600 mr-auto">{saveError}</p>}
            {buyerConflict && <p className="text-sm text-amber-700 mr-auto">{buyerConflict}</p>}
            <button
              onClick={() => { setFormOpen(false); setBuyerConflict(''); }}
              className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark"
            >
              Cancel
            </button>
            {buyerConflict ? (
              <button
                onClick={() => void save(true)}
                disabled={saving}
                className="text-sm font-medium px-4 py-2 rounded-full bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-40 transition"
              >
                {saving ? 'Converting…' : 'Convert anyway'}
              </button>
            ) : (
              <button
                onClick={() => void save(false)}
                disabled={!canSave || saving}
                className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
              >
                {saving ? 'Adding…' : 'Add builder'}
              </button>
            )}
          </>
        }
      >
        <LabeledField label="Company" required hint="Search for an existing company. Not listed? Add it on the Companies page first.">
          <CompanyAutocomplete
            name={companyName}
            companyId={companyId}
            allowCreate={false}
            onNameChange={(v) => { setCompanyName(v); setCompanyId(''); setFormProjects([]); setPendingRoles([]); }}
            onSelect={(c) => void onCompanySelected(c._id, c.name)}
          />
        </LabeledField>

        {companyId && (
          <>
            <LabeledField label="Contact name" hint="Optional">
              <TextField
                value={loginForm.name}
                onChange={(v) => setLoginForm((f) => ({ ...f, name: v }))}
                placeholder="e.g. Kunal Mehta"
              />
            </LabeledField>
            <LabeledField label="Phone" required>
              <TextField
                type="tel"
                value={loginForm.phone}
                onChange={(v) => { setLoginForm((f) => ({ ...f, phone: v })); setBuyerConflict(''); }}
                placeholder="e.g. 9876543210"
              />
            </LabeledField>
            <LabeledField label="Email" required>
              <TextField
                type="email"
                value={loginForm.email}
                onChange={(v) => setLoginForm((f) => ({ ...f, email: v }))}
                placeholder="e.g. kunal@rivcadevelopers.com"
              />
            </LabeledField>
            <div className="grid grid-cols-2 gap-3">
              <LabeledField label="Designation" hint="Optional">
                <TextField
                  value={loginForm.designation}
                  onChange={(v) => setLoginForm((f) => ({ ...f, designation: v }))}
                  placeholder="e.g. Site Manager"
                />
              </LabeledField>
              <LabeledField label="Department" hint="Optional">
                <TextField
                  value={loginForm.department}
                  onChange={(v) => setLoginForm((f) => ({ ...f, department: v }))}
                  placeholder="e.g. Operations"
                />
              </LabeledField>
            </div>
            <LabeledField label="Years of experience" hint="Optional">
              <TextField
                type="number"
                value={loginForm.yearsOfExperience}
                onChange={(v) => setLoginForm((f) => ({ ...f, yearsOfExperience: v }))}
              />
            </LabeledField>
            <div className="grid grid-cols-2 gap-3">
              <LabeledField label="ID proof type" hint="Optional">
                <SelectField
                  value={loginForm.idProofType}
                  onChange={(v) => setLoginForm((f) => ({ ...f, idProofType: v }))}
                  options={ID_PROOF_OPTIONS}
                />
              </LabeledField>
              <LabeledField label="ID proof number" hint="Optional">
                <TextField
                  value={loginForm.idProofNumber}
                  onChange={(v) => setLoginForm((f) => ({ ...f, idProofNumber: v }))}
                />
              </LabeledField>
            </div>
            <p className="text-xs text-label flex items-center gap-1.5 -mt-2 mb-4">
              <UserPlus size={12} /> This creates a sign-in for this specific person under {companyName}.
            </p>

            <div className="border-t border-black/[0.06] pt-4">
              <p className="text-xs font-semibold text-secondary mb-2">Organisational roles</p>
              {pendingRoles.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {pendingRoles.map((r, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full bg-black/[0.05] text-dark px-3 py-1"
                    >
                      {r.customName || r.roleKey}
                      <button
                        type="button"
                        onClick={() => setPendingRoles((prev) => prev.filter((_, idx) => idx !== i))}
                        aria-label="Remove queued role"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <RolePicker projects={formProjects} onAdd={addPendingRole} submitLabel="Queue role" />
              <p className="text-xs text-label mt-2">Queued roles are assigned right after this builder is created.</p>
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name ?? viewing?.phone ?? 'Builder details'}
        wide
      >
        {viewing && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-full bg-black/[0.06] text-dark overflow-hidden flex items-center justify-center shrink-0">
                {viewing.profilePhoto ? (
                  <img src={viewing.profilePhoto} alt="" className="w-full h-full object-cover" />
                ) : (
                  <HardHat size={18} />
                )}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {viewing.builderRole === 'OWNER' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium rounded-full bg-primary/10 text-primary px-2 py-0.5">
                    <Shield size={10} /> {BUILDER_ROLE_LABELS.OWNER}
                  </span>
                )}
                <span className={`text-[11px] font-medium rounded-full px-2 py-0.5 ${STATUS_BADGE[viewing.status]}`}>
                  {BUILDER_STATUS_LABELS[viewing.status]}
                </span>
              </div>
            </div>
            {viewing.statusReason && <p className="text-xs text-secondary -mt-3">{viewing.statusReason}</p>}

            <div>
              <p className="text-sm font-semibold text-dark mb-3">Login</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-3">
                <Field label="Phone" value={viewing.phone} />
                <Field label="Email" value={viewing.email} />
                <Field label="Designation" value={viewing.designation} />
                <Field label="Department" value={viewing.department} />
                <Field label="Years of experience" value={viewing.yearsOfExperience} />
                <Field label="ID proof on file" value={viewing.idProofType === 'AADHAAR' ? 'Aadhaar' : viewing.idProofType === 'PAN' ? 'PAN' : null} />
                <Field label="Added" value={formatDate(viewing.createdAt)} />
                <Field label="Last login" value={formatDateTime(viewing.lastLoginAt) ?? 'Never'} />
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-dark mb-3">{viewing.company.name}</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-3">
                <Field label="City" value={[viewing.company.city, viewing.company.state].filter(Boolean).join(', ') || null} />
                <Field label="Office address" value={viewing.company.officeAddress} />
                <Field label="Company phone" value={viewing.company.phone ?? viewing.company.contactNumber} />
                <Field label="Company email" value={viewing.company.email ?? viewing.company.supportEmail} />
                <Field label="Website" value={viewing.company.website} />
                <Field label="Company type" value={viewing.company.companyType} />
                <Field label="Year established" value={viewing.company.yearEstablished} />
                <Field label="RERA registration no." value={viewing.company.reraRegistrationNumber} />
                <Field label="GST number" value={viewing.company.gstNumber} />
                <Field label="PAN number" value={viewing.company.panNumber} />
                <Field label="Subscription plan" value={viewing.company.subscriptionPlan} />
                <Field label="Trust score" value={viewing.company.trustScore} />
              </div>
              {viewing.company.certifications.length > 0 && (
                <div className="mt-3">
                  <Field label="Certifications" value={viewing.company.certifications.join(', ')} />
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(editingBuilder)}
        onClose={() => setEditingBuilder(null)}
        title={editingBuilder ? `Edit — ${editingBuilder.name ?? editingBuilder.phone}` : 'Edit builder'}
        wide
      >
        {editingBuilder && (
          <div className="space-y-5">
            <div>
              <LabeledField label="Name" hint="Optional">
                <TextField value={editForm.name} onChange={(v) => setEditForm((f) => ({ ...f, name: v }))} />
              </LabeledField>
              <LabeledField label="Phone" required>
                <TextField type="tel" value={editForm.phone} onChange={(v) => setEditForm((f) => ({ ...f, phone: v }))} />
              </LabeledField>
              <LabeledField label="Email" hint="Optional">
                <TextField type="email" value={editForm.email} onChange={(v) => setEditForm((f) => ({ ...f, email: v }))} />
              </LabeledField>
              <div className="grid grid-cols-2 gap-3">
                <LabeledField label="Designation" hint="Optional">
                  <TextField value={editForm.designation} onChange={(v) => setEditForm((f) => ({ ...f, designation: v }))} />
                </LabeledField>
                <LabeledField label="Department" hint="Optional">
                  <TextField value={editForm.department} onChange={(v) => setEditForm((f) => ({ ...f, department: v }))} />
                </LabeledField>
              </div>
              <LabeledField label="Years of experience" hint="Optional">
                <TextField
                  type="number"
                  value={editForm.yearsOfExperience}
                  onChange={(v) => setEditForm((f) => ({ ...f, yearsOfExperience: v }))}
                />
              </LabeledField>
              <div className="grid grid-cols-2 gap-3">
                <LabeledField label="ID proof type" hint="Optional">
                  <SelectField
                    value={editForm.idProofType}
                    onChange={(v) => setEditForm((f) => ({ ...f, idProofType: v }))}
                    options={ID_PROOF_OPTIONS}
                  />
                </LabeledField>
                <LabeledField label="ID proof number" hint="Write-only — leave blank to keep whatever is on file">
                  <TextField
                    value={editForm.idProofNumber}
                    onChange={(v) => setEditForm((f) => ({ ...f, idProofNumber: v }))}
                    placeholder="Leave blank to keep unchanged"
                  />
                </LabeledField>
              </div>

              {editError && <p className="text-xs text-red-600 mt-1">{editError}</p>}

              <div className="flex items-center justify-between mt-4">
                {canManageRoles && (
                  editingBuilder.builderRole === 'MEMBER' ? (
                    <Button variant="ghost" className="px-3.5 py-1.5 text-xs" disabled={roleToggleBusy} onClick={toggleOwner}>
                      <UserPlus size={13} className="mr-1" /> Make Owner / MD
                    </Button>
                  ) : (
                    <Button variant="ghost" className="px-3.5 py-1.5 text-xs" disabled={roleToggleBusy} onClick={toggleOwner}>
                      <UserMinus size={13} className="mr-1" /> Remove owner access
                    </Button>
                  )
                )}
                <Button
                  variant="dark"
                  className="px-4 py-2 text-xs ml-auto"
                  disabled={!canSaveEdit || editSaving}
                  onClick={() => void saveEdit()}
                >
                  {editSaving ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
            </div>

            {canManageRoles && (
              <div className="border-t border-black/[0.06] pt-5">
                <p className="text-xs font-semibold text-secondary mb-2">Organisational roles</p>
                <RolesManager
                  builderId={editingBuilder._id}
                  listRoles={listBuilderRoles}
                  assignRole={assignBuilderRole}
                  updateRoleProjects={updateBuilderRoleProjects}
                  removeRole={removeBuilderRole}
                  onChanged={load}
                  loadProjects={() => {
                    const cid = editingBuilder.company._id;
                    return listProjects({ limit: 100 }).then((r) => r.data.filter((p) => p.companyId === cid));
                  }}
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
