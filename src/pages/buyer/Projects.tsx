import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal, Bed, Bath, Ruler, Loader2, Building2, MapPin } from 'lucide-react';
import { Masonry, type MasonryItem } from '../../components/Masonry';
import { Reveal } from '../../components/Reveal';
import { FavoriteButton } from '../../components/FavoriteButton';
import { useImpressionTracking } from '../../lib/useImpressionTracking';
import { ApiError } from '../../lib/api';
import { isSignedIn } from '../../lib/session';
import { useProfile } from '../../lib/useProfile';
import { listProjects, suggestProjects, type ApiProject, type ApiSuggestion } from '../../services/projectsApi';
import { listMyFavoriteIds } from '../../services/favoritesApi';
import { track, installActivityFlush, projectContext, type ActivityContext } from '../../services/activityApi';
import { getRecommended, type RecommendedProject } from '../../services/recommendationsApi';
import { addRecentSearch } from '../../services/auth';

/**
 * Public project catalogue — served entirely from the catalog service.
 *
 * The endpoint is anonymous and returns only APPROVED + ACTIVE projects; that
 * filter is applied server-side, so nothing unpublished can reach this page
 * even by manipulating query parameters.
 *
 * Filtering happens on the server too, rather than fetching everything and
 * narrowing in the browser: the catalogue will not stay small enough for that,
 * and the budget/BHK indexes exist precisely so the database does this work.
 */

const STATUS_FILTERS = ['All', 'New Launch', 'Under Construction', 'Ready to Move'] as const;
const BHK_FILTERS = ['Any', '2 BHK', '3 BHK', '4 BHK'] as const;
const CARD_HEIGHTS = [760, 860, 920, 800];

const BHK_IN_TEXT = /(\d+)\s*-?\s*bhk\b/i;

/**
 * The free-text box feeds a MongoDB $text search over name/locality/city, which has no way to
 * match a typed "3 BHK" — so a BHK phrase left in `q` ANDs a real bhk=3 match against a guaranteed
 * empty text match and zeroes out the results. Pull it out here and fold it into the numeric filter
 * instead (unless a chip already set one explicitly).
 */
function splitBhkFromQuery(text: string): { bhk: number | null; text: string } {
  const match = text.match(BHK_IN_TEXT);
  if (!match) return { bhk: null, text };
  return { bhk: parseInt(match[1], 10), text: text.replace(match[0], '').trim() };
}

/** 2-3 max, per the ask — just enough to float to the top of the grid without dominating it. */
const RECOMMENDED_COUNT = 3;
const RECOMMENDED_SOURCE = 'projects_recommended';

/**
 * What the badge is allowed to claim.
 *
 * The endpoint answers for anonymous visitors too, and it answers well — with no profile the
 * ranking falls through to quality, freshness and popularity. That is a real ordering and worth
 * showing a first-time visitor, who would otherwise get no signal at all. What it is not is
 * personalization, and "Recommended" said to someone the platform has never seen is a claim
 * with nothing behind it. The server reports which of the two it served; this only labels it.
 */
const RECOMMENDED_LABEL = { personalized: 'Recommended', generic: 'Trending now' } as const;

/** What the ledger records when a recommended card (blended into the grid) is seen or clicked. */
function recommendedContext(project: ApiProject, rec?: RecommendedProject): ActivityContext {
  return projectContext(project, RECOMMENDED_SOURCE, {
    // Echoed straight back from the slate. Position is the single biggest confound in any
    // click-through number, so an impression that does not carry it cannot be compared with
    // one from another slot — see ActivityContext.rank.
    rank: rec?.rank ?? null,
    exploration: rec?.exploration ?? null,
  });
}

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=70';

const LAKH = 100_000;

/** Rupees to the compact Indian form used on cards. */
function formatMoney(rupees?: number | null): string {
  if (rupees == null) return '—';
  if (rupees >= 10_000_000) return `₹${Number((rupees / 10_000_000).toFixed(2))}Cr`;
  return `₹${Number((rupees / LAKH).toFixed(2))}L`;
}

const formatBhk = (bhk: number[]): string =>
  bhk.length ? `${bhk.slice(0, 2).join(', ')} BHK` : '—';

