import { useCallback, useEffect, useState } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { LabeledField, TextField } from '../ui/FormControls';
import { ApiError } from '../../lib/api';
import {
  TEAM_ROLE_KEYS, TEAM_ROLE_LABELS,
  type ApiTeamRoleAssignment, type AssignRoleInput, type TeamRoleKey,
} from '../../services/companiesApi';
import type { ApiProject } from '../../services/projectsApi';

/**
 * Organisational-role management, split into three pieces so the same UI can
 * appear both as a standalone modal (`AssignRolesModal`, for an existing team
 * member) and embedded directly inside a bigger form (the admin "Add
 * builder"/"Edit builder" modals in `Builders.tsx`), per the request that
 * editing a builder should let an admin manage their roles right there
 * rather than in a separate click-through.
 *
 * - `ProjectPicker` — the "which projects" checklist, shared by both.
 * - `RolePicker` — "choose a role and its projects, then add it" — has no
 *   opinion on what "add" does, so the Add-builder form can collect roles
 *   into a pending list before the builder even exists, while `RolesManager`
 *   wires the same picker straight to `assignRole`.
 * - `RolesManager` — the full read/add/edit-projects/remove surface for one
 *   already-existing builder id.
 */

export function ProjectPicker({
  projects, selected, onChange,
}: {
  projects: ApiProject[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }
  return (
    <div className="border border-black/10 rounded-xl p-3 max-h-40 overflow-y-auto">
      <label className="flex items-center gap-2 text-sm py-1 cursor-pointer">
        <input type="checkbox" checked={selected.length === 0} onChange={() => onChange([])} />
        <span className="text-secondary">All projects (company-wide)</span>
      </label>
      {projects.length === 0 ? (
        <p className="text-xs text-label py-1">No projects yet.</p>
      ) : (
        projects.map((p) => (
          <label key={p._id} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
            <input type="checkbox" checked={selected.includes(p._id)} onChange={() => toggle(p._id)} />
            <span className="text-dark truncate">{p.name}</span>
          </label>
        ))
      )}
    </div>
  );
}

interface RolePickerProps {
  projects: ApiProject[];
  /** Returning `false` keeps the current selection so the admin can fix and retry; `true` clears it. */
  onAdd: (input: AssignRoleInput) => Promise<boolean>;
  busy?: boolean;
  submitLabel?: string;
}

export function RolePicker({ projects, onAdd, busy, submitLabel = 'Add role' }: RolePickerProps) {
  const [roleKey, setRoleKey] = useState<TeamRoleKey>('SITE_ENGINEER');
  const [customName, setCustomName] = useState('');
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    if (roleKey === 'OTHER' && !customName.trim()) {
      setError('Give this custom role a name');
      return;
    }
    setError('');
    const cleared = await onAdd({
      roleKey,
      customName: roleKey === 'OTHER' ? customName.trim() : undefined,
      projectIds,
    });
    if (cleared) {
      setCustomName('');
      setProjectIds([]);
    }
  }

  return (
    <div>
      {error && <p className="text-xs text-red-600 mb-2">{error}</p>}
      <div className="flex flex-wrap gap-2 mb-3">
        {TEAM_ROLE_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setRoleKey(key)}
            className={`text-sm font-medium px-3.5 py-1.5 rounded-full border transition ${
              roleKey === key ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
            }`}
          >
            {TEAM_ROLE_LABELS[key]}
          </button>
        ))}
      </div>

      {roleKey === 'OTHER' && (
        <LabeledField label="Role name" required>
          <TextField value={customName} onChange={setCustomName} placeholder="e.g. Landscape Architect" />
        </LabeledField>
      )}

      <p className="text-xs text-secondary mb-1.5">Projects</p>
      <ProjectPicker projects={projects} selected={projectIds} onChange={setProjectIds} />

      <Button variant="dark" className="px-4 py-2 text-xs mt-3" disabled={busy} onClick={submit}>
        {busy ? 'Adding…' : submitLabel}
      </Button>
    </div>
  );
}

