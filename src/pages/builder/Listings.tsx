import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Plus, Search, LayoutGrid, Rows3, SlidersHorizontal, Filter, ChevronDown, Check, Building2,
  CheckCircle2, Clock, FileEdit, X, PackageOpen,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/Reveal';
import { Stagger, StaggerItem } from '../../components/Stagger';
import { ListingCard } from '../../components/builder/ListingCard';
import { ListingRow } from '../../components/builder/ListingRow';
import { ListingCardSkeleton, ListingRowSkeleton } from '../../components/builder/ListingSkeleton';
import { cn } from '../../lib/utils';
import { ApiError } from '../../lib/api';
import { listMyProjects, type ApiProject } from '../../services/projectsApi';

/**
 * A builder's own listings, from the catalog service.
 *
 * `GET /projects/my` is scoped to the signed-in builder server-side — the id
 * is taken from the token, never from a query parameter, so one builder cannot
 * read another's inventory by guessing.
 *
 * Unlike the public catalogue this includes unpublished work: a builder must
 * be able to see that a submission is still in review.
 */

const STATUS_FILTERS = ['All', 'Drafts', 'In review', 'Live', 'Rejected'] as const;
type StatusFilter = typeof STATUS_FILTERS[number];

const SORTS = {
  Newest: (a: ApiProject, b: ApiProject) => b.createdAt.localeCompare(a.createdAt),
  'Most sold': (a: ApiProject, b: ApiProject) =>
    (b.totalUnits ? b.soldUnits / b.totalUnits : 0) - (a.totalUnits ? a.soldUnits / a.totalUnits : 0),
  'Most viewed': (a: ApiProject, b: ApiProject) => b.stats.views - a.stats.views,
  Name: (a: ApiProject, b: ApiProject) => a.name.localeCompare(b.name),
} as const;

type SortKey = keyof typeof SORTS;
type ViewMode = 'grid' | 'list';

/** Grid is the default; the row view stays available for scanning many at once. */
const SKELETON_COUNT = 6;

