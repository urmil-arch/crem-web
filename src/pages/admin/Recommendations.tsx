import { useEffect, useMemo, useState } from 'react';
import { Search, Loader2, Sparkles, AlertTriangle } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { ApiError } from '../../lib/api';
import { formatRupeesCompact, formatRelativeTime } from '../../lib/format';
import {
  getRecommendationAnalytics,
  getBuyerTasteProfile,
  getBuyerActivity,
  previewRecommendations,
  type RecommendationAnalytics,
  type TasteProfile,
  type BuyerActivity,
  type Count,
} from '../../services/recommendationAnalyticsApi';
import { listUsers, type ApiUser } from '../../services/usersApi';
import type { RecommendedProject } from '../../services/recommendationsApi';

/**
 * Admin view of the recommendation system — how it is doing overall, and what any one buyer is
 * actually being shown.
 *
 * The page is arranged around the distinction between activity and quality, because those are
 * easy to confuse and only one of them means anything. Impressions and signal volume say how
 * busy the system is; coverage, click-through and conversion say whether it works. A system
 * showing a million cards nobody clicks is failing, and a dashboard that led with the million
 * would report it as a triumph — so the health row comes first and the volume chart comes last.
 */

const WINDOWS = [7, 30, 90] as const;

/** Below this, a rate is being computed from too little traffic to mean anything. */
const MIN_SAMPLE = 30;

export function AdminRecommendations() {
  const [windowDays, setWindowDays] = useState<(typeof WINDOWS)[number]>(30);
  const [analytics, setAnalytics] = useState<RecommendationAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getRecommendationAnalytics(windowDays)
      .then((data) => { if (!cancelled) setAnalytics(data); })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load analytics');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [windowDays]);

  return (
    <div className="pb-16">
      <Reveal className="mb-8">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold tracking-tighter text-dark">Recommendations</h1>
            <p className="text-sm text-secondary mt-1 max-w-xl">
              How the buyer home page's picks are performing, and what any single buyer is being
              shown right now.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-black/[0.03] rounded-full p-1">
            {WINDOWS.map((w) => (
              <button
                key={w}
                onClick={() => setWindowDays(w)}
                className={`text-xs font-medium px-3 py-1.5 rounded-full transition whitespace-nowrap ${
                  windowDays === w ? 'bg-white text-dark shadow-sm' : 'text-secondary hover:text-dark'
                }`}
              >
                {w} days
              </button>
            ))}
          </div>
        </div>
      </Reveal>

      {loading && (
        <div className="flex items-center gap-2 text-secondary py-16">
          <Loader2 size={16} className="animate-spin" /> Loading analytics…
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-5 text-sm text-red-700">
          {error}
        </div>
      )}

      {analytics && !loading && (
        <>
          <HealthRow analytics={analytics} />
          <DemandAndFunnel analytics={analytics} />
          <VolumeSection analytics={analytics} />
        </>
      )}

      <BuyerInspector />
    </div>
  );
}

/* ─── Overall health ─────────────────────────────────────────────────────── */

function HealthRow({ analytics }: { analytics: RecommendationAnalytics }) {
  const { coverage, quality } = analytics;

  return (
    <Reveal className="mb-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          label="Coverage"
          value={percent(coverage.coverageRate)}
          detail={`${coverage.personalizableBuyers} of ${coverage.totalBuyers} buyers have ${coverage.personalizationThreshold}+ signals`}
          /* The one number that decides whether any of the rest matters. Everyone below the
             threshold is being served popularity under a personalized-looking heading. */
          hint={
            coverage.coverageRate < 0.1
              ? 'Most buyers are getting the popularity ranking, not a personal one. That is a tracking-volume problem, not a ranking problem.'
              : undefined
          }
        />
        <MetricCard
          label="Click-through"
          value={rate(quality.clickThroughRate)}
          detail={`${quality.clicks.toLocaleString()} clicks from ${quality.impressions.toLocaleString()} cards seen`}
          hint={quality.impressions < MIN_SAMPLE ? 'Too few impressions yet to read anything into this.' : undefined}
        />
        <MetricCard
          label="Conversion"
          value={rate(quality.conversionRate)}
          detail={`${quality.convertedListings} of ${quality.clickedListings} clicked listings saved or enquired within ${quality.attributionWindowDays} days`}
          hint={quality.clickedListings < MIN_SAMPLE ? 'Too few clicks yet to read anything into this.' : undefined}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
        <MetricCard small label="Dismissals" value={quality.dismissals.toLocaleString()}
          detail={`${rate(quality.dismissalRate)} of cards shown were rejected`} />
        <MetricCard small label="Active buyers" value={coverage.activeBuyersInWindow.toLocaleString()}
          detail={`generated at least one signal in ${analytics.windowDays} days`} />
        {/* Cache population, not coverage — a profile row appears only once something has asked
            for that buyer's. Deliberately not subtracted from the personalizable count beside
            it: the two are counted from different places (cache vs ledger) and the difference
            between them is not a meaningful number. */}
        <MetricCard small label="Profiles cached" value={coverage.buyersWithProfiles.toLocaleString()}
          detail="rebuilt on demand from the activity ledger" />
      </div>
    </Reveal>
  );
}

