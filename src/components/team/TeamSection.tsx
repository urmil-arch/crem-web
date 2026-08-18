import { useCallback, useEffect, useState } from 'react';
import { Check, Link2, Shield, Trash2, UserMinus, UserPlus, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { AssignListingsModal } from './AssignListingsModal';
import { AssignRolesModal } from './AssignRolesModal';
import { ApiError } from '../../lib/api';
import { listMyProjects } from '../../services/projectsApi';
import {
  approveTeamMember, assignTeamRole, changeTeamMemberRole, getTeamCounts, listTeam, listTeamRoles,
  reactivateTeamMember, rejectTeamMember, removeTeamMember, removeTeamRole, suspendTeamMember,
  updateTeamRoleProjects,
  BUILDER_ROLE_LABELS, BUILDER_STATUS_LABELS,
  type ApiTeamMember, type BuilderStatus, type TeamCounts,
} from '../../services/companiesApi';

/**
 * The account owner's team management, as a card on the dashboard rather than
 * its own page — a dedicated `/builder/team` route and nav item existed for
 * this before, but it was more page than the feature warranted. Only rendered
 * by `BuilderDashboard` when `profile.builderRole === 'OWNER'`; the server is
 * still what actually enforces that (every call here 403s for a MEMBER), this
 * is just the UI-level affordance.
 *
 * Includes organisational-role management (Site Engineer, Sales Manager,
 * ... with per-project scoping) via `AssignRolesModal` / `RolesManager` —
 * same pieces the admin console's "Edit builder" modal embeds directly.
 *
 * Deliberately no "invite a member" button: a builder joins by registering
 * themselves and picking this company, which is what proves they control the
 * phone number they will sign in with. An owner-created login could not, and
 * would either need its own verification flow or be an account whose number
 * nobody had checked.
 */

const STATUS_STYLES: Record<BuilderStatus, string> = {
  PENDING_APPROVAL: 'bg-star/15 text-star',
  ACTIVE: 'bg-green/10 text-green',
  SUSPENDED: 'bg-black/[0.06] text-secondary',
  REJECTED: 'bg-red-50 text-red-600',
};

const FILTERS: { label: string; value: BuilderStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Requests', value: 'PENDING_APPROVAL' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Suspended', value: 'SUSPENDED' },
];

