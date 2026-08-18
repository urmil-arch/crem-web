import { useEffect, useRef, useState } from 'react';
import { Loader2, Check } from 'lucide-react';
import { inputClass } from '../ui/FormControls';
import { listProjects, type ApiProject } from '../../services/projectsApi';
import type { ProjectSnapshot } from '../../services/reportsApi';

/**
 * Project field with live search, so a report is wired to a real project
 * (projectId) rather than free text. Modeled on `CompanyAutocomplete`, minus
 * the inline "create new" escape hatch — a report can only bind to a project
 * that already exists, never one authored on the spot.
 *
 * Returns the whole `ApiProject` on selection, not just id/name: the caller
 * needs `name`/`locality`/`city`/`builderName`/`images[0]` to build the
 * report's `projectSnapshot` client-side, with no extra backend call.
 */

interface Props {
  query: string;
  onQueryChange: (v: string) => void;
  selected: ProjectSnapshot | null;
  onSelect: (project: ApiProject) => void;
}

export function ProjectPicker({ query, onQueryChange, selected, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ApiProject[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearchedOnce(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const t = setTimeout(() => {
      listProjects({ q, limit: 8 })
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
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  function select(p: ApiProject) {
    onSelect(p);
    setOpen(false);
  }

  const showNotFound = open && !loading && searchedOnce && results.length === 0;

  return (
    <div ref={containerRef} className="relative">
      <input
        className={inputClass}
        value={query}
        onChange={(e) => {
          onQueryChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search by project name"
      />

      {selected && (
        <p className="text-xs text-green mt-1.5 flex items-center gap-1">
          <Check size={12} /> Linked to {selected.name}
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
            results.map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => select(p)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-black/[0.03] block"
              >
                <span className="block text-sm text-dark truncate">{p.name}</span>
                <span className="block text-xs text-label truncate">
                  {p.locality}, {p.city} · {p.builderName}
                </span>
              </button>
            ))}

          {!loading && showNotFound && (
            <p className="text-xs text-secondary px-3.5 py-2.5">No project found for &ldquo;{query.trim()}&rdquo;.</p>
          )}
        </div>
      )}
    </div>
  );
}
