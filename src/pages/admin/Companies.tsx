import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building, MapPin, Star, Search, Plus, Pencil, Loader2, Check, X, MoreVertical, Ban,
} from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { Modal } from '../../components/ui/Modal';
import { LabeledField, TextField } from '../../components/ui/FormControls';
import { ApiError } from '../../lib/api';
import {
  listCompanies, createCompany,
  approveCompany, rejectCompany, suspendCompany,
  COMPANY_STATUS_LABELS, type ApiCompany, type CompanyStatus,
} from '../../services/companiesApi';

/**
 * Admin company management — the business record itself (moderation, RERA
 * status via `status`, trust score, rating). Individual sign-ins live on the
 * separate Builders page: a company can have more than one builder login
 * under it, and creating a company here does not create one — that is
 * staffed in separately, from Builders, once this company already exists.
 */

const STATUS_FILTERS = ['All', 'Pending approval', 'Active', 'Rejected', 'Suspended'] as const;

const STATUS_BADGE: Record<CompanyStatus, string> = {
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700',
  ACTIVE: 'bg-green/10 text-green',
  REJECTED: 'bg-red-50 text-red-700',
  SUSPENDED: 'bg-black/[0.06] text-secondary',
};

const EMPTY_FORM = { name: '', city: '', yearsInBusiness: '' };

