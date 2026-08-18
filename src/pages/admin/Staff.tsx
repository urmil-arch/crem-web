import { useCallback, useEffect, useState } from 'react';
import { Plus, Loader2, ShieldAlert } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Modal } from '../../components/ui/Modal';
import { LabeledField, TextField, ChipGroup, MultiChipGroup } from '../../components/ui/FormControls';
import { ApiError } from '../../lib/api';
import { getUser } from '../../services/auth';
import {
  listStaff, createStaff, updateStaff, setStaffActive,
  PERMISSIONS, type ApiStaff, type AdminRole, type Permission,
} from '../../services/staffApi';

/**
 * CREM's own internal team — separate from Users (buyers) and Builders
 * (companies). SUPER_ADMIN only: the backend gates every one of these
 * endpoints on the `ADMINS_MANAGE` permission, so a STAFF admin sees a
 * permission notice here rather than a broken page, and the nav link itself
 * is hidden for them in AdminLayout.
 */

const ADMIN_ROLE_OPTIONS: AdminRole[] = ['STAFF', 'SUPER_ADMIN'];

const EMPTY_FORM = {
  name: '', email: '', phone: '', adminRole: 'STAFF' as AdminRole, permissions: [] as Permission[],
};

export function AdminStaff() {
  const canManage = Boolean(getUser()?.permissions?.includes('ADMINS_MANAGE'));

  const [staff, setStaff] = useState<ApiStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [editing, setEditing] = useState<ApiStaff | null>(null);
  const [editPermissions, setEditPermissions] = useState<Permission[]>([]);
  const [editRole, setEditRole] = useState<AdminRole>('STAFF');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const load = useCallback(async () => {
    if (!canManage) { setLoading(false); return; }
    setLoadError('');
    try {
      const data = await listStaff();
      setStaff(data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load staff');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => { void load(); }, [load]);

  if (!canManage) {
    return (
      <div className="pb-8">
        <Reveal className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-dark">Staff</h1>
        </Reveal>
        <div className="rounded-[24px] border border-black/[0.06] p-8 flex items-start gap-3">
          <ShieldAlert size={20} className="text-secondary shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-dark">You don't have permission to manage staff.</p>
            <p className="text-sm text-secondary mt-1">Only a super admin can add or edit CREM team accounts.</p>
          </div>
        </div>
      </div>
    );
  }

  const canSave = form.name.trim().length > 1 && /^\S+@\S+\.\S+$/.test(form.email) && /^[6-9]\d{9}$/.test(form.phone);

  function openForm() {
    setForm(EMPTY_FORM);
    setSaveError('');
    setFormOpen(true);
  }

  async function saveStaff() {
    if (!canSave || saving) return;
    setSaveError('');
    try {
      setSaving(true);
      const created = await createStaff({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        adminRole: form.adminRole,
        permissions: form.adminRole === 'STAFF' && form.permissions.length ? form.permissions : undefined,
      });
      setStaff((prev) => [created, ...prev]);
      setFormOpen(false);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Could not create this staff member');
    } finally {
      setSaving(false);
    }
  }

  function openEdit(s: ApiStaff) {
    setEditing(s);
    setEditRole(s.adminRole);
    setEditPermissions(s.permissions);
    setEditError('');
  }

  async function saveEdit() {
    if (!editing || editSaving) return;
    setEditError('');
    try {
      setEditSaving(true);
      const updated = await updateStaff(editing._id, {
        adminRole: editRole,
        permissions: editRole === 'STAFF' ? editPermissions : undefined,
      });
      setStaff((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));
      setEditing(null);
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'Could not update this staff member');
    } finally {
      setEditSaving(false);
    }
  }

  async function toggleActive(s: ApiStaff) {
    try {
      const updated = await setStaffActive(s._id, !s.isActive);
      setStaff((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not update this staff member');
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Staff</h1>
          <p className="text-sm text-secondary mt-2">
            {loading ? 'Loading…' : `${staff.length} CREM team account${staff.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <button
          onClick={openForm}
          className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-full bg-dark text-white hover:bg-dark/90 transition shrink-0"
        >
          <Plus size={16} /> Add staff
        </button>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="rounded-[28px] border border-black/[0.06] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-label uppercase text-xs">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Last login</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s._id} className="border-t border-black/[0.06] hover:bg-black/[0.02]">
                  <td className="px-5 py-3 font-medium text-dark">{s.name}</td>
                  <td className="px-5 py-3 text-secondary">{s.email}</td>
                  <td className="px-5 py-3 text-secondary">{s.phone}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`text-xs font-medium rounded-full px-3 py-1 ${
                        s.adminRole === 'SUPER_ADMIN' ? 'bg-star/15 text-star' : 'bg-black/[0.06] text-dark'
                      }`}
                    >
                      {s.adminRole === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {s.isActive ? (
                      <span className="text-xs font-medium rounded-full px-3 py-1 bg-green/10 text-green">Active</span>
                    ) : (
                      <span className="text-xs font-medium rounded-full px-3 py-1 bg-black/[0.06] text-secondary">Deactivated</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-secondary whitespace-nowrap">
                    {s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Never'}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(s)} className="text-xs font-medium text-secondary hover:text-dark mr-3">
                      Edit
                    </button>
                    <button
                      onClick={() => void toggleActive(s)}
                      className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
                        s.isActive ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-black/10 text-secondary hover:text-dark'
                      }`}
                    >
                      {s.isActive ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {loading && (
            <div className="flex items-center gap-2 text-secondary text-sm p-5">
              <Loader2 size={15} className="animate-spin" /> Loading staff…
            </div>
          )}
          {!loading && loadError && (
            <div className="p-5 text-sm">
              <p className="text-red-600">{loadError}</p>
              <button onClick={() => void load()} className="mt-2 text-primary font-medium">Try again</button>
            </div>
          )}
          {!loading && !loadError && staff.length === 0 && (
            <p className="text-secondary text-sm p-5">No staff accounts yet.</p>
          )}
        </div>
      </Reveal>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Add staff"
        footer={
          <>
            {saveError && <p className="text-sm text-red-600 mr-auto">{saveError}</p>}
            <button onClick={() => setFormOpen(false)} className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark">
              Cancel
            </button>
            <button
              onClick={() => void saveStaff()}
              disabled={!canSave || saving}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
            >
              {saving ? 'Saving…' : 'Add staff'}
            </button>
          </>
        }
      >
        <LabeledField label="Name" required>
          <TextField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="e.g. Ankit Patel" />
        </LabeledField>
        <LabeledField label="Email" required>
          <TextField type="email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} placeholder="e.g. ankit@crem.io" />
        </LabeledField>
        <LabeledField label="Phone" required hint="Signs in with an OTP to this number, no password">
          <TextField type="tel" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} placeholder="e.g. 9000000001" />
        </LabeledField>
        <LabeledField label="Role">
          <ChipGroup
            options={ADMIN_ROLE_OPTIONS.map((r) => (r === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'))}
            value={form.adminRole === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'}
            onChange={(v) => setForm((f) => ({ ...f, adminRole: v === 'Super admin' ? 'SUPER_ADMIN' : 'STAFF' }))}
          />
        </LabeledField>
        {form.adminRole === 'STAFF' && (
          <LabeledField label="Permissions" hint="Leave empty for the default staff set">
            <MultiChipGroup
              options={PERMISSIONS}
              values={form.permissions}
              onChange={(v) => setForm((f) => ({ ...f, permissions: v as Permission[] }))}
            />
          </LabeledField>
        )}
      </Modal>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.name}` : 'Edit staff'}
        footer={
          <>
            {editError && <p className="text-sm text-red-600 mr-auto">{editError}</p>}
            <button onClick={() => setEditing(null)} className="text-sm font-medium px-4 py-2 rounded-full text-secondary hover:text-dark">
              Cancel
            </button>
            <button
              onClick={() => void saveEdit()}
              disabled={editSaving}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 transition"
            >
              {editSaving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        }
      >
        <LabeledField label="Role">
          <ChipGroup
            options={ADMIN_ROLE_OPTIONS.map((r) => (r === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'))}
            value={editRole === 'SUPER_ADMIN' ? 'Super admin' : 'Staff'}
            onChange={(v) => setEditRole(v === 'Super admin' ? 'SUPER_ADMIN' : 'STAFF')}
          />
        </LabeledField>
        {editRole === 'STAFF' && (
          <LabeledField label="Permissions" hint="Leave empty for the default staff set">
            <MultiChipGroup
              options={PERMISSIONS}
              values={editPermissions}
              onChange={(v) => setEditPermissions(v as Permission[])}
            />
          </LabeledField>
        )}
      </Modal>
    </div>
  );
}
