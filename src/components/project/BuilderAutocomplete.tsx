import { useEffect, useRef, useState } from 'react';
import { Loader2, Check } from 'lucide-react';
import { inputClass } from '../ui/FormControls';
import { searchBuilders, listBuilders, type ApiBuilderLogin } from '../../services/companiesApi';

/**
 * Builder field with live search against builder_db builders (one named
 * person, not the business), so a project is attributed to a real builder
 * login rather than a free text string.
 *
 * A `BuilderLogin` belongs to exactly one company, so selecting one is also
 * the source of truth for which company the listing belongs to — `onSelect`
 * hands back the builder's embedded `company` alongside the login itself,
 * and the caller is expected to sync its own Company field from that rather
 * than let the two drift into a contradictory pairing. When `companyId` is
 * already set, search is scoped to that company's own logins; otherwise it
 * searches cross-company, matching the admin Builders page.
 *
 * No inline create here, unlike `CompanyAutocomplete` — a builder login
 * always needs an existing company plus a phone number (see
 * `AddBuilderRequest`), which does not fit a compact picker. Staff one in
 * from the Builders page first.
 */

interface Props {
  name: string;
  builderId: string;
  companyId?: string;
  onNameChange: (name: string) => void;
  onSelect: (builder: ApiBuilderLogin) => void;
}

export function BuilderAutocomplete({ name, builderId, companyId, onNameChange, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ApiBuilderLogin[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);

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
      const request = companyId
        ? listBuilders({ companyId, search: query, limit: 6 })
        : searchBuilders(query);

      request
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
  }, [name, open, companyId]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  function selectBuilder(b: ApiBuilderLogin) {
    onSelect(b);
    setOpen(false);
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
        placeholder="e.g. Rohan Mehta"
      />

      {builderId && (
        <p className="text-xs text-green mt-1.5 flex items-center gap-1">
          <Check size={12} /> Linked to a builder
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
            results.map((b) => (
              <button
                key={b._id}
                type="button"
                onClick={() => selectBuilder(b)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] block"
              >
                <span className="block text-sm text-dark truncate">{b.name || b.phone}</span>
                <span className="block text-xs text-label truncate">
                  {[b.company.name, b.phone].filter(Boolean).join(' · ')}
                </span>
              </button>
            ))}

          {!loading && showNotFound && (
            <div className="px-3.5 py-2.5">
              <p className="text-xs text-secondary">
                No builder found for &ldquo;{name.trim()}&rdquo;
                {companyId ? ' under this company' : ''}. Add one from the Builders page first.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