function FilterDropdown<T extends string>({
  icon: Icon, label, value, options, onChange,
}: {
  icon: LucideIcon;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'flex items-center gap-1.5 rounded-full pl-3 pr-2.5 py-2 text-xs font-medium transition',
          open ? 'bg-dark text-white' : 'bg-light text-dark hover:bg-black/[0.06]',
        )}
      >
        <Icon size={13} className={open ? 'text-white/80' : 'text-label'} />
        <span className="whitespace-nowrap">{current?.label ?? label}</span>
        <ChevronDown
          size={13}
          className={cn('transition-transform', open ? 'rotate-180 text-white/80' : 'text-label')}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 z-20 mt-1.5 min-w-[10rem] rounded-xl border border-black/[0.08] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.12)] py-1.5"
        >
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={opt.value === value}
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={cn(
                'w-full flex items-center justify-between gap-3 text-left px-3.5 py-2 text-sm transition',
                opt.value === value ? 'text-primary font-medium bg-primary/5' : 'text-dark hover:bg-black/[0.04]',
              )}
            >
              {opt.label}
              {opt.value === value && <Check size={14} className="shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BuilderListings() {
  const [status, setStatus] = useState<StatusFilter>('All');
  const [sort, setSort] = useState<SortKey>('Newest');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<ViewMode>('grid');

  const [listings, setListings] = useState<ApiProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await listMyProjects({ limit: 100 });
      setListings(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your listings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const byStatus = (p: ApiProject) => {
      if (status === 'All') return true;
      if (status === 'Drafts') return p.moderationStatus === 'DRAFT';
      if (status === 'In review') return p.moderationStatus === 'PENDING_REVIEW';
      if (status === 'Live') return p.moderationStatus === 'APPROVED' && p.listingStatus === 'ACTIVE';
      return p.moderationStatus === 'REJECTED';
    };

    return listings
      .filter(byStatus)
      .filter((p) => !query || p.name.toLowerCase().includes(query.toLowerCase()))
      .sort(SORTS[sort]);
  }, [listings, status, query, sort]);

  const liveCount = listings.filter((p) => p.moderationStatus === 'APPROVED').length;
  const reviewCount = listings.filter((p) => p.moderationStatus === 'PENDING_REVIEW').length;
  const draftCount = listings.filter((p) => p.moderationStatus === 'DRAFT').length;

  const COUNTS: Partial<Record<StatusFilter, number>> = {
    All: listings.length,
    Drafts: draftCount,
    'In review': reviewCount,
    Live: liveCount,
  };

  const SUMMARY = [
    { label: 'Total listings', value: listings.length, icon: Building2, tint: 'bg-primary/10', ink: 'text-primary' },
    { label: 'Live', value: liveCount, icon: CheckCircle2, tint: 'bg-green/10', ink: 'text-green' },
    { label: 'In review', value: reviewCount, icon: Clock, tint: 'bg-star/15', ink: 'text-star' },
    { label: 'Drafts', value: draftCount, icon: FileEdit, tint: 'bg-black/[0.05]', ink: 'text-secondary' },
  ];

  const isFiltered = status !== 'All' || query !== '';

  return (
    <div className="pt-6 pb-8 space-y-6">
      <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-dark">Listings</h1>
          <p className="text-sm text-secondary mt-2">
            Every project you have submitted, including work that is not public yet.
          </p>
        </div>
        <Link to="/builder/listings/new">
          <Button variant="dark" className="gap-2">
            <Plus size={16} />
            New listing Request
          </Button>
        </Link>
      </Reveal>

      <Reveal delay={0.05} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {SUMMARY.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="flex items-center gap-3 rounded-2xl bg-white border border-black/[0.06] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', s.tint)}>
                <Icon size={17} className={s.ink} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-label uppercase tracking-wider">{s.label}</p>
                <p className="text-xl font-semibold text-dark tabular-nums leading-tight mt-0.5">
                  {loading ? '—' : s.value}
                </p>
              </div>
            </div>
          );
        })}
      </Reveal>

      <Reveal delay={0.1}>
        <div className="rounded-2xl bg-white border border-black/[0.06] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex items-center gap-3 rounded-full bg-light px-4 py-2.5 flex-1 min-w-0">
              <Search size={16} className="text-label shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your listings"
                className="bg-transparent outline-none text-sm text-dark placeholder:text-label w-full"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-label hover:text-dark transition shrink-0"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <FilterDropdown
                icon={Filter}
                label="Status"
                value={status}
                onChange={setStatus}
                options={STATUS_FILTERS.map((option) => {
                  const count = COUNTS[option];
                  return { value: option, label: count != null && count > 0 ? `${option} (${count})` : option };
                })}
              />

              <FilterDropdown
                icon={SlidersHorizontal}
                label="Sort"
                value={sort}
                onChange={setSort}
                options={(Object.keys(SORTS) as SortKey[]).map((option) => ({ value: option, label: option }))}
              />

              <div className="flex items-center gap-1 rounded-full bg-light p-1 shrink-0">
                <button
                  onClick={() => setView('grid')}
                  aria-label="Grid view"
                  aria-pressed={view === 'grid'}
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center transition',
                    view === 'grid' ? 'bg-white text-dark shadow-sm' : 'text-label hover:text-dark',
                  )}
                >
                  <LayoutGrid size={14} />
                </button>
                <button
                  onClick={() => setView('list')}
                  aria-label="List view"
                  aria-pressed={view === 'list'}
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center transition',
                    view === 'list' ? 'bg-white text-dark shadow-sm' : 'text-label hover:text-dark',
                  )}
                >
                  <Rows3 size={14} />
                </button>
              </div>

              {isFiltered && (
                <button
                  onClick={() => { setStatus('All'); setQuery(''); }}
                  aria-label="Clear filters"
                  title="Clear filters"
                  className="text-label hover:text-dark transition shrink-0"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      </Reveal>

      {loading && (
        view === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
            {Array.from({ length: SKELETON_COUNT }, (_, i) => <ListingCardSkeleton key={i} />)}
          </div>
        ) : (
          <div className="space-y-4">
            {Array.from({ length: 4 }, (_, i) => <ListingRowSkeleton key={i} />)}
          </div>
        )
      )}

      {!loading && error && (
        <div className="rounded-2xl bg-white border border-black/[0.06] p-10 text-center">
          <p className="text-sm text-red-600">{error}</p>
          <button onClick={() => void load()} className="mt-3 text-sm text-primary font-medium">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        // Re-keyed on the active filter/sort so the cascade replays and the new
        // result set reads as arriving rather than silently swapping.
        <Stagger
          key={`${status}-${sort}-${query}-${view}`}
          className={
            view === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5'
              : 'space-y-4'
          }
        >
          {filtered.map((project) => (
            <StaggerItem key={project._id}>
              {view === 'grid' ? <ListingCard project={project} /> : <ListingRow project={project} />}
            </StaggerItem>
          ))}
        </Stagger>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-2xl bg-white border border-black/[0.06] py-16 px-6 text-center">
          <span className="w-14 h-14 rounded-2xl bg-light flex items-center justify-center mx-auto mb-4">
            <PackageOpen size={22} className="text-label" />
          </span>
          {listings.length === 0 ? (
            <>
              <p className="font-semibold text-dark">No listings yet</p>
              <p className="text-sm text-secondary mt-1.5 max-w-sm mx-auto">
                Submit your first project and it appears here straight away — live once CREM has
                verified it.
              </p>
              <Link to="/builder/listings/new" className="inline-block mt-5">
                <Button variant="dark" className="gap-2">
                  <Plus size={16} /> Create your first listing
                </Button>
              </Link>
            </>
          ) : (
            <>
              <p className="font-semibold text-dark">Nothing matches those filters</p>
              <p className="text-sm text-secondary mt-1.5">
                Try a different search term or status.
              </p>
              <button
                onClick={() => { setStatus('All'); setQuery(''); }}
                className="mt-5 text-sm font-medium text-primary"
              >
                Clear filters
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
