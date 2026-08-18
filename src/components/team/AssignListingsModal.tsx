import { useCallback, useEffect, useState } from 'react';
import { Search, Check, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { ApiError } from '../../lib/api';
import { assignListing, type ApiTeamMember } from '../../services/companiesApi';
import { listMyProjects, type ApiProject } from '../../services/projectsApi';

/**
 * Lets a company owner control which of the company's listings this one team
 * member is attributed to — assign an unassigned listing, reassign one from a
 * colleague, or unassign it. `assignListing` (companiesApi.ts) and the backend
 * endpoint behind it already existed with no caller; this is the first one.
 *
 * Fetches the whole company's listings via `listMyProjects` (scoped to the
 * owner's company server-side, not just their own submissions) rather than the
 * backend's `builder=`/`unassigned` filter param, because every row needs to
 * show all three states — this member's, unassigned, and a colleague's — at
 * once, not a single filtered slice.
 */

interface Props {
  member: ApiTeamMember | null;
  onClose: () => void;
}

export function AssignListingsModal({ member, onClose }: Props) {
  const [listings, setListings] = useState<ApiProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await listMyProjects({ limit: 100 });
      setListings(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your company's listings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!member) return;
    setLoading(true);
    setQuery('');
    void load();
  }, [member, load]);

  if (!member) return null;

  async function assign(project: ApiProject, builderId: string | null) {
    if (busyId || !member) return;
    setBusyId(project._id);
    setError('');
    try {
      await assignListing(project._id, builderId);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That assignment could not be completed');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = listings
    .filter((p) => !query || p.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const rank = (p: ApiProject) => (p.builderId === member._id ? 0 : p.builderId == null ? 1 : 2);
      return rank(a) - rank(b);
    });

  return (
    <Modal
      open={member !== null}
      onClose={onClose}
      title={`Assign listings — ${member.name ?? member.phone}`}
      wide
    >
      <div className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 mb-4">
        <Search size={15} className="text-label shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search listings"
          className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
        />
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-secondary text-sm py-8">
          <Loader2 size={16} className="animate-spin" /> Loading your company's listings…
        </div>
      ) : listings.length === 0 ? (
        <p className="text-sm text-secondary py-6">No listings yet.</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-secondary py-6">No listings match your search.</p>
      ) : (
        <div className="divide-y divide-black/[0.05]">
          {filtered.map((project) => {
            const busy = busyId === project._id;
            const isThisMember = project.builderId === member._id;
            const isUnassigned = project.builderId == null;

            return (
              <div key={project._id} className="flex items-center gap-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-dark truncate">{project.name}</p>
                  <p className="text-xs text-label truncate">
                    {project.locality}, {project.city}
                  </p>
                  {isThisMember ? (
                    <p className="text-xs text-green mt-1 flex items-center gap-1">
                      <Check size={12} /> Assigned to them
                    </p>
                  ) : isUnassigned ? (
                    <p className="text-xs text-label mt-1">Unassigned</p>
                  ) : (
                    <p className="text-xs text-label mt-1">Assigned to {project.builderName}</p>
                  )}
                </div>

                <div className="shrink-0">
                  {isThisMember && (
                    <Button
                      variant="ghost"
                      className="px-3.5 py-1.5 text-xs"
                      disabled={busy}
                      onClick={() => assign(project, null)}
                    >
                      Unassign
                    </Button>
                  )}
                  {isUnassigned && (
                    <Button
                      variant="dark"
                      className="px-3.5 py-1.5 text-xs"
                      disabled={busy}
                      onClick={() => assign(project, member._id)}
                    >
                      Assign
                    </Button>
                  )}
                  {!isThisMember && !isUnassigned && (
                    <Button
                      variant="ghost"
                      className="px-3.5 py-1.5 text-xs"
                      disabled={busy}
                      onClick={() => {
                        const ok = window.confirm(
                          `Reassign "${project.name}" from ${project.builderName} to ${member.name ?? member.phone}? ${project.builderName} will no longer be attributed to it.`,
                        );
                        if (ok) void assign(project, member._id);
                      }}
                    >
                      Reassign to them
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
