import { useCallback, useEffect, useState } from 'react';
import { Search, Plus, Pencil, Loader2, Building2, Shield } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Modal } from '../../components/ui/Modal';
import { LabeledField, TextField, ChipGroup, MultiChipGroup } from '../../components/ui/FormControls';
import { CompanyAutocomplete } from '../../components/project/CompanyAutocomplete';
import { ApiError } from '../../lib/api';
import { getUser } from '../../services/auth';
import { PERMISSIONS, type AdminRole, type Permission } from '../../services/staffApi';
import {
  listUsers, createUser, updateUser, suspendUser, reactivateUser,
  convertToBuilder, convertToAdmin, type ApiUser,
} from '../../services/usersApi';

const ADMIN_ROLE_OPTIONS: AdminRole[] = ['STAFF', 'SUPER_ADMIN'];

/**
 * Admin buyer management — backed by the user service.
 *
 * This page can only ever show buyers: GET/POST /admin/users proxies to the
 * user service alone, which only ever holds role:'user' accounts. Builders
 * live under Company in the builder service (see the Builders page) and
 * admin staff are a separate SUPER_ADMIN-only surface — three different
 * shapes, not one generic "account" the way the old mock data implied by
 * putting all three roles in one table with a role picker.
 */

const EMPTY_FORM = { name: '', phone: '', email: '', city: '' };