const formatArea = (a: ApiProject['areaSqft']): string => {
  if (!a || (a.min == null && a.max == null)) return '—';
  if (a.min != null && a.max != null && a.min !== a.max) {
    return `${a.min.toLocaleString('en-IN')} - ${a.max.toLocaleString('en-IN')} sqft`;
  }
  return `${((a.min ?? a.max) as number).toLocaleString('en-IN')} sqft`;
};

const BADGE_LABELS: Record<string, string> = {
  MOST_LOVED: 'Most Loved',
  HIGHLY_VIEWED: 'Highly Viewed',
  NEW_LAUNCH: 'New Launch',
};

interface ProjectMasonryItem extends MasonryItem {
  project: ApiProject;
  /** Set when this card came out of the recommender — carries its slot, reasons and score. */
  recommendation: RecommendedProject | null;
}

function ProjectOverlay({
  project,
  recommendation,
  isFavorited,
  onToggleFavorite,
}: {
  project: ApiProject;
  recommendation: RecommendedProject | null;
  isFavorited: boolean;
  onToggleFavorite: (projectId: string, isFavorited: boolean) => void;
}) {
  const isRecommended = recommendation !== null;

  // Both badges, not one. These say different things and the listing's own badge is the more
  // persuasive of the two: "Most Loved" and "New Launch" are social proof and scarcity, which
  // is precisely what a buyer weighs, while "Recommended" only explains why the card is here.
  // The previous version dropped the listing's badge whenever the recommender picked it, so the
  // best-performing listings quietly lost their strongest label exactly when they were promoted.
  const ownBadge = project.badge
    ? BADGE_LABELS[project.badge] ?? project.badge
    : project.isNewLaunch ? 'New Launch' : null;
  const recommendedBadge = isRecommended
    ? recommendation.personalized ? RECOMMENDED_LABEL.personalized : RECOMMENDED_LABEL.generic
    : null;

  // Only recommended cards report impressions — that signal exists to measure the recommender,
  // and firing it for every card on the page would drown it in noise the analytics can't use.
  const context = useMemo(
    () => recommendedContext(project, recommendation ?? undefined),
    [project, recommendation],
  );
  const setNode = useImpressionTracking(isRecommended ? project._id : null, context);

  // At most two. These sit above the price on a card that is already dense, and a third line
  // pushes the specs row off the bottom of the shorter cards in the masonry.
  const reasons = recommendation?.matchReasons.slice(0, 2) ?? [];

  return (
    <>
      <div
        ref={setNode}
        className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30 pointer-events-none"
      />

      <div className="absolute top-3 left-3 right-14 flex flex-wrap gap-1.5">
        {recommendedBadge && (
          <span className="text-xs font-medium text-white bg-primary/80 backdrop-blur-sm rounded-full px-3 py-1">
            {recommendedBadge}
          </span>
        )}
        {ownBadge && (
          <span className="text-xs font-medium text-white bg-black/40 backdrop-blur-sm rounded-full px-3 py-1">
            {ownBadge}
          </span>
        )}
      </div>

      <FavoriteButton
        projectId={project._id}
        isFavorited={isFavorited}
        onToggle={onToggleFavorite}
        className="absolute top-3 right-3"
      />

      <div className="absolute bottom-0 left-0 right-0 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-white font-semibold text-base truncate">{project.name}</h3>
          <span className="text-white font-semibold text-base shrink-0">{formatMoney(project.price?.min)}</span>
        </div>
        <p className="text-white/70 text-xs mt-1 truncate">
          {project.locality}, {project.city}
        </p>

        {/* The server computes these from the score components that actually fired, so they
            describe the real ranking. A promoted card that cannot say why it was promoted is
            indistinguishable from a paid slot, and a buyer who can't tell trusts neither. */}
        {reasons.length > 0 && (
          <p className="text-white/85 text-xs mt-1.5 truncate">{reasons.join(' · ')}</p>
        )}

        <div className="h-px bg-white/15 my-3" />
        <div className="flex items-center justify-between text-white/80 text-xs">
          <span className="flex items-center gap-1.5">
            <Bed size={14} /> {formatBhk(project.bhk)}
          </span>
          <span className="flex items-center gap-1.5">
            <Bath size={14} /> {project.baths ?? project.bhk[0] ?? '—'}
          </span>
          <span className="flex items-center gap-1.5">
            <Ruler size={14} /> {formatArea(project.areaSqft)}
          </span>
        </div>
      </div>
    </>
  );
}