export function TeamSection() {
  const [members, setMembers] = useState<ApiTeamMember[]>([]);
  const [counts, setCounts] = useState<TeamCounts | null>(null);
  const [filter, setFilter] = useState<BuilderStatus | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  /** Which row is mid-action, so only its own buttons disable rather than the whole table. */
  const [pending, setPending] = useState<string | null>(null);
  const [assigningListings, setAssigningListings] = useState<ApiTeamMember | null>(null);
  const [assigningRoles, setAssigningRoles] = useState<ApiTeamMember | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [team, c] = await Promise.all([
        listTeam({ limit: 100, status: filter === 'ALL' ? undefined : filter }),
        getTeamCounts(),
      ]);
      setMembers(team.data);
      setCounts(c);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your team');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Re-reads the whole list after any action rather than patching the row in
   * place: approving someone changes the counts, and a role change can change
   * what is allowed on *other* rows (the last-owner rule), so a local edit would
   * leave the rest of the table describing the previous state.
   */
  async function act(id: string, fn: () => Promise<unknown>) {
    if (pending) return;
    setPending(id);
    setError('');
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That action could not be completed');
    } finally {
      setPending(null);
    }
  }

  const confirmThen = (message: string, fn: () => Promise<unknown>) => () => {
    if (window.confirm(message)) return fn();
  };

  return (
    <div className="rounded-[28px] border border-black/[0.06] p-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <p className="text-sm text-secondary max-w-md">
          Everyone who can sign in for your company, and the organisational roles they hold. New
          people register themselves and appear here as a request.
        </p>
        {counts && counts.pendingApproval > 0 && (
          <span className="rounded-full bg-star/15 text-star text-xs font-medium px-3 py-1.5 shrink-0">
            {counts.pendingApproval} awaiting your approval
          </span>
        )}
      </div>

      {error && (
        <div className="mb-5 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-2 mb-5 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`text-xs font-medium rounded-full px-3.5 py-1.5 transition ${
              filter === f.value ? 'bg-dark text-white' : 'bg-black/[0.05] text-secondary hover:bg-black/[0.08]'
            }`}
          >
            {f.label}
            {f.value === 'PENDING_APPROVAL' && counts && counts.pendingApproval > 0 && (
              <span className="ml-1.5">({counts.pendingApproval})</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-secondary py-8">Loading your team...</p>
      ) : members.length === 0 ? (
        <p className="text-sm text-secondary py-8">
          {filter === 'ALL' ? 'Nobody here yet.' : 'Nobody with that status.'}
        </p>
      ) : (
        <div className="bg-white rounded-2xl border border-black/[0.06] divide-y divide-black/[0.05] overflow-hidden">
          {members.map((m) => {
            const busy = pending === m._id;
            return (
              <div key={m._id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="w-10 h-10 rounded-full bg-black/[0.04] overflow-hidden flex items-center justify-center shrink-0">
                  {m.profilePhoto ? (
                    <img src={m.profilePhoto} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-secondary text-sm font-medium">
                      {(m.name ?? m.phone).charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-dark truncate">{m.name ?? 'Unnamed'}</p>
                    {m.builderRole === 'OWNER' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium rounded-full bg-primary/10 text-primary px-2 py-0.5">
                        <Shield size={10} /> {BUILDER_ROLE_LABELS.OWNER}
                      </span>
                    )}
                    <span className={`text-[11px] font-medium rounded-full px-2 py-0.5 ${STATUS_STYLES[m.status]}`}>
                      {BUILDER_STATUS_LABELS[m.status]}
                    </span>
                    {(m.roles ?? []).map((r) => (
                      <span
                        key={r._id}
                        className="text-[11px] font-medium rounded-full bg-black/[0.05] text-secondary px-2 py-0.5"
                        title={r.projectIds.length === 0 ? 'All projects' : `${r.projectIds.length} project(s)`}
                      >
                        {r.displayName}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-label truncate">
                    {[m.designation, m.department].filter(Boolean).join(' · ') || '—'}
                    {' · '}
                    {m.phone}
                    {m.email ? ` · ${m.email}` : ''}
                  </p>
                  {m.statusReason && <p className="text-xs text-secondary mt-0.5">{m.statusReason}</p>}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {m.status === 'PENDING_APPROVAL' && (
                    <>
                      <Button
                        variant="dark"
                        className="px-3.5 py-1.5 text-xs"
                        disabled={busy}
                        onClick={() => act(m._id, () => approveTeamMember(m._id))}
                      >
                        <Check size={13} className="mr-1" /> Approve
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-3.5 py-1.5 text-xs"
                        disabled={busy}
                        onClick={confirmThen(
                          `Decline ${m.name ?? m.phone}'s request to join?`,
                          () => act(m._id, () => rejectTeamMember(m._id)),
                        )}
                      >
                        <X size={13} className="mr-1" /> Decline
                      </Button>
                    </>
                  )}

                  {m.status === 'ACTIVE' && (
                    <>
                      {m.builderRole === 'MEMBER' ? (
                        <Button
                          variant="ghost"
                          className="px-3.5 py-1.5 text-xs"
                          disabled={busy}
                          onClick={confirmThen(
                            `Make ${m.name ?? m.phone} the Owner / Managing Director? They will be able to manage the team, including you.`,
                            () => act(m._id, () => changeTeamMemberRole(m._id, 'OWNER')),
                          )}
                        >
                          <UserPlus size={13} className="mr-1" /> Make Owner / MD
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          className="px-3.5 py-1.5 text-xs"
                          disabled={busy}
                          onClick={confirmThen(
                            `Remove Owner / Managing Director access from ${m.name ?? m.phone}?`,
                            () => act(m._id, () => changeTeamMemberRole(m._id, 'MEMBER')),
                          )}
                        >
                          <UserMinus size={13} className="mr-1" /> Remove owner access
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        className="px-3.5 py-1.5 text-xs"
                        onClick={() => setAssigningRoles(m)}
                      >
                        <Shield size={13} className="mr-1" /> Roles
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-3.5 py-1.5 text-xs"
                        onClick={() => setAssigningListings(m)}
                      >
                        <Link2 size={13} className="mr-1" /> Listings
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-3.5 py-1.5 text-xs"
                        disabled={busy}
                        onClick={confirmThen(
                          `Suspend ${m.name ?? m.phone}? They will be signed out immediately and unable to sign back in.`,
                          () => act(m._id, () => suspendTeamMember(m._id)),
                        )}
                      >
                        Suspend
                      </Button>
                    </>
                  )}

                  {m.status === 'SUSPENDED' && (
                    <Button
                      variant="dark"
                      className="px-3.5 py-1.5 text-xs"
                      disabled={busy}
                      onClick={() => act(m._id, () => reactivateTeamMember(m._id))}
                    >
                      Reactivate
                    </Button>
                  )}

                  <button
                    aria-label="Remove from company"
                    title="Remove from company"
                    className="text-label hover:text-red-600 p-1.5 disabled:opacity-40"
                    disabled={busy}
                    onClick={confirmThen(
                      `Remove ${m.name ?? m.phone} from your company? This cannot be undone. Their listings and inquiry threads stay with the company.`,
                      () => act(m._id, () => removeTeamMember(m._id)),
                    )}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {counts && (
        <p className="text-xs text-label mt-4">
          {counts.total} {counts.total === 1 ? 'person' : 'people'} · {counts.owners}{' '}
          {counts.owners === 1 ? 'owner' : 'owners'} · {counts.active} active
          {counts.suspended > 0 && ` · ${counts.suspended} suspended`}
        </p>
      )}

      <AssignListingsModal member={assigningListings} onClose={() => setAssigningListings(null)} />
      <AssignRolesModal
        member={assigningRoles}
        onClose={() => setAssigningRoles(null)}
        onChanged={load}
        listRoles={listTeamRoles}
        assignRole={assignTeamRole}
        updateRoleProjects={updateTeamRoleProjects}
        removeRole={removeTeamRole}
        loadProjects={() => listMyProjects({ limit: 100 }).then((r) => r.data)}
      />
    </div>
  );
}