export function AdminUsers() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');

  const [users, setUsers] = useState<ApiUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ApiUser | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const canConvertToBuilder = Boolean(getUser()?.permissions?.includes('BUILDERS_MODERATE'));
  const canConvertToAdmin = getUser()?.adminRole === 'SUPER_ADMIN';

  const [convertBuilderTarget, setConvertBuilderTarget] = useState<ApiUser | null>(null);
  const [convertBuilderCompanyId, setConvertBuilderCompanyId] = useState('');
  const [convertBuilderCompanyName, setConvertBuilderCompanyName] = useState('');
  const [convertBuilderEmail, setConvertBuilderEmail] = useState('');
  const [convertingBuilder, setConvertingBuilder] = useState(false);
  const [convertBuilderError, setConvertBuilderError] = useState('');

  const [convertAdminTarget, setConvertAdminTarget] = useState<ApiUser | null>(null);
  const [convertAdminRole, setConvertAdminRole] = useState<AdminRole>('STAFF');
  const [convertAdminPermissions, setConvertAdminPermissions] = useState<Permission[]>([]);
  const [convertAdminEmail, setConvertAdminEmail] = useState('');
  const [convertingAdmin, setConvertingAdmin] = useState(false);
  const [convertAdminError, setConvertAdminError] = useState('');

  const canSubmitConvertToBuilder = Boolean(convertBuilderCompanyId)
    && Boolean(convertBuilderTarget?.email || convertBuilderEmail.trim());
  const canSubmitConvertToAdmin = Boolean(convertAdminTarget?.name)
    && Boolean(convertAdminTarget?.email || convertAdminEmail.trim());

  // Debounced separately so a keystroke does not fire a request per character.
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const { data } = await listUsers({ limit: 100, search: search || undefined });
      setUsers(data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load users');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { void load(); }, [load]);

  const canSave = form.name.trim().length > 0 && /^[6-9]\d{9}$/.test(form.phone.trim());

  function openForm() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSaveError('');
    setFormOpen(true);
  }

  function openEdit(u: ApiUser) {
    setEditing(u);
    setForm({ name: u.name ?? '', phone: u.phone, email: u.email ?? '', city: u.city ?? '' });
    setSaveError('');
    setFormOpen(true);
  }

  async function saveUser() {
    if (!canSave || saving) return;
    setSaveError('');
    try {
      setSaving(true);
      const input = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        city: form.city.trim() || undefined,
      };
      if (editing) {
        const updated = await updateUser(editing._id, input);
        setUsers((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));
      } else {
        const created = await createUser(input);
        setUsers((prev) => [created, ...prev]);
      }
      setFormOpen(false);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : `Could not ${editing ? 'update' : 'create'} this user`);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: ApiUser) {
    if (u.isActive) {
      const reason = window.prompt(`Why is "${u.name ?? u.phone}" being suspended?`);
      if (!reason?.trim()) return;
      try {
        await suspendUser(u._id, reason.trim());
        setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, isActive: false, suspendedReason: reason.trim() } : x)));
      } catch (err) {
        window.alert(err instanceof ApiError ? err.message : 'Could not suspend this user');
      }
    } else {
      try {
        await reactivateUser(u._id);
        setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, isActive: true, suspendedReason: null } : x)));
      } catch (err) {
        window.alert(err instanceof ApiError ? err.message : 'Could not reactivate this user');
      }
    }
  }

  function openConvertToBuilder(u: ApiUser) {
    setConvertBuilderTarget(u);
    setConvertBuilderCompanyId('');
    setConvertBuilderCompanyName('');
    setConvertBuilderEmail('');
    setConvertBuilderError('');
  }

  /** Leaves `u`'s own row in this list completely untouched — see convertToBuilder's own comment. */
  async function submitConvertToBuilder() {
    if (!convertBuilderTarget || !canSubmitConvertToBuilder || convertingBuilder) return;
    setConvertBuilderError('');
    try {
      setConvertingBuilder(true);
      await convertToBuilder(convertBuilderTarget._id, {
        companyId: convertBuilderCompanyId,
        email: convertBuilderEmail.trim() || undefined,
      });
      const name = convertBuilderTarget.name ?? convertBuilderTarget.phone;
      setConvertBuilderTarget(null);
      window.alert(`${name} is now a builder under ${convertBuilderCompanyName}.`);
    } catch (err) {
      setConvertBuilderError(err instanceof ApiError ? err.message : 'Could not convert this buyer to a builder');
    } finally {
      setConvertingBuilder(false);
    }
  }

  function openConvertToAdmin(u: ApiUser) {
    setConvertAdminTarget(u);
    setConvertAdminRole('STAFF');
    setConvertAdminPermissions([]);
    setConvertAdminEmail('');
    setConvertAdminError('');
  }

  async function submitConvertToAdmin() {
    if (!convertAdminTarget || !canSubmitConvertToAdmin || convertingAdmin) return;
    setConvertAdminError('');
    try {
      setConvertingAdmin(true);
      await convertToAdmin(convertAdminTarget._id, {
        adminRole: convertAdminRole,
        permissions: convertAdminRole === 'STAFF' ? convertAdminPermissions : undefined,
        email: convertAdminEmail.trim() || undefined,
      });
      const name = convertAdminTarget.name ?? convertAdminTarget.phone;
      setConvertAdminTarget(null);
      window.alert(`${name} now has admin access.`);
    } catch (err) {
      setConvertAdminError(err instanceof ApiError ? err.message : 'Could not grant admin access to this buyer');
    } finally {
      setConvertingAdmin(false);
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Users</h1>
          <p className="text-sm text-secondary mt-2">
            {loading ? 'Loading…' : `${users.length} registered buyer${users.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <button
          onClick={openForm}
          className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-full bg-dark text-white hover:bg-dark/90 transition shrink-0"
        >
          <Plus size={16} /> Add user
        </button>
      </Reveal>

      <Reveal delay={0.05} className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 mb-6">
        <Search size={16} className="text-label shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, phone, or email"
          className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
        />
      </Reveal>

      <Reveal delay={0.1}>
        <div className="rounded-[28px] border border-black/[0.06] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-label uppercase text-xs">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">City</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-t border-black/[0.06] hover:bg-black/[0.02]">
                  <td className="px-5 py-3 font-medium text-dark">{u.name ?? '—'}</td>
                  <td className="px-5 py-3 text-secondary">{u.phone}</td>
                  <td className="px-5 py-3 text-secondary">{u.email ?? '—'}</td>
                  <td className="px-5 py-3 text-secondary">{u.city ?? '—'}</td>
                  <td className="px-5 py-3">
                    {u.isActive ? (
                      <span className="text-xs font-medium rounded-full px-3 py-1 bg-green/10 text-green">Active</span>
                    ) : (
                      <span
                        className="text-xs font-medium rounded-full px-3 py-1 bg-red-50 text-red-700"
                        title={u.suspendedReason ?? undefined}
                      >
                        Suspended
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-secondary whitespace-nowrap">
                    {new Date(u.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      <button
                        onClick={() => openEdit(u)}
                        aria-label="Edit user"
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
                      >
                        <Pencil size={14} />
                      </button>
                      {canConvertToBuilder && (
                        <button
                          onClick={() => openConvertToBuilder(u)}
                          aria-label="Convert to builder"
                          title="Convert to builder"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
                        >
                          <Building2 size={14} />
                        </button>
                      )}
                      {canConvertToAdmin && (
                        <button
                          onClick={() => openConvertToAdmin(u)}
                          aria-label="Grant admin access"
                          title="Grant admin access"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
                        >
                          <Shield size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => void toggleActive(u)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
                          u.isActive
                            ? 'border-red-200 text-red-700 hover:bg-red-50'
                            : 'border-black/10 text-secondary hover:text-dark'
                        }`}
                      >
                        {u.isActive ? 'Suspend' : 'Reactivate'}
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {loading && (
            <div className="flex items-center gap-2 text-secondary text-sm p-5">
              <Loader2 size={15} className="animate-spin" /> Loading users…
            </div>
          )}
          {!loading && loadError && (
            <div className="p-5 text-sm">
              <p className="text-red-600">{loadError}</p>
              <button onClick={() => void load()} className="mt-2 text-primary font-medium">Try again</button>
            </div>
          )}
          {!loading && !loadError && users.length === 0 && (
            <p className="text-secondary text-sm p-5">
              {search ? 'No users match your search.' : 'No users yet.'}
            </p>
          )}
        </div>
      </Reveal>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit user' : 'Add user'}
        footer={
          <>
            {saveError && <p className="text-sm text-red-600 mr-auto">{saveError}</p>}
            <button
              onClick={() => setFormOpen(false)}
              className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark"
            >
              Cancel
            </button>
            <button
              onClick={() => void saveUser()}
              disabled={!canSave || saving}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add user'}
            </button>
          </>
        }
      >
        <LabeledField label="Name" required>
          <TextField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="e.g. Priya Mehta" />
        </LabeledField>
        <LabeledField label="Phone" required hint={editing ? 'Changing this changes how they sign in.' : undefined}>
          <TextField
            type="tel"
            value={form.phone}
            onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
            placeholder="e.g. 9876543210"
          />
        </LabeledField>
        <LabeledField label="Email" hint="Optional">
          <TextField
            type="email"
            value={form.email}
            onChange={(v) => setForm((f) => ({ ...f, email: v }))}
            placeholder="e.g. priya@example.com"
          />
        </LabeledField>
        <LabeledField label="City" hint="Optional">
          <TextField value={form.city} onChange={(v) => setForm((f) => ({ ...f, city: v }))} placeholder="e.g. Mumbai" />
        </LabeledField>
      </Modal>

      <Modal
        open={Boolean(convertBuilderTarget)}
        onClose={() => setConvertBuilderTarget(null)}
        title={`Convert ${convertBuilderTarget?.name ?? convertBuilderTarget?.phone ?? ''} to a builder`}
        footer={
          <>
            {convertBuilderError && <p className="text-sm text-red-600 mr-auto">{convertBuilderError}</p>}
            <button onClick={() => setConvertBuilderTarget(null)} className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark">
              Cancel
            </button>
            <button
              onClick={() => void submitConvertToBuilder()}
              disabled={!canSubmitConvertToBuilder || convertingBuilder}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 transition"
            >
              {convertingBuilder ? 'Converting…' : 'Convert'}
            </button>
          </>
        }
      >
        <p className="text-sm text-secondary mb-4">
          This buyer keeps their existing account untouched — they just also become a builder under the
          company you pick below. There is no create-a-new-company option here; that stays a self-registration
          decision the builder makes themselves.
        </p>
        <LabeledField label="Company" required hint="Search for an existing company only.">
          <CompanyAutocomplete
            name={convertBuilderCompanyName}
            companyId={convertBuilderCompanyId}
            allowCreate={false}
            onNameChange={(v) => { setConvertBuilderCompanyName(v); setConvertBuilderCompanyId(''); }}
            onSelect={(c) => { setConvertBuilderCompanyId(c._id); setConvertBuilderCompanyName(c.name); }}
          />
        </LabeledField>
        {!convertBuilderTarget?.email && (
          <LabeledField label="Email" required hint="This buyer has no email on file — a builder login needs one.">
            <TextField
              type="email"
              value={convertBuilderEmail}
              onChange={setConvertBuilderEmail}
              placeholder="e.g. name@example.com"
            />
          </LabeledField>
        )}
      </Modal>

      <Modal
        open={Boolean(convertAdminTarget)}
        onClose={() => setConvertAdminTarget(null)}
        title={`Grant ${convertAdminTarget?.name ?? convertAdminTarget?.phone ?? ''} admin access`}
        footer={
          <>
            {convertAdminError && <p className="text-sm text-red-600 mr-auto">{convertAdminError}</p>}
            <button onClick={() => setConvertAdminTarget(null)} className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark">
              Cancel
            </button>
            <button
              onClick={() => void submitConvertToAdmin()}
              disabled={!canSubmitConvertToAdmin || convertingAdmin}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 transition"
            >
              {convertingAdmin ? 'Granting…' : 'Grant admin access'}
            </button>
          </>
        }
      >
        <p className="text-sm text-red-700 bg-red-50 rounded-2xl px-4 py-3 mb-4">
          This is a real privilege escalation — {convertAdminTarget?.name ?? convertAdminTarget?.phone} will be able to sign
          in as an admin. Their buyer account stays as-is either way.
        </p>
        <LabeledField label="Role">
          <ChipGroup
            options={ADMIN_ROLE_OPTIONS.map((r) => (r === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'))}
            value={convertAdminRole === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'}
            onChange={(v) => setConvertAdminRole(v === 'Super admin' ? 'SUPER_ADMIN' : 'STAFF')}
          />
        </LabeledField>
        {convertAdminRole === 'STAFF' && (
          <LabeledField label="Permissions" hint="Leave empty for the default staff set">
            <MultiChipGroup
              options={PERMISSIONS}
              values={convertAdminPermissions}
              onChange={(v) => setConvertAdminPermissions(v as Permission[])}
            />
          </LabeledField>
        )}
        {!convertAdminTarget?.email && (
          <LabeledField label="Email" required hint="This buyer has no email on file — an admin account needs one.">
            <TextField
              type="email"
              value={convertAdminEmail}
              onChange={setConvertAdminEmail}
              placeholder="e.g. name@example.com"
            />
          </LabeledField>
        )}
        {!convertAdminTarget?.name && (
          <p className="text-sm text-amber-700 bg-amber-50 rounded-2xl px-4 py-3">
            This buyer has no name on file. Add one from the Edit action first — an admin account requires it.
          </p>
        )}
      </Modal>
    </div>
  );
}