export function BuyerProjects() {
  const [status, setStatus] = useState<typeof STATUS_FILTERS[number]>('All');
  const [bhk, setBhk] = useState<typeof BHK_FILTERS[number]>('Any');
  const [query, setQuery] = useState('');
  // Debounced separately so a keystroke does not fire a request per character.
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [projects, setProjects] = useState<ApiProject[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const [suggestions, setSuggestions] = useState<ApiSuggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);

  // Blended into the grid below rather than shown as its own strip, and fetched for signed-out
  // visitors too. The objection to doing that was never the ranking — the backend's stranger
  // tier is a sound quality-and-popularity ordering, and a first-time visitor getting *no*
  // signal is strictly worse than getting that one. The objection was the word "Recommended",
  // which is a claim about knowing the buyer. The server now says which tier it served and the
  // badge labels it accordingly, so the ranking can be shown without the claim.
  const [recommended, setRecommended] = useState<RecommendedProject[]>([]);

  const navigate = useNavigate();

  // `useProfile` rather than a one-off `getUser()` snapshot: `addRecentSearch` updates the
  // cached profile on every search, and this should reflect that without a page refresh.
  const recentSearches = (useProfile()?.recentSearches ?? []).slice(0, 3);
  const showRecentSearches = searchFocused && query.trim() === '' && recentSearches.length > 0;
  // The suggestion threshold the whole dropdown is gated on — BHK matching is local and
  // instant, project/location matches lag behind it by the debounce below.
  const showSuggestions = searchFocused && query.trim().length >= 3;

  const bhkSuggestions = useMemo(
    () => {
      const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, '');
      return BHK_FILTERS.filter((option) => option !== 'Any')
        .filter((option) => option.toLowerCase().replace(/\s+/g, '').includes(normalizedQuery));
    },
    [query],
  );
  const projectSuggestions = suggestions.filter((s) => s.type === 'PROJECT');
  const locationSuggestions = suggestions.filter((s) => s.type === 'LOCATION');

  /** The one place a search is written to history — an explicit pick or an Enter, never a keystroke. */
  function commitSearch(term: string) {
    const trimmed = term.trim();
    if (!trimmed || !isSignedIn()) return;
    addRecentSearch(trimmed).catch((err: unknown) => {
      console.warn('Could not record recent search', err);
    });
  }

  function pickRecentSearch(term: string) {
    setQuery(term);
    setSearchFocused(false);
    commitSearch(term);
  }

  function pickBhkSuggestion(option: Exclude<typeof BHK_FILTERS[number], 'Any'>) {
    setBhk(option);
    setQuery('');
    setSearchFocused(false);
    commitSearch(option);
  }

  function pickLocationSuggestion(suggestion: ApiSuggestion) {
    setQuery(suggestion.label);
    setSearchFocused(false);
    commitSearch(suggestion.label);
  }

  function pickProjectSuggestion(suggestion: ApiSuggestion) {
    setSearchFocused(false);
    commitSearch(suggestion.label);
    navigate(`/projects/${suggestion.slug}`);
  }

  function handleSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter' || !query.trim()) return;
    e.preventDefault();
    setSearchFocused(false);
    commitSearch(query);
    e.currentTarget.blur();
  }

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Same debounce as the catalogue fetch below — one settled keystroke pause, one round trip.
  useEffect(() => {
    if (search.length < 3) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setSuggestLoading(true);
    suggestProjects(search)
      .then((rows) => { if (!cancelled) setSuggestions(rows); })
      .catch((err: unknown) => {
        console.warn('Could not load suggestions', err);
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => { if (!cancelled) setSuggestLoading(false); });
    return () => { cancelled = true; };
  }, [search]);

  // Signed-out visitors can browse this page freely — an authenticated call fired on passive
  // page load would otherwise bounce them to /login through the 401 interceptor in lib/api.ts.
  useEffect(() => {
    if (!isSignedIn()) return;
    let cancelled = false;
    listMyFavoriteIds()
      .then((ids) => { if (!cancelled) setFavoriteIds(new Set(ids)); })
      .catch((err) => console.warn('Could not load favorites', err));
    return () => { cancelled = true; };
  }, []);

  function handleToggleFavorite(projectId: string, favorited: boolean) {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (favorited) next.add(projectId);
      else next.delete(projectId);
      return next;
    });
  }

  // No `isSignedIn` gate: `/projects/recommended` is an anonymous-allowed endpoint, so this
  // cannot trip the 401 interceptor the way the favorites fetch above would.
  useEffect(() => {
    let cancelled = false;
    getRecommended(RECOMMENDED_COUNT)
      .then((items) => { if (!cancelled) setRecommended(items); })
      .catch(() => {
        // The catalogue stands on its own — a failed fetch just means nothing floats to the
        // front, not an error a buyer who came here to search can do anything about.
        if (!cancelled) setRecommended([]);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => installActivityFlush(), []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError('');

      try {
        const { bhk: bhkFromText, text: queryText } = splitBhkFromQuery(search);
        const effectiveBhk = bhk === 'Any' ? bhkFromText ?? undefined : parseInt(bhk, 10);

        const { data, pagination } = await listProjects({
          limit: 60,
          q: queryText || undefined,
          bhk: effectiveBhk,
          // 'New Launch' is a flag rather than a construction stage, so it
          // cannot be sent as constructionStatus — it is filtered below.
          constructionStatus:
            status === 'Under Construction' ? 'UNDER_CONSTRUCTION'
              : status === 'Ready to Move' ? 'READY_TO_MOVE'
                : undefined,
        });

        // A slow earlier request must not overwrite a newer result.
        if (cancelled) return;

        const rows = status === 'New Launch' ? data.filter((p) => p.isNewLaunch) : data;
        setProjects(rows);
        setTotal(status === 'New Launch' ? rows.length : pagination.total);

        // Recorded after a successful load, and only when something was actually filtered —
        // the unfiltered first render says nothing about what this buyer wants. `search` is
        // already debounced, so this fires once per settled query rather than per keystroke.
        if (search || bhk !== 'Any' || status !== 'All') {
          track(search ? 'SEARCH' : 'FILTER_APPLY', null, {
            bhk: effectiveBhk == null ? null : [effectiveBhk],
            constructionStatus:
              status === 'Under Construction' ? 'UNDER_CONSTRUCTION'
                : status === 'Ready to Move' ? 'READY_TO_MOVE'
                  : null,
            source: 'catalogue_filters',
          });
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load projects');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    return () => { cancelled = true; };
  }, [status, bhk, search]);

  const masonryItems = useMemo<ProjectMasonryItem[]>(
    () => {
      // Only reorders what the current filters already surfaced — a recommended 4BHK does not
      // get injected into a "2 BHK" filter it would never have matched on its own. Recommended
      // hits float to the front in the server's slot order (`rank`), which is also the order the
      // impressions report, so what the analytics sees as slot 1 is what the buyer saw first.
      const byId = new Map(recommended.map((r) => [r.project._id, r]));
      const ordered = byId.size === 0
        ? projects
        : [...projects].sort((a, b) => {
            const ra = byId.get(a._id)?.rank;
            const rb = byId.get(b._id)?.rank;
            if (ra != null && rb != null) return ra - rb;
            if (ra != null) return -1;
            if (rb != null) return 1;
            return 0;
          });

      return ordered.map((project, i) => ({
        id: project._id,
        // Projects created through the admin form have no photos yet.
        img: project.images[0]?.url ?? PLACEHOLDER,
        url: `/projects/${project.slug ?? project._id}`,
        height: CARD_HEIGHTS[i % CARD_HEIGHTS.length],
        project,
        recommendation: byId.get(project._id) ?? null,
      }));
    },
    [projects, recommended],
  );

  return (
    <div className="pt-6 pb-8">
      <Reveal className="mb-10">
        <h1 className="text-5xl font-bold tracking-tighter text-dark mb-8">
          <span className="text-label">|</span>All Projects
        </h1>
        <div className="flex items-center gap-4">
          <div className="flex-1 h-px bg-black/10" />
          <span className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-label shrink-0">
            <SlidersHorizontal size={14} />
          </span>
          <p className="text-sm text-secondary max-w-sm leading-relaxed">
            Every listing here carries independent site verification, RERA compliance checks, and a trust score.
          </p>
        </div>
      </Reveal>

      <div className="relative mb-6">
        <Reveal delay={0.1} className="flex items-center gap-3 border border-black/10 rounded-full px-5 py-3.5">
          <Search size={18} className="text-label" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search by project or locality"
            className="bg-transparent outline-none text-base text-dark placeholder:text-label flex-1"
          />
          {loading && <Loader2 size={16} className="animate-spin text-label" />}
        </Reveal>

        {showRecentSearches && (
          <div className="absolute left-0 right-0 top-full mt-2 z-10 rounded-2xl border border-black/10 bg-white shadow-lg p-2">
            <p className="text-xs text-label px-3 pt-1 pb-2">Recent searches</p>
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                // Keeps focus on the input so the click registers before `onBlur` would
                // otherwise close this dropdown out from under it.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pickRecentSearch(term)}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-dark hover:bg-black/5"
              >
                <Search size={14} className="text-label" />
                {term}
              </button>
            ))}
          </div>
        )}

        {showSuggestions && (
          <div className="absolute left-0 right-0 top-full mt-2 z-10 max-h-96 overflow-y-auto rounded-2xl border border-black/10 bg-white shadow-lg p-2">
            {bhkSuggestions.length > 0 && (
              <div className="mb-1">
                <p className="text-xs text-label px-3 pt-1 pb-2">Suggestion</p>
                {bhkSuggestions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickBhkSuggestion(option)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-dark hover:bg-black/5"
                  >
                    <Bed size={14} className="text-label" />
                    {option}
                  </button>
                ))}
              </div>
            )}

            {projectSuggestions.length > 0 && (
              <div className="mb-1">
                <p className="text-xs text-label px-3 pt-1 pb-2">Projects</p>
                {projectSuggestions.map((suggestion) => (
                  <button
                    key={`project-${suggestion.value}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickProjectSuggestion(suggestion)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-dark hover:bg-black/5"
                  >
                    <Building2 size={14} className="text-label" />
                    {suggestion.label}
                  </button>
                ))}
              </div>
            )}

            {locationSuggestions.length > 0 && (
              <div>
                <p className="text-xs text-label px-3 pt-1 pb-2">Locations</p>
                {locationSuggestions.map((suggestion) => (
                  <button
                    key={`location-${suggestion.value}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickLocationSuggestion(suggestion)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-dark hover:bg-black/5"
                  >
                    <MapPin size={14} className="text-label" />
                    {suggestion.label}
                  </button>
                ))}
              </div>
            )}

            {suggestLoading && suggestions.length === 0 && (
              <p className="flex items-center gap-2 text-sm text-secondary px-3 py-2">
                <Loader2 size={14} className="animate-spin" /> Searching…
              </p>
            )}

            {!suggestLoading && bhkSuggestions.length === 0 && suggestions.length === 0 && (
              <p className="text-sm text-secondary px-3 py-2">No matches</p>
            )}
          </div>
        )}
      </div>

      <Reveal delay={0.15} className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-10">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option}
              onClick={() => setStatus(option)}
              className={`text-sm font-medium px-4 py-1.5 rounded-full border transition ${
                status === option ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-wrap gap-2">
            {/* These were inert labels before — they filter for real now. */}
            {BHK_FILTERS.map((option) => (
              <button
                key={option}
                onClick={() => setBhk(option)}
                className={`text-sm px-3 py-1.5 rounded-full border transition ${
                  bhk === option ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <span className="text-sm text-secondary whitespace-nowrap">
            {loading ? '…' : `${total} result${total === 1 ? '' : 's'}`}
          </span>
        </div>
      </Reveal>

      {error && (
        <div className="text-sm">
          <p className="text-red-600">{error}</p>
          <button onClick={() => setSearch((s) => s)} className="mt-2 text-primary font-medium">Try again</button>
        </div>
      )}

      {!error && loading && projects.length === 0 && (
        <div className="flex items-center gap-2 text-secondary text-sm py-10">
          <Loader2 size={16} className="animate-spin" /> Loading projects…
        </div>
      )}

      {!error && !loading && masonryItems.length === 0 && (
        <p className="text-secondary py-10">No projects match your filters.</p>
      )}

      {masonryItems.length > 0 && (
        <Masonry
          items={masonryItems}
          animateFrom="bottom"
          scaleOnHover
          hoverScale={0.97}
          blurToFocus
          onItemClick={(item) => {
            if (item.recommendation) {
              track('CARD_CLICK', item.project._id, recommendedContext(item.project, item.recommendation));
            }
          }}
          renderOverlay={(item) => (
            <ProjectOverlay
              project={item.project}
              recommendation={item.recommendation}
              isFavorited={favoriteIds.has(item.project._id)}
              onToggleFavorite={handleToggleFavorite}
            />
          )}
        />
      )}
    </div>
  );
}
