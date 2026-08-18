import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, Star, TrendingUp, Eye, Loader2, Trophy, Inbox, LayoutGrid,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { DashboardHero } from '../../components/builder/DashboardHero';
import { StatCard } from '../../components/builder/StatCard';
import { ViewsChart } from '../../components/builder/ViewsChart';
import { PortfolioRow } from '../../components/builder/PortfolioRow';
import { UnitsDonut } from '../../components/builder/UnitsDonut';
import { ListingPipeline } from '../../components/builder/ListingPipeline';
import { InquiryRow } from '../../components/builder/InquiryRow';
import { PanelHeader } from '../../components/builder/PanelHeader';
import { Reveal } from '../../components/Reveal';
import { TeamSection } from '../../components/team/TeamSection';
import { ApiError } from '../../lib/api';
import { listBuilderInquiries, type ApiInquiry } from '../../services/inquiriesApi';
import { fetchBuilderProfile, type ApiBuilder } from '../../services/auth';
import { getMyProjectStats, listMyProjects, type ApiProject, type BuilderStats } from '../../services/projectsApi';

/**
 * The builder's own dashboard. Real end to end since 2026-08-03 — every number
 * on this page comes from the backend.
 *
 * Two phases, not four calls fired together: which company-vs-personal scope
 * to ask for depends on `/builders/me`'s `builderRole`, so that call must
 * resolve before the other three can be sent.
 *   /builders/me         the company header (name, city, certifications), and
 *                        the OWNER/MEMBER signal everything else keys off
 *   /projects/my/stats   the four tiles and the views chart, aggregated server-side
 *   /projects/my         the portfolio bars, which need the listings themselves
 *   /inquiries/builder   the recent-leads panel
 * An OWNER gets all three unscoped, same as before. A MEMBER gets all three
 * narrowed to listings/threads assigned to their own login — see `scopeFilter`.
 *
 * The tiles deliberately do not reduce the listings array from the third call:
 * `stats` covers the whole (scoped) portfolio while the list is one page of it,
 * so on a builder with more listings than fit in a page the two would disagree,
 * and the page-derived numbers would be the wrong ones.
 */

const PORTFOLIO_ROWS = 5;

/** One page, sorted client-side — see `sortBySold`. Not the source for any tile. */
const PORTFOLIO_FETCH_LIMIT = 50;

const soldRatio = (p: ApiProject): number => (p.totalUnits > 0 ? p.soldUnits / p.totalUnits : 0);

/**
 * Sold share, not absolute units: a 96/100 listing is performing better than a
 * 200/1000 one, and the bars are drawn as percentages anyway.
 */
const sortBySold = (a: ApiProject, b: ApiProject): number => soldRatio(b) - soldRatio(a);