export function AdminCompanies() {
  const [status, setStatus] = useState<typeof STATUS_FILTERS[number]>('All');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');

  const [companies, setCompanies] = useState<ApiCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const statusParam =
        status === 'All'
          ? undefined
          : (status.toUpperCase().replace(' ', '_') as CompanyStatus);
      const { data } = await listCompanies({ limit: 100, search: search || undefined, status: statusParam });
      setCompanies(data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load companies');
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!openMenuId) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenuId(null);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenuId]);

  const replaceRow = (updated: ApiCompany) =>
    setCompanies((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));

  async function approve(c: ApiCompany) {
    setOpenMenuId(null);
    try {
      const { status: next } = await approveCompany(c._id);
      replaceRow({ ...c, status: next });
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not approve this company');
    }
  }

  async function reject(c: ApiCompany) {
    setOpenMenuId(null);
    const reason = window.prompt(`Why is "${c.name}" being rejected?`);
    if (!reason?.trim()) return;
    try {
      const { status: next } = await rejectCompany(c._id, reason.trim());
      replaceRow({ ...c, status: next });
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not reject this company');
    }
  }

  async function suspend(c: ApiCompany) {
    setOpenMenuId(null);
    const reason = window.prompt(`Why is "${c.name}" being suspended?`);
    if (!reason?.trim()) return;
    try {
      const { status: next } = await suspendCompany(c._id, reason.trim());
      replaceRow({ ...c, status: next });
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Could not suspend this company');
    }
  }

  function openForm() {
    setForm(EMPTY_FORM);
    setSaveError('');
    setFormOpen(true);
  }

  const canSave = form.name.trim().length >= 2;

  async function save() {
    if (!canSave || saving) return;
    setSaveError('');
    try {
      setSaving(true);
      await createCompany({
        name: form.name.trim(),
        city: form.city.trim() || undefined,
        yearsInBusiness: form.yearsInBusiness.trim() ? Number(form.yearsInBusiness) : undefined,
      });
      await load();
      setFormOpen(false);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Could not create this company');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pb-8">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Companies</h1>
          <p className="text-sm text-secondary mt-2">
            {loading ? 'Loading…' : `${companies.length} compan${companies.length === 1 ? 'y' : 'ies'} on the platform`}
          </p>
        </div>
        <button
          onClick={openForm}
          className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-full bg-dark text-white hover:bg-dark/90 transition shrink-0"
        >
          <Plus size={16} /> Add company
        </button>
      </Reveal>

      <Reveal delay={0.05} className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
        <div className="flex items-center gap-3 border border-black/10 rounded-full px-4 py-2.5 flex-1">
          <Search size={16} className="text-label shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company name"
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {companies.map((c, i) => (
            <Reveal key={c._id} delay={Math.min(i, 5) * 0.05}>
              <div className="rounded-[24px] border border-black/[0.06] p-6 relative">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-black/[0.06] text-dark flex items-center justify-center shrink-0">
                    <Building size={18} />
                  </span>
                  <Link to={`/admin/companies/${c._id}`} className="min-w-0 flex-1 group">
                    <p className="font-semibold text-dark tracking-heading truncate group-hover:underline">{c.name}</p>
                    {c.city && (
                      <p className="text-xs text-secondary flex items-center gap-1 mt-0.5">
                        <MapPin size={12} />
                        {c.city}
                      </p>
                    )}
                  </Link>
                  <span className={`text-xs font-medium rounded-full px-3 py-1 shrink-0 ${STATUS_BADGE[c.status]}`}>
                    {COMPANY_STATUS_LABELS[c.status]}
                  </span>

                  {c.status === 'PENDING_APPROVAL' && (
                    <span className="inline-flex gap-1 shrink-0">
                      <button
                        onClick={() => void approve(c)}
                        title="Approve"
                        className="w-7 h-7 rounded-full flex items-center justify-center text-green hover:bg-green/10"
                      >
                        <Check size={15} />
                      </button>
                      <button
                        onClick={() => void reject(c)}
                        title="Reject"
                        className="w-7 h-7 rounded-full flex items-center justify-center text-red-600 hover:bg-red-50"
                      >
                        <X size={15} />
                      </button>
                    </span>
                  )}

                  <div className="relative shrink-0">
                    <button
                      onClick={() => setOpenMenuId(openMenuId === c._id ? null : c._id)}
                      aria-label="Company actions"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
                    >
                      <MoreVertical size={16} />
                    </button>
                    {openMenuId === c._id && (
                      <div
                        ref={menuRef}
                        className="absolute right-0 top-9 z-10 w-44 rounded-xl border border-black/[0.06] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.1)] py-1.5 text-left"
                      >
                        {c.status !== 'ACTIVE' && (
                          <button
                            onClick={() => void approve(c)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03] w-full"
                          >
                            <Check size={14} /> Approve
                          </button>
                        )}
                        {c.status === 'ACTIVE' && (
                          <button
                            onClick={() => void suspend(c)}
                            className="flex items-center gap-2 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 w-full"
                          >
                            <Ban size={14} /> Suspend
                          </button>
                        )}
                        <Link
                          to={`/admin/companies/${c._id}`}
                          onClick={() => setOpenMenuId(null)}
                          className="flex items-center gap-2 px-3.5 py-2 text-sm text-dark hover:bg-black/[0.03]"
                        >
                          <Pencil size={14} /> Edit
                        </Link>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-5">
                  <div>
                    <p className="text-xs text-label uppercase tracking-wide">Rating</p>
                    <p className="font-semibold text-dark mt-1 flex items-center gap-1">
                      <Star size={13} className="text-star" fill="currentColor" />
                      {c.rating.average || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-label uppercase tracking-wide">Years in business</p>
                    <p className="font-semibold text-dark mt-1">
                      {c.yearsInBusiness ?? '—'}
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-secondary text-sm p-5">
            <Loader2 size={15} className="animate-spin" /> Loading companies…
          </div>
        )}
        {!loading && loadError && (
          <div className="p-5 text-sm">
            <p className="text-red-600">{loadError}</p>
            <button onClick={() => void load()} className="mt-2 text-primary font-medium">Try again</button>
          </div>
        )}
        {!loading && !loadError && companies.length === 0 && (
          <p className="text-secondary text-sm p-5">
            {search || status !== 'All' ? 'No companies match your filters.' : 'No companies yet. Add the first one.'}
          </p>
        )}
      </Reveal>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Add company"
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
              onClick={() => void save()}
              disabled={!canSave || saving}
              className="text-sm font-medium px-4 py-2 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 disabled:hover:bg-dark transition"
            >
              {saving ? 'Adding…' : 'Add company'}
            </button>
          </>
        }
      >
        <LabeledField label="Name" required>
          <TextField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="e.g. Rivca Developers" />
        </LabeledField>
        <LabeledField label="City" hint="Optional">
          <TextField value={form.city} onChange={(v) => setForm((f) => ({ ...f, city: v }))} />
        </LabeledField>
        <LabeledField label="Years in business" hint="Optional">
          <TextField value={form.yearsInBusiness} onChange={(v) => setForm((f) => ({ ...f, yearsInBusiness: v }))} placeholder="e.g. 8" />
        </LabeledField>
        <p className="text-xs text-label -mt-2">
          A company created here has no sign-in yet — add a builder login for it from the Builders page.
        </p>
      </Modal>
    </div>
  );
}