interface RolesManagerProps {
  builderId: string;
  listRoles: (builderId: string) => Promise<ApiTeamRoleAssignment[]>;
  assignRole: (builderId: string, input: AssignRoleInput) => Promise<ApiTeamRoleAssignment>;
  updateRoleProjects: (builderId: string, assignmentId: string, projectIds: string[]) => Promise<ApiTeamRoleAssignment>;
  removeRole: (builderId: string, assignmentId: string) => Promise<void>;
  loadProjects: () => Promise<ApiProject[]>;
  onChanged?: () => void;
}

export function RolesManager({
  builderId, listRoles, assignRole, updateRoleProjects, removeRole, loadProjects, onChanged,
}: RolesManagerProps) {
  const [roles, setRoles] = useState<ApiTeamRoleAssignment[]>([]);
  const [projects, setProjects] = useState<ApiProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [editingProjectsFor, setEditingProjectsFor] = useState<string | null>(null);
  const [editingProjectIds, setEditingProjectIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setError('');
    try {
      const [r, p] = await Promise.all([listRoles(builderId), loadProjects()]);
      setRoles(r);
      setProjects(p);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load roles');
    } finally {
      setLoading(false);
    }
  }, [builderId, listRoles, loadProjects]);

  useEffect(() => {
    setLoading(true);
    setEditingProjectsFor(null);
    void load();
  }, [load]);

  const projectName = (id: string) => projects.find((p) => p._id === id)?.name ?? 'Unknown listing';

  async function handleAdd(input: AssignRoleInput): Promise<boolean> {
    setBusy(true);
    setError('');
    try {
      await assignRole(builderId, input);
      await load();
      onChanged?.();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That role could not be assigned');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(assignmentId: string) {
    if (busy) return;
    if (!window.confirm('Remove this role from this member?')) return;
    setBusy(true);
    setError('');
    try {
      await removeRole(builderId, assignmentId);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That role could not be removed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProjects() {
    if (busy || !editingProjectsFor) return;
    setBusy(true);
    setError('');
    try {
      await updateRoleProjects(builderId, editingProjectsFor, editingProjectIds);
      setEditingProjectsFor(null);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That role's projects could not be updated");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-secondary text-sm py-8">
        <Loader2 size={16} className="animate-spin" /> Loading roles…
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <p className="text-xs font-semibold text-secondary mb-2">Current roles</p>
      {roles.length === 0 ? (
        <p className="text-sm text-secondary mb-5">No roles assigned yet.</p>
      ) : (
        <div className="divide-y divide-black/[0.05] mb-5">
          {roles.map((r) => (
            <div key={r._id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-dark truncate">{r.displayName}</p>
                  <p className="text-xs text-label truncate">
                    {r.projectIds.length === 0 ? 'All projects' : r.projectIds.map(projectName).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="ghost"
                    className="px-3 py-1 text-xs"
                    disabled={busy}
                    onClick={() => {
                      setEditingProjectsFor(r._id);
                      setEditingProjectIds(r.projectIds);
                    }}
                  >
                    Edit projects
                  </Button>
                  <button
                    aria-label="Remove role"
                    title="Remove role"
                    className="text-label hover:text-red-600 p-1.5 disabled:opacity-40"
                    disabled={busy}
                    onClick={() => handleRemove(r._id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {editingProjectsFor === r._id && (
                <div className="mt-3 pl-1">
                  <ProjectPicker projects={projects} selected={editingProjectIds} onChange={setEditingProjectIds} />
                  <div className="flex gap-2 mt-2">
                    <Button variant="dark" className="px-3.5 py-1.5 text-xs" disabled={busy} onClick={handleSaveProjects}>
                      Save
                    </Button>
                    <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => setEditingProjectsFor(null)}>
                      <X size={13} className="mr-1" /> Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-black/[0.06] pt-5">
        <p className="text-xs font-semibold text-secondary mb-2">Add a role</p>
        <RolePicker projects={projects} onAdd={handleAdd} busy={busy} />
      </div>
    </div>
  );
}