export function BuilderDashboard() {
  const [profile, setProfile] = useState<ApiBuilder | null>(null);
  const [stats, setStats] = useState<BuilderStats | null>(null);
  const [listings, setListings] = useState<ApiProject[]>([]);
  const [recentInquiries, setRecentInquiries] = useState<ApiInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      let profileResult: PromiseSettledResult<ApiBuilder>;
      try {
        profileResult = { status: 'fulfilled', value: await fetchBuilderProfile() };
      } catch (reason) {
        profileResult = { status: 'rejected', reason };
      }
      if (cancelled) return;

      // A MEMBER's own scope, or `undefined` (whole company) for an OWNER —
      // chosen here because none of the other three calls can be sent before
      // this is known.
      const scopeFilter = profileResult.status === 'fulfilled' && profileResult.value.builderRole === 'MEMBER'
        ? profileResult.value._id
        : undefined;

      // allSettled, not all: one dead panel must not blank the page. The
      // inquiries panel already had this behaviour and it was the right call —
      // it is now applied to every panel rather than just that one.
      const [statsResult, listingsResult, inquiriesResult] = await Promise.allSettled([
        getMyProjectStats(scopeFilter),
        listMyProjects({ limit: PORTFOLIO_FETCH_LIMIT, builder: scopeFilter }),
        listBuilderInquiries({ limit: 4, assignedTo: scopeFilter }),
      ]);
      if (cancelled) return;

      if (profileResult.status === 'fulfilled') setProfile(profileResult.value);
      if (statsResult.status === 'fulfilled') setStats(statsResult.value);
      if (listingsResult.status === 'fulfilled') setListings(listingsResult.value.data);
      if (inquiriesResult.status === 'fulfilled') setRecentInquiries(inquiriesResult.value.data);

      // Only the two calls this page cannot render without are worth an error
      // banner. A missing inquiries panel has its own empty state.
      const fatal = [profileResult, statsResult].find((r) => r.status === 'rejected');
      if (fatal?.status === 'rejected') {
        setError(
          fatal.reason instanceof ApiError
            ? fatal.reason.message
            : 'Could not load your dashboard. Please try again.',
        );
      }
      setLoading(false);
    })();

    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="pt-6 pb-8">
        <div className="h-[168px] rounded-[28px] bg-black/[0.05] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mt-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[148px] rounded-2xl bg-black/[0.05] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-6 mt-6">
          <div className="h-[320px] rounded-2xl bg-black/[0.05] animate-pulse" />
          <div className="h-[320px] rounded-2xl bg-black/[0.05] animate-pulse" />
        </div>
        <p className="flex items-center gap-2 text-secondary text-sm mt-8 justify-center">
          <Loader2 size={16} className="animate-spin" /> Loading your dashboard…
        </p>
      </div>
    );
  }

  const company = profile?.company;
  const initials = (company?.name ?? profile?.name ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  const weeklyViews = stats?.views.last7Days ?? [];
  const weekViewTotal = weeklyViews.reduce((sum, d) => sum + d.views, 0);
  const viewSpark = weeklyViews.map((d) => d.views);

  const portfolio = [...listings].sort(sortBySold).slice(0, PORTFOLIO_ROWS);
  const topListing = portfolio.find((p) => p.totalUnits > 0) ?? null;
  const isOwner = profile?.builderRole === 'OWNER';
  const unreadCount = recentInquiries.filter((i) => i.unreadByBuilder > 0).length;

  const STATS = [
    {
      label: 'Live listings',
      value: stats ? String(stats.listings.live) : '—',
      hint: stats ? `${stats.listings.pendingReview} awaiting review` : undefined,
      icon: Building2,
      tone: 'primary' as const,
    },
    {
      label: 'Units sold',
      value: stats ? stats.units.sold.toLocaleString('en-IN') : '—',
      hint: stats ? `of ${stats.units.total.toLocaleString('en-IN')} total units` : undefined,
      icon: TrendingUp,
      tone: 'green' as const,
    },
    {
      // A portfolio with no ratings shows a dash, not 0.0 — nobody has rated
      // these listings, which is a different fact from being rated zero.
      label: 'Avg. rating',
      value: stats && stats.rating.count > 0 ? stats.rating.average.toFixed(1) : '—',
      hint: stats && stats.rating.count > 0 ? `from ${stats.rating.count} ratings` : 'No ratings yet',
      icon: Star,
      tone: 'star' as const,
    },
    {
      label: 'Total views',
      value: stats ? stats.views.total.toLocaleString('en-IN') : '—',
      hint: `${weekViewTotal.toLocaleString('en-IN')} in the last 7 days`,
      icon: Eye,
      tone: 'violet' as const,
      spark: viewSpark,
    },
  ];

  return (
    <div className="pt-6 pb-8 space-y-6">
      {error && (
        <div className="rounded-2xl bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</div>
      )}

      <Reveal>
        <DashboardHero
          name={company?.name ?? 'Your company'}
          logo={company?.logo}
          initials={initials}
          city={company?.city}
          yearsInBusiness={company?.yearsInBusiness}
          certifications={company?.certifications ?? []}
          isOwner={isOwner}
          liveListings={stats?.listings.live ?? null}
          openInquiries={unreadCount}
        />
      </Reveal>

      <Reveal delay={0.05} className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {STATS.map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            hint={stat.hint}
            icon={stat.icon}
            tone={stat.tone}
            spark={stat.spark}
          />
        ))}
      </Reveal>

      {/* At lg the chart takes the full row and the two side panels split the
          next one; at xl all three sit across, which is what the extra width
          bought. */}
      <Reveal delay={0.1} className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr] gap-6">
        <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:col-span-2 xl:col-span-1">
          <PanelHeader
            title="Views this week"
            subtitle={`${weekViewTotal.toLocaleString('en-IN')} views across your listings`}
            to="/builder/listings"
            linkLabel="All listings"
          />
          <ViewsChart data={weeklyViews} totalViews={stats?.views.total} />
        </div>

        {stats && <ListingPipeline listings={stats.listings} />}

        {stats && (
          <UnitsDonut
            sold={stats.units.sold}
            total={stats.units.total}
            reraRegistered={stats.rera.registered}
            reraTotal={stats.rera.total}
          />
        )}
      </Reveal>

      <div className="grid grid-cols-1 xl:grid-cols-[2fr_1fr] gap-6">
        <Reveal delay={0.05} className="space-y-6">
          <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <PanelHeader
              title="Portfolio performance"
              subtitle="Your top listings by share of units sold"
              to="/builder/listings"
            />
            {portfolio.length === 0 ? (
              <div className="flex flex-col items-center text-center py-10">
                <span className="w-12 h-12 rounded-2xl bg-light flex items-center justify-center mb-3">
                  <LayoutGrid size={20} className="text-label" />
                </span>
                <p className="text-sm text-secondary max-w-xs">
                  No listings yet. Create one and it appears here once CREM has verified it.
                </p>
                <Link to="/builder/listings/new" className="mt-4">
                  <Button variant="dark">Create your first listing</Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.05]">
                {portfolio.map((project, index) => (
                  <PortfolioRow key={project._id} project={project} rank={index + 1} />
                ))}
              </div>
            )}
          </div>

          {topListing && (
            <div className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-r from-primary/[0.07] to-[#6b4fd8]/[0.06] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="w-11 h-11 rounded-xl bg-white shadow-sm flex items-center justify-center shrink-0">
                  <Trophy size={18} className="text-star" />
                </span>
                <div>
                  <p className="font-semibold text-dark">{topListing.name} is your best performer</p>
                  <p className="text-sm text-secondary mt-0.5">
                    {Math.round(soldRatio(topListing) * 100)}% sold
                    {topListing.stats.views > 0 &&
                      ` · ${topListing.stats.views.toLocaleString('en-IN')} views`}
                    {topListing.rating.count > 0 &&
                      ` · ${topListing.rating.average.toFixed(1)} from ${topListing.rating.count} ratings`}
                  </p>
                </div>
              </div>
              <Link to={`/builder/listings/${topListing._id}`} className="shrink-0">
                <Button variant="ghost" className="bg-white">View listing</Button>
              </Link>
            </div>
          )}
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] h-full">
            <PanelHeader
              title="Recent inquiries"
              subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              to="/builder/inquiries"
            />
            {recentInquiries.length === 0 ? (
              <div className="flex flex-col items-center text-center py-8">
                <span className="w-12 h-12 rounded-2xl bg-light flex items-center justify-center mb-3">
                  <Inbox size={20} className="text-label" />
                </span>
                <p className="text-sm text-secondary">
                  No inquiries yet. Buyers can only inquire about listings that are live.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.05]">
                {recentInquiries.map((inquiry) => (
                  <InquiryRow key={inquiry._id} inquiry={inquiry} />
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </div>

      {/* Owner-only — the server enforces this too (every call inside 403s
          for a MEMBER), this just decides whether to render the section at
          all. Used to be its own page + nav item; folded in here instead,
          since a management panel like this didn't warrant a whole page. */}
      {isOwner && (
        <Reveal delay={0.05}>
          <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <PanelHeader title="Team" subtitle="Logins, roles and project assignments under your company" />
            <TeamSection />
          </div>
        </Reveal>
      )}
    </div>
  );
}