function MetricCard({ label, value, detail, hint, small }: {
  label: string; value: string; detail: string; hint?: string; small?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-gradient-to-br from-black/[0.03] to-transparent p-5">
      <p className="text-xs text-label uppercase tracking-wide">{label}</p>
      <p className={`${small ? 'text-2xl' : 'text-4xl'} font-bold tracking-tighter text-dark mt-1.5`}>{value}</p>
      <p className="text-xs text-secondary mt-1.5 leading-relaxed">{detail}</p>
      {hint && (
        <p className="text-xs text-amber-700 mt-2 flex items-start gap-1.5 leading-relaxed">
          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
          {hint}
        </p>
      )}
    </div>
  );
}

/* ─── Demand and funnel ──────────────────────────────────────────────────── */

function DemandAndFunnel({ analytics }: { analytics: RecommendationAnalytics }) {
  const { demand, engagementStages } = analytics;
  const band = demand.medianInferredPriceMax > 0
    ? `${formatRupeesCompact(demand.medianInferredPriceMin)} – ${formatRupeesCompact(demand.medianInferredPriceMax)}`
    : '—';

  return (
    <Reveal delay={0.05} className="mb-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_1fr] gap-4">
        <BarList title="Where buyers are looking" rows={demand.topCities} empty="No location signals yet" />
        <BarList title="Localities" rows={demand.topLocalities} empty="No locality signals yet" />
        <div className="rounded-[28px] border border-black/[0.06] p-6">
          <p className="text-sm font-semibold text-dark mb-4">Buyer journey</p>
          <div className="space-y-3">
            {/* Fixed order rather than whatever the aggregate returns — this is a funnel, and
                a funnel that reorders itself by volume stops reading as one. */}
            {(['BROWSING', 'SHORTLISTING', 'INQUIRING'] as const).map((stage) => {
              const found = engagementStages.find((s) => s.label === stage);
              const total = engagementStages.reduce((sum, s) => sum + s.count, 0);
              const count = found?.count ?? 0;
              return (
                <div key={stage}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-secondary capitalize">{stage.toLowerCase()}</span>
                    <span className="text-dark font-medium">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
                    <div className="h-full bg-dark rounded-full"
                      style={{ width: total > 0 ? `${(count / total) * 100}%` : '0%' }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-black/[0.06]">
            <p className="text-xs text-label uppercase tracking-wide">Median inferred budget</p>
            <p className="text-lg font-semibold text-dark mt-1">{band}</p>
            <p className="text-xs text-secondary mt-1">
              What buyers actually open, not what they told us.
            </p>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function BarList({ title, rows, empty }: { title: string; rows: Count[]; empty: string }) {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <div className="rounded-[28px] border border-black/[0.06] p-6">
      <p className="text-sm font-semibold text-dark mb-4">{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-label">{empty}</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => (
            <div key={row.label}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-secondary truncate pr-2">{row.label}</span>
                <span className="text-dark font-medium shrink-0">{row.count}</span>
              </div>
              <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
                <div className="h-full bg-dark rounded-full" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Signal volume ──────────────────────────────────────────────────────── */

function VolumeSection({ analytics }: { analytics: RecommendationAnalytics }) {
  const max = Math.max(...analytics.dailyVolume.map((d) => d.count), 1);
  const total = analytics.signalsByType.reduce((sum, s) => sum + s.count, 0);

  return (
    <Reveal delay={0.1} className="mb-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-4">
        <div className="rounded-[28px] border border-black/[0.06] p-6">
          <div className="flex items-baseline justify-between mb-5">
            <p className="text-sm font-semibold text-dark">Signals recorded</p>
            <p className="text-xs text-label">{total.toLocaleString()} in {analytics.windowDays} days</p>
          </div>
          {/* Zero-filled server-side, so a flat stretch is genuinely a quiet stretch and not a
              gap in the series — worth knowing when the question is "did tracking break". */}
          <div className="flex items-end gap-[2px] h-32">
            {analytics.dailyVolume.map((d) => (
              <div key={d.day} className="flex-1 group relative flex items-end h-full" title={`${d.day}: ${d.count}`}>
                <div
                  className="w-full bg-dark/80 rounded-t-sm group-hover:bg-dark transition-colors"
                  style={{ height: `${Math.max((d.count / max) * 100, d.count > 0 ? 2 : 0)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-label mt-2">
            <span>{analytics.dailyVolume[0]?.day}</span>
            <span>{analytics.dailyVolume[analytics.dailyVolume.length - 1]?.day}</span>
          </div>
        </div>
        <BarList title="By signal type" rows={analytics.signalsByType} empty="No signals recorded yet" />
      </div>
    </Reveal>
  );
}

/* ─── Per-buyer inspector ────────────────────────────────────────────────── */

/**
 * The debugging half: pick a buyer, see the profile the ranking uses, the raw signals behind
 * it, and — run through the real scorer, not reconstructed here — what they are being shown.
 */
function BuyerInspector() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [buyers, setBuyers] = useState<ApiUser[]>([]);
  const [selected, setSelected] = useState<ApiUser | null>(null);

  const [profile, setProfile] = useState<TasteProfile | null>(null);
  const [activity, setActivity] = useState<BuyerActivity[]>([]);
  const [preview, setPreview] = useState<RecommendedProject[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    listUsers({ limit: 8, search: search || undefined })
      .then(({ data }) => { if (!cancelled) setBuyers(data); })
      .catch(() => { if (!cancelled) setBuyers([]); });
    return () => { cancelled = true; };
  }, [search]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    // Fetched together because they are one answer in three parts: the profile alone cannot
    // explain a ranking, and the ranking alone cannot be traced back to the signals.
    Promise.all([
      getBuyerTasteProfile(selected._id),
      getBuyerActivity(selected._id, 50),
      previewRecommendations(selected._id, 5),
    ])
      .then(([p, a, r]) => {
        if (cancelled) return;
        setProfile(p);
        setActivity(a);
        setPreview(r);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load this buyer');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selected]);

  return (
    <Reveal delay={0.15}>
      <div className="rounded-[28px] border border-black/[0.06] p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
          <div>
            <p className="text-sm font-semibold text-dark">Inspect a buyer</p>
            <p className="text-xs text-secondary mt-1">
              The profile the ranking uses, the signals behind it, and what they are served right now.
            </p>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-label" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search buyers by name or phone"
              className="w-72 text-sm rounded-full border border-black/10 pl-9 pr-4 py-2 focus:outline-none focus:border-black/25"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {buyers.map((b) => (
            <button
              key={b._id}
              onClick={() => setSelected(b)}
              className={`text-xs rounded-full px-3 py-1.5 border transition ${
                selected?._id === b._id
                  ? 'bg-dark text-white border-dark'
                  : 'border-black/10 text-secondary hover:text-dark hover:border-black/25'
              }`}
            >
              {b.name || b.phone}
            </button>
          ))}
          {buyers.length === 0 && <p className="text-sm text-label">No buyers match.</p>}
        </div>

        {!selected && (
          <p className="text-sm text-label py-6">Pick a buyer above to inspect their recommendations.</p>
        )}

        {selected && loading && (
          <div className="flex items-center gap-2 text-secondary py-6">
            <Loader2 size={16} className="animate-spin" /> Loading {selected.name || selected.phone}…
          </div>
        )}

        {selected && error && !loading && (
          <p className="text-sm text-red-700 py-4">{error}</p>
        )}

        {selected && profile && !loading && !error && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-6">
            <div className="space-y-5">
              <ProfilePanel profile={profile} />
              <ActivityPanel activity={activity} />
            </div>
            <PreviewPanel preview={preview} profile={profile} />
          </div>
        )}
      </div>
    </Reveal>
  );
}

function ProfilePanel({ profile }: { profile: TasteProfile }) {
  const facets = useMemo(
    () => ([
      ['Cities', profile.observed.cities],
      ['Localities', profile.observed.localities],
      ['Property types', profile.observed.propertyTypes],
      ['BHK', profile.observed.bhk],
      ['Builders', profile.observed.companies],
      ['Amenities', profile.observed.amenities],
    ] as const).filter(([, map]) => Object.keys(map ?? {}).length > 0),
    [profile],
  );

  const band = profile.inferredPriceMax > 0
    ? `${formatRupeesCompact(profile.inferredPriceMin)} – ${formatRupeesCompact(profile.inferredPriceMax)}`
    : 'not enough priced history';

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <p className="text-sm font-semibold text-dark">Learned profile</p>
        <span className="text-[10px] uppercase tracking-wide rounded-full bg-black/[0.05] text-secondary px-2 py-0.5">
          {profile.engagementStage.toLowerCase()}
        </span>
        <span className="text-xs text-label">{profile.signalCount} signals</span>
      </div>

      {facets.length === 0 ? (
        /* Not an error state. A buyer who has done nothing genuinely has no profile, and the
           page should say so rather than render six empty bar charts. */
        <p className="text-sm text-label">
          No behavioural signals yet — this buyer is being served the popularity ranking.
        </p>
      ) : (
        <div className="space-y-3">
          {facets.map(([title, map]) => (
            <div key={title}>
              <p className="text-[10px] uppercase tracking-wide text-label mb-1.5">{title}</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(map)
                  .sort(([, a], [, b]) => b - a)
                  .map(([key, weight]) => (
                    <span key={key} className="text-xs rounded-full bg-black/[0.04] px-2.5 py-1 text-secondary">
                      {key} <span className="text-dark font-medium">{Math.round(weight * 100)}%</span>
                    </span>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-black/[0.06] space-y-1 text-xs">
        <p className="text-secondary">Inferred budget <span className="text-dark font-medium">{band}</span></p>
        {(profile.declared.priceMin > 0 || profile.declared.priceMax > 0) && (
          <p className="text-secondary">
            Declared budget{' '}
            <span className="text-dark font-medium">
              {formatRupeesCompact(profile.declared.priceMin)} – {formatRupeesCompact(profile.declared.priceMax)}
            </span>
          </p>
        )}
        {profile.excludedProjectIds.length > 0 && (
          <p className="text-secondary">
            Excluded <span className="text-dark font-medium">{profile.excludedProjectIds.length}</span> listings
            {' '}(dismissed, saved or already enquired)
          </p>
        )}
      </div>
    </div>
  );
}

function ActivityPanel({ activity }: { activity: BuyerActivity[] }) {
  if (activity.length === 0) {
    return <p className="text-sm text-label">No recorded activity in the retention window.</p>;
  }
  return (
    <div>
      <p className="text-sm font-semibold text-dark mb-3">Recent signals</p>
      <div className="max-h-72 overflow-y-auto pr-1 space-y-1.5">
        {activity.map((a, i) => (
          <div key={`${a.occurredAt}-${i}`} className="flex items-center gap-2 text-xs">
            <span className={`shrink-0 rounded-full px-2 py-0.5 font-medium ${
              a.weight < 0 ? 'bg-red-500/10 text-red-700' : 'bg-black/[0.05] text-secondary'
            }`}>
              {a.type}
            </span>
            <span className="text-secondary truncate flex-1">
              {[a.context?.locality, a.context?.city].filter(Boolean).join(', ') || a.projectId || '—'}
            </span>
            <span className="text-label shrink-0">{formatRelativeTime(a.occurredAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PreviewPanel({ preview, profile }: { preview: RecommendedProject[]; profile: TasteProfile }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={14} className="text-secondary" />
        <p className="text-sm font-semibold text-dark">What they see right now</p>
      </div>
      {profile.signalCount === 0 && (
        <p className="text-xs text-amber-700 mb-3 leading-relaxed">
          With no signals, this is the popularity ranking every anonymous visitor gets — not a
          personal one.
        </p>
      )}
      {preview.length === 0 ? (
        <p className="text-sm text-label">Nothing to recommend — no listing passed the filters.</p>
      ) : (
        <div className="space-y-2">
          {preview.map((r, i) => (
            <div key={r.project._id} className="rounded-2xl border border-black/[0.06] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-dark truncate">
                    <span className="text-label mr-1.5">{i + 1}.</span>{r.project.name}
                  </p>
                  <p className="text-xs text-secondary mt-0.5 truncate">
                    {r.project.locality}, {r.project.city}
                  </p>
                </div>
                {/* The raw score, deliberately. Tuning weights against a ranking you cannot see
                    the arithmetic of is guesswork. */}
                <span className="text-xs font-mono text-dark bg-black/[0.04] rounded-full px-2 py-0.5 shrink-0">
                  {r.score.toFixed(3)}
                </span>
              </div>
              {r.matchReasons.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {r.matchReasons.map((reason) => (
                    <span key={reason} className="text-[11px] rounded-full bg-black/[0.04] px-2 py-0.5 text-secondary">
                      {reason}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Formatting ─────────────────────────────────────────────────────────── */

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** An unknown rate renders as a dash, never as 0% — they mean very different things. */
function rate(value: number | null): string {
  return value === null ? '—' : `${(value * 100).toFixed(1)}%`;
}
