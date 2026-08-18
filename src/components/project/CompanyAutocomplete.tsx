import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Loader2, Building2, Check } from 'lucide-react';
import { inputClass } from '../ui/FormControls';
import {
  searchCompanies, createCompany, COMPANY_STATUS_LABELS, type ApiCompany,
} from '../../services/companiesApi';
import { ApiError } from '../../lib/api';

/**
 * Company field with live search against builder_db companies, so a project
 * (or a builder login) is attributed to a real company (companyId) rather
 * than a free text string that merely happens to look right.
 *
 * When nothing matches, this creates a bare company inline (name, city, no
 * phone required) — unless `allowCreate` is false, in which case only
 * existing companies can be selected (used by the admin Builders page: a
 * login always needs an existing company, and company creation now has its
 * own page). A company can exist with zero builder logins; one is staffed in
 * separately, whenever the company's own people are ready to sign in. That is
 * deliberately a different action from this one: this field only needs to
 * know WHICH business a listing (or login) belongs to, not who logs in on
 * its behalf.
 *
 * Selecting a suggestion sets both the display name and companyId; editing
 * the text afterward clears companyId. The free-typed "leave it blank for
 * Unassigned" path is unchanged.
 */

interface Props {
  name: string;
  companyId: string;
  onNameChange: (name: string) => void;
  onSelect: (company: { _id: string; name: string }) => void;
  /** Default true. Set false to require an existing company — no inline create. */
  allowCreate?: boolean;
}

interface CreateForm {
  city: string;
  yearsInBusiness: string;
}

const EMPTY_CREATE: CreateForm = { city: '', yearsInBusiness: '' };

function MiniField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-secondary mb-1">{label}</span>
      {children}
    </label>
  );
}

export function CompanyAutocomplete({ name, companyId, onNameChange, onSelect, allowCreate = true }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ApiCompany[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateForm>(EMPTY_CREATE);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Debounced search — a keystroke should not fire a request per character.
  useEffect(() => {
    if (!open) return;
    const query = name.trim();
    if (query.length < 2) {
      setResults([]);
      setSearchedOnce(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const t = setTimeout(() => {
      searchCompanies(query)
        .then(({ data }) => {
          if (cancelled) return;
          setResults(data);
          setSearchedOnce(true);
        })
        .catch(() => {
          if (cancelled) return;
          setResults([]);
          setSearchedOnce(true);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [name, open]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setCreateOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  function selectCompany(c: ApiCompany) {
    onSelect({ _id: c._id, name: c.name });
    setOpen(false);
    setCreateOpen(false);
  }

  function startCreate() {
    setCreateForm(EMPTY_CREATE);
    setCreateError('');
    setCreateOpen(true);
  }

  async function submitCreate() {
    if (creating) return;

    const companyName = name.trim();
    if (companyName.length < 2) return setCreateError('Company name is required.');

    setCreateError('');
    try {
      setCreating(true);
      const company = await createCompany({
        name: companyName,
        city: createForm.city.trim() || undefined,
        yearsInBusiness: createForm.yearsInBusiness.trim() ? Number(createForm.yearsInBusiness) : undefined,
      });
      onSelect({ _id: company._id, name: company.name });
      setCreateOpen(false);
      setOpen(false);
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'Could not create this company');
    } finally {
      setCreating(false);
    }
  }

  const showNotFound = open && !loading && searchedOnce && results.length === 0;

  return (
    <div ref={containerRef} className="relative">
      <input
        className={inputClass}
        value={name}
        onChange={(e) => {
          onNameChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="e.g. Rivca Developers"
      />

      {companyId && (
        <p className="text-xs text-green mt-1.5 flex items-center gap-1">
          <Check size={12} /> Linked to a company
        </p>
      )}

      {open && (loading || results.length > 0 || showNotFound) && (
        <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-black/[0.08] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.1)] py-1.5 max-h-72 overflow-y-auto">
          {loading && (
            <div className="flex items-center gap-2 text-xs text-secondary px-3.5 py-2.5">
              <Loader2 size={13} className="animate-spin" /> Searching…
            </div>
          )}

          {!loading &&
            results.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => selectCompany(c)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] block"
              >
                <span className="block text-sm text-dark truncate">{c.name}</span>
                <span className="block text-xs text-label truncate">
                  {[c.city, COMPANY_STATUS_LABELS[c.status]].filter(Boolean).join(' · ')}
                </span>
              </button>
            ))}

          {!loading && showNotFound && !createOpen && (
            <div className="px-3.5 py-2.5">
              <p className="text-xs text-secondary mb-2">
                {allowCreate
                  ? <>No company found for &ldquo;{name.trim()}&rdquo;.</>
                  : <>No company found for &ldquo;{name.trim()}&rdquo;. Add it on the Companies page first.</>}
              </p>
              {allowCreate && (
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  <Building2 size={13} /> Create &ldquo;{name.trim()}&rdquo; as a new company
                </button>
              )}
            </div>
          )}

          {createOpen && (
            <div className="px-3.5 py-3 border-t border-black/[0.06] space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <MiniField label="City (optional)">
                  <input
                    className={inputClass}
                    value={createForm.city}
                    onChange={(e) => setCreateForm((f) => ({ ...f, city: e.target.value }))}
                  />
                </MiniField>
                <MiniField label="Years in business (optional)">
                  <input
                    className={inputClass}
                    value={createForm.yearsInBusiness}
                    onChange={(e) => setCreateForm((f) => ({ ...f, yearsInBusiness: e.target.value }))}
                    placeholder="e.g. 8"
                  />
                </MiniField>
              </div>
              {createError && <p className="text-xs text-red-600">{createError}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-xs font-medium px-3 py-1.5 rounded-full text-secondary hover:text-dark"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void submitCreate()}
                  disabled={creating}
                  className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-dark text-white hover:bg-dark/90 disabled:opacity-40 transition"
                >
                  {creating ? 'Creating…' : 'Create company'}
                </button>
              </div>
              <p className="text-[11px] text-label">
                This links the project immediately. Add a login for this company later from the Builders page,
                whenever their own staff are ready to sign in.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
