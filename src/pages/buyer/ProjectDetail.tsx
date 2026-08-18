import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';

import { ProjectGallery } from '../../components/project/ProjectGallery';
import { ProjectNav, type NavSection } from '../../components/project/ProjectNav';
import { PossessionCard } from '../../components/project/PossessionCard';
import { ScoreCard } from '../../components/project/ScoreCard';
import { ConfigurationsSection } from '../../components/project/ConfigurationsSection';
import { ReraPanel } from '../../components/project/ReraPanel';
import { DocumentsPanel } from '../../components/project/DocumentsPanel';
import { MediaSection } from '../../components/project/MediaSection';
import { LocationCard } from '../../components/project/LocationCard';
import { EmiCalculator } from '../../components/project/EmiCalculator';
import { DockedBar } from '../../components/project/DockedBar';
import { ListingCompletenessCard } from '../../components/project/ListingCompletenessCard';
import { TrendChart, type TrendPoint } from '../../components/project/TrendChart';
import { InquiryComposer } from '../../components/inquiry/InquiryComposer';
import { PreBookModal } from '../../components/project/PreBookModal';
import { FavoriteButton } from '../../components/FavoriteButton';
import { OWNERSHIP_LABEL } from '../../components/project/useProjectForm';
import { ApiError } from '../../lib/api';
import { getUser } from '../../services/auth';
import { isSignedIn } from '../../lib/session';
import { listMyFavoriteIds } from '../../services/favoritesApi';
import {
  formatPossessionDate,
  formatMonthYear,
  formatNumberRange,
  formatRupeeRange,
  formatRupeesCompact,
} from '../../lib/format';
import {
  amenityLabel,
  displayProjectStatus,
  getProject,
  getProjectHistory,
  listProjects,
  AMENITY_KEYS,
  PROPERTY_TYPE_LABELS,
  recordProjectView,
  type ApiProject,
  type ProjectHistory,
} from '../../services/projectsApi';
import { track, projectContext } from '../../services/activityApi';

/**
 * The public project page, served by the catalog service.
 *
 * 2026-08-11: rebuilt to an exact supplied mockup ("stone" — Instrument Sans /
 * JetBrains Mono, a page-scoped `stone`/`accent`/`success`/`warn` Tailwind
 * palette, sharp corners, 1px hairline borders) per an explicit "match this
 * exactly, not a translation" instruction. This is unlike the 2026-08-10
 * reskin, which deliberately kept the app's existing palette — see that
 * entry's own reasoning, which this change intentionally supersedes for this
 * one page only. Every other page's palette/`sans`/`font-mono` default is
 * untouched except the latter, which was safe to flip globally (see the
 * changelog for why).
 *
 * The route parameter is an id *or* a slug — the catalogue links by slug when
 * a project has one — and `GET /projects/:idOrSlug` resolves either.
 *
 * A project that exists but is not APPROVED + ACTIVE is a 404 from the API by
 * design, so "not found" here also covers "not published yet" — the server
 * deliberately does not distinguish the two for an anonymous caller, and this
 * page must not pretend to either.
 */

/**
 * How long on this page counts as reading rather than bouncing. Thirty seconds is roughly
 * where a buyer has got past the hero image and into the specifications — short enough that a
 * genuinely interested visitor always clears it, long enough that a mis-click never does.
 */
const DWELL_THRESHOLD_MS = 30_000;

export function BuyerProjectDetail() {
  const { id } = useParams();
  const [project, setProject] = useState<ApiProject | null>(null);
  const [similar, setSimilar] = useState<ApiProject[]>([]);
  const [history, setHistory] = useState<ProjectHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [preBookOpen, setPreBookOpen] = useState(false);
  const [preBookUnitIndex, setPreBookUnitIndex] = useState<number | null>(null);
  const viewReportedFor = useRef<string | null>(null);
  const inquiryRef = useRef<HTMLDivElement | null>(null);

  function openPreBook(unitIndex: number | null = null) {
    setPreBookUnitIndex(unitIndex);
    setPreBookOpen(true);
  }

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError('');
      setNotFound(false);
      try {
        const data = await getProject(id as string);
        if (cancelled) return;
        setProject(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.code === 404) setNotFound(true);
        else setError(err instanceof ApiError ? err.message : 'Could not load this project');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [id]);

  /**
   * Counts the view, once per project per mount. See prior versions of this
   * file for the full StrictMode/double-mount rationale — unchanged.
   */
  useEffect(() => {
    if (!project) return;
    if (viewReportedFor.current === project._id) return;
    viewReportedFor.current = project._id;

    recordProjectView(project._id).catch((err: unknown) => {
      console.warn('Could not record the project view', err);
    });
  }, [project]);

  /**
   * Records a `VIEW_LONG` if the buyer stayed long enough to have actually read the page.
   *
   * The plain `VIEW` above already went to the server, so this is not a second count of the
   * same thing — it is the distinction between opening a listing and studying one, which is
   * the difference the recommender most wants and the one a page load cannot express.
   *
   * Fired on a timer rather than measured on unmount, so a buyer who leaves the tab open and
   * never navigates away still registers. `track` buffers, so this costs no request of its own.
   */
  useEffect(() => {
    if (!project) return;
    const timer = setTimeout(() => {
      track('VIEW_LONG', project._id, projectContext(project, 'project_detail', { dwellMs: DWELL_THRESHOLD_MS }));
    }, DWELL_THRESHOLD_MS);
    return () => clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    if (!project || !isSignedIn()) return;
    let cancelled = false;
    listMyFavoriteIds()
      .then((ids) => { if (!cancelled) setIsFavorited(ids.includes(project._id)); })
      .catch((err) => console.warn('Could not load favorites', err));
    return () => { cancelled = true; };
  }, [project]);

  useEffect(() => {
    if (!project) return;
    let cancelled = false;

    listProjects({ city: project.city, limit: 4 })
      .then(({ data }) => {
        if (!cancelled) setSimilar(data.filter((p) => p._id !== project._id).slice(0, 2));
      })
      .catch(() => {
        if (!cancelled) setSimilar([]);
      });

    return () => {
      cancelled = true;
    };
  }, [project]);

  useEffect(() => {
    if (!project) return;
    let cancelled = false;

    getProjectHistory(project._id)
      .then((data) => {
        if (!cancelled) setHistory(data);
      })
      .catch(() => {
        if (!cancelled) setHistory(null);
      });

    return () => {
      cancelled = true;
    };
  }, [project]);

  if (loading) return <ProjectSkeleton />;

  if (notFound) {
    return (
      <div className="py-20 space-y-3 font-editorial">
        <p className="text-stone-ink font-medium text-lg">This project is not available.</p>
        <p className="text-stone-body text-sm max-w-md">
          It may have been archived, or it is still being verified — listings appear here only once
          CREM has approved them.
        </p>
        <Link to="/projects" className="text-accent-blue text-sm font-medium inline-block">
          Back to projects
        </Link>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="py-20 space-y-3 font-editorial">
        <p className="text-red-600 text-sm">{error || 'Could not load this project'}</p>
        <Link to="/projects" className="text-accent-blue text-sm font-medium inline-block">
          Back to projects
        </Link>
      </div>
    );
  }

  const images = project.images.map((i) => i.url);
  const soldPercent = project.totalUnits > 0 ? Math.round((project.soldUnits / project.totalUnits) * 100) : null;
  const ownershipLabel = project.ownershipType ? OWNERSHIP_LABEL[project.ownershipType] : null;
  const user = getUser();

  const priceTrend: TrendPoint[] = (history?.priceHistory ?? [])
    .filter((p) => p.priceMin != null || p.priceMax != null)
    .map((p) => ({
      label: formatMonthYear(p.recordedAt),
      value: ((p.priceMin ?? p.priceMax)! + (p.priceMax ?? p.priceMin)!) / 2,
    }));
  const salesTrend: TrendPoint[] = (history?.salesHistory ?? []).map((p) => ({
    label: formatMonthYear(p.recordedAt),
    value: p.soldUnits,
  }));

  const scrollToInquiry = () => inquiryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const NAV_SECTIONS: NavSection[] = [
    { id: 'overview', label: 'Overview' },
    project.unitTypes.length > 0 ? { id: 'configurations', label: 'Configurations' } : null,
    { id: 'scale', label: 'Project scale' },
    { id: 'commercials', label: 'Commercials' },
    project.amenities.length > 0 ? { id: 'amenities', label: 'Amenities' } : null,
    { id: 'legal', label: 'Legal & verification' },
    { id: 'media', label: 'Media' },
    { id: 'location', label: 'Location' },
    { id: 'contact', label: 'Contact' },
  ].filter(Boolean) as NavSection[];

  const emiAnchor = project.price?.min ?? project.price?.max ?? null;

  const badges: { label: string; tone: string }[] = [
    ...(project.isNewLaunch ? [{ label: 'New launch', tone: 'new-launch' }] : []),
    { label: PROPERTY_TYPE_LABELS[project.propertyType], tone: 'neutral' },
    ...(project.priceNegotiable ? [{ label: 'Price negotiable', tone: 'success' }] : []),
  ];

  const firstConfig = project.unitTypes[0];

  return (
    <div className="font-editorial -mx-6 md:-mx-10 -mt-20 pb-24">
      {/* FavoriteButton preserved exactly as before — floated over the mosaic. */}
      <div className="relative">
        <ProjectGallery
          images={images}
          alt={project.name}
          sitePlanUrl={project.sitePlan?.url}
          brochureUrl={project.brochure?.url}
          onSignal={(signal) => track(signal, project._id, projectContext(project, 'project_hero'))}
        />
        <FavoriteButton
          projectId={project._id}
          isFavorited={isFavorited}
          onToggle={(_id, favorited) => setIsFavorited(favorited)}
          className="absolute top-5 right-14 z-10"
        />
      </div>

      {/* TITLE PLATE — overlaps the hero, matching the mockup's -96px pull-up. */}
      <div className="mx-6 md:mx-14 -mt-24 relative z-[2] bg-stone-bg px-6 md:px-11 py-9 flex flex-col md:flex-row md:items-end justify-between gap-8 shadow-[0_-1px_0_#E9E6E0]">
        <div className="max-w-[700px]">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {badges.map((badge) => (
              <span
                key={badge.label}
                className={
                  badge.tone === 'new-launch'
                    ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-accent-blue-bg text-accent-blue text-[11px] font-semibold tracking-widest uppercase'
                    : badge.tone === 'success'
                      ? 'px-2.5 py-1.5 bg-success-bg border border-success-border text-success-text text-[11px] font-semibold tracking-widest uppercase'
                      : 'px-2.5 py-1.5 bg-stone-hairline-soft text-stone-body text-[11px] font-semibold tracking-widest uppercase'
                }
              >
                {badge.tone === 'new-launch' && <span className="w-1.5 h-1.5 rounded-full bg-accent-blue" />}
                {badge.label}
              </span>
            ))}
          </div>
          <h1 className="text-4xl md:text-[52px] leading-[1.04] tracking-tight font-semibold text-stone-ink mb-2.5">
            {project.name}
          </h1>
          {project.tagline && <div className="text-[19px] leading-relaxed text-stone-body">{project.tagline}</div>}
          <div className="mt-3.5 text-sm text-stone-faint">
            {project.locality}, {project.city}
            {project.state ? `, ${project.state}` : ''}
            {project.pincode ? ` ${project.pincode}` : ''} &nbsp;&middot;&nbsp; by{' '}
            <span className="text-stone-ink-soft">{project.builderName}</span>
          </div>
        </div>
        <div className="text-left md:text-right shrink-0">
          {project.cremScore != null && (
            <div className="inline-flex items-baseline gap-1.5 mb-3">
              <span className="text-[11px] font-semibold tracking-widest uppercase text-accent-blue">CREM score</span>
              <span className="text-[22px] font-semibold text-accent-blue">{project.cremScore}</span>
              <span className="text-[13px] text-accent-blue-soft">/10</span>
            </div>
          )}
          <div className="font-mono text-3xl md:text-[36px] font-semibold tracking-tight text-stone-ink tabular-nums">
            {formatRupeeRange(project.price)}
          </div>
          {project.pricePerSqft && (
            <div className="text-sm text-stone-muted mt-1">{formatRupeeRange(project.pricePerSqft)} per sq.ft</div>
          )}
        </div>
      </div>

      <div className="mx-6 md:mx-14">
        <ProjectNav sections={NAV_SECTIONS} />
      </div>

      {/* QUICK FACTS — each major section below alternates `bg`/`band`, two
          visibly distinct grays, so the page reads as a sequence of sections
          while scrolling instead of one continuous flat color; see the
          `stone` palette's own comment in tailwind.config.js for why. */}
      <div id="overview" className="scroll-mt-36 bg-stone-bg">
      <div className="mx-6 md:mx-14 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-14 gap-y-11 py-10">
          <Fact
            label="Configurations"
            value={project.bhk.length ? `${project.bhk.join(', ')} BHK` : PROPERTY_TYPE_LABELS[project.propertyType]}
            hint={project.unitTypes.length > 0 ? `${project.unitTypes.length} type${project.unitTypes.length === 1 ? '' : 's'} offered` : null}
          />
          <Fact
            label="Area range"
            value={formatNumberRange(project.areaSqft, 'sq.ft')}
            hint={firstConfig?.carpetAreaSqft != null ? `Carpet ${firstConfig.carpetAreaSqft.toLocaleString('en-IN')} sq.ft (${firstConfig.bhk} BHK)` : null}
          />
          <Fact
            label="Construction status"
            value={displayProjectStatus(project)}
            hint={`Possession ${formatPossessionDate(project.possessionDate)}`}
          />
          <Fact
            label="Property type"
            value={PROPERTY_TYPE_LABELS[project.propertyType]}
            hint={ownershipLabel ? `${ownershipLabel} ownership` : null}
          />
          <Fact
            label="Price / sq.ft"
            value={formatRupeeRange(project.pricePerSqft)}
            hint={[
              project.priceNegotiable ? 'Negotiable' : null,
              project.brokerageApplicable ? 'brokerage applicable' : 'no brokerage',
            ].filter(Boolean).join(' · ') || null}
          />
          <Fact
            label="Inventory"
            value={project.totalUnits > 0 ? `${project.soldUnits} / ${project.totalUnits} sold` : '—'}
            hint={soldPercent != null ? `${soldPercent}% of inventory` : null}
          />
          {project.landAreaAcres != null && (
            <Fact
              label="Land area"
              value={`${project.landAreaAcres.toLocaleString('en-IN')} acres`}
              hint={[
                project.totalTowers != null ? `${project.totalTowers} towers` : null,
                project.floors && (project.floors.min != null || project.floors.max != null)
                  ? `${formatNumberRange(project.floors)} floors`
                  : null,
              ].filter(Boolean).join(' · ') || null}
            />
          )}
          <Fact
            label="RERA"
            value={RERA_STATUS_LABEL[project.rera.status]}
            valueClassName={project.rera.status === 'REGISTERED' ? 'text-stone-ink' : 'text-warn-text'}
            hint={RERA_STATUS_HINT[project.rera.status]}
          />
      </div>
      </div>

      {/* ABOUT + SIDE CARDS */}
      <div className="bg-stone-band">
      <div className="mx-6 md:mx-14 grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-16 items-start py-12">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-3.5">About this project</h2>
            {project.tagline && (
              <p className="text-[19px] leading-relaxed text-stone-ink-soft max-w-[640px] mb-4.5">{project.tagline}</p>
            )}
            {project.description && (
              <p className="text-base leading-[1.7] text-stone-body max-w-[640px] mb-9 whitespace-pre-wrap">
                {project.description}
              </p>
            )}
            <PossessionCard possessionDate={project.possessionDate} constructionStatus={project.constructionStatus} />
          </div>

          <div className="flex flex-col gap-5">
            <ScoreCard cremScore={project.cremScore} rating={project.rating} isCremVerified={project.isCremVerified} />

            <div className="border border-stone-border bg-stone-card p-[26px]">
              {soldPercent != null && (
                <>
                  <div className="flex items-baseline justify-between mb-2.5">
                    <div className="text-[15px] font-semibold text-stone-ink">{soldPercent}% sold</div>
                    <div className="font-mono text-[13px] text-stone-faint tabular-nums">
                      {project.soldUnits} / {project.totalUnits} units
                    </div>
                  </div>
                  <div className="h-1.5 bg-stone-hairline-soft">
                    <div className="h-1.5 bg-accent-blue" style={{ width: `${soldPercent}%` }} />
                  </div>
                </>
              )}
              <div className="mt-4.5 pt-4 border-t border-stone-hairline-soft flex flex-col gap-2.5">
                {project.bookingAmount != null && (
                  <Row label="Booking / token amount" value={formatRupeesCompact(project.bookingAmount)} />
                )}
                {project.maintenanceCharges && <Row label="Maintenance" value={project.maintenanceCharges} />}
                {project.paymentPlan && <Row label="Payment plan" value={project.paymentPlan} />}
              </div>
            </div>

            <div className="border border-stone-border bg-stone-card p-[26px]">
              <div className="text-[11px] font-semibold tracking-widest uppercase text-stone-label">Developer</div>
              <div className="flex items-center gap-3.5 mt-3.5">
                <div className="w-11 h-11 shrink-0 bg-accent-blue-bg text-accent-blue text-sm font-semibold flex items-center justify-center">
                  {initials(project.companyName || project.builderName)}
                </div>
                <div>
                  <div className="text-base font-semibold text-stone-ink">{project.companyName || project.builderName}</div>
                  <div className="text-[13px] text-stone-faint mt-0.5">Listed by {project.builderName}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CONFIGURATIONS */}
      {project.unitTypes.length > 0 && (
        <div id="configurations" className="scroll-mt-36 bg-stone-bg">
        <div className="mx-6 md:mx-14 py-12">
            <ConfigurationsSection project={project} />
        </div>
        </div>
      )}

      {/* PROJECT SCALE + COMMERCIALS */}
      <div className="bg-stone-band">
      <div className="mx-6 md:mx-14 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start py-12">
          <div id="scale" className="scroll-mt-36 border border-stone-border bg-stone-card p-7">
            <h2 className="text-xl font-semibold tracking-tight text-stone-ink mb-1">Project scale</h2>
            <div className="text-sm text-stone-muted mb-5">Overall size and ownership structure</div>
            <div className="flex flex-col">
              {project.landAreaAcres != null && (
                <Row label="Total land area" value={`${project.landAreaAcres.toLocaleString('en-IN')} acres`} bordered />
              )}
              {project.totalTowers != null && <Row label="Total towers" value={String(project.totalTowers)} bordered />}
              {project.floors && (project.floors.min != null || project.floors.max != null) && (
                <Row label="Total floors" value={formatNumberRange(project.floors)} bordered />
              )}
              <Row label="Ownership type" value={ownershipLabel ?? 'Not specified'} bordered />
              <Row label="Construction status" value={displayProjectStatus(project)} bordered />
              <Row label="Possession date" value={formatPossessionDate(project.possessionDate)} bordered bottomBorder />
            </div>
          </div>

          <div id="commercials" className="scroll-mt-36 border border-stone-border bg-stone-card p-7">
            <h2 className="text-xl font-semibold tracking-tight text-stone-ink mb-1">Commercials</h2>
            <div className="text-sm text-stone-muted mb-5">What you pay beyond the headline price</div>
            <div className="flex flex-col">
              <Row label="Booking / token amount" value={project.bookingAmount != null ? formatRupeesCompact(project.bookingAmount) : 'Not specified'} bordered />
              <Row label="Maintenance charges" value={project.maintenanceCharges ?? 'Not specified'} bordered />
              <Row label="Payment plan" value={project.paymentPlan ?? 'Not specified'} bordered />
            </div>
            <div className="mt-5 flex gap-2.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-2 border text-[13px] font-semibold ${
                  project.priceNegotiable
                    ? 'border-success-border bg-success-bg text-success-text'
                    : 'border-stone-border bg-stone-plate text-stone-faint'
                }`}
              >
                {project.priceNegotiable ? '✓ Price negotiable' : 'Price not negotiable'}
              </span>
              <span className="inline-flex items-center px-3.5 py-2 border border-stone-border bg-stone-plate text-stone-faint text-[13px]">
                {project.brokerageApplicable ? 'Brokerage applicable' : 'No brokerage applicable'}
              </span>
            </div>
            <p className="mt-4.5 text-[13px] leading-relaxed text-stone-faint">
              Stamp duty, registration and GST as applicable are not included in the quoted price.
            </p>
          </div>
        </div>
      </div>

      {/* AMENITIES */}
      <div id="amenities" className="scroll-mt-36 bg-stone-bg">
      <div className="mx-6 md:mx-14 py-12">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-1.5">Amenities</h2>
              <div className="text-[15px] text-stone-muted">
                {project.amenities.length} of {AMENITY_KEYS.length} provided in this project
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-px bg-stone-hairline border border-stone-hairline">
            {AMENITY_KEYS.map((key) => {
              const has = project.amenities.includes(key);
              return (
                <div key={key} className={`bg-stone-card p-5 flex items-center gap-3 ${has ? '' : 'opacity-70'}`}>
                  <span
                    className={`w-[22px] h-[22px] shrink-0 flex items-center justify-center text-xs ${
                      has ? 'bg-accent-blue-bg text-accent-blue' : 'bg-stone-plate text-stone-label'
                    }`}
                  >
                    {has ? '✓' : '—'}
                  </span>
                  <span className={`text-[15px] ${has ? 'text-stone-ink' : 'text-stone-label'}`}>
                    {amenityLabel(key)}
                  </span>
                </div>
              );
            })}
          </div>
      </div>
      </div>

      {/* LEGAL & VERIFICATION */}
      <div id="legal" className="scroll-mt-36 bg-stone-band">
      <div className="mx-6 md:mx-14 py-12">
          <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-1.5">Legal &amp; verification</h2>
          <div className="text-[15px] text-stone-muted mb-5">RERA registration, approvals and title documents</div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <ReraPanel
              rera={project.rera}
              ownershipLabel={ownershipLabel}
              validTillLabel={project.rera.validTill ? formatMonthYear(project.rera.validTill) : null}
            />
            <DocumentsPanel project={project} />
          </div>
          <div className="mt-5 border border-accent-blue-border bg-accent-blue-bg-strong px-6 py-5 flex items-center gap-3.5">
            <div className="w-[34px] h-[34px] shrink-0 bg-accent-blue text-white flex items-center justify-center text-base">
              <ShieldCheck size={16} />
            </div>
            <div className="text-sm leading-relaxed text-stone-ink-soft">
              A <span className="font-semibold">Verified</span> badge appears on this listing once RERA and title
              documents are checked — usually the single biggest driver of buyer trust.
            </div>
          </div>
      </div>
      </div>

      {/* MEDIA */}
      <div id="media" className="scroll-mt-36 bg-stone-bg">
      <div className="mx-6 md:mx-14 py-12">
          <MediaSection project={project} />
      </div>
      </div>

      {/* HISTORY */}
      <div className="bg-stone-band">
      <div className="mx-6 md:mx-14 py-10">
          <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-5">History</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-stone-border bg-stone-card p-6">
              <div className="text-base font-semibold text-stone-ink">Price trend</div>
              {priceTrend.length >= 2 ? (
                <TrendChart data={priceTrend} color="#0B4F8A" formatValue={formatRupeesCompact} className="mt-4" />
              ) : (
                <p className="text-sm text-stone-faint mt-6">No price changes recorded yet.</p>
              )}
            </div>
            <div className="border border-stone-border bg-stone-card p-6">
              <div className="text-base font-semibold text-stone-ink">Units sold trend</div>
              {salesTrend.length >= 2 ? (
                <TrendChart
                  data={salesTrend}
                  color="#2F6B4C"
                  formatValue={(v) => `${Math.round(v)} sold`}
                  className="mt-4"
                />
              ) : (
                <p className="text-sm text-stone-faint mt-6">No sales progress recorded yet.</p>
              )}
            </div>
          </div>
      </div>
      </div>

      {/* EMI — same full-bleed band + mx-6 md:mx-14 content-width pattern as
          every other section (see EmiCalculator.tsx's own comment for why it
          used to render wider than the rest of the page). */}
      {emiAnchor != null && (
        <div className="bg-stone-bg">
          <div className="mx-6 md:mx-14">
            <EmiCalculator price={emiAnchor} />
          </div>
        </div>
      )}

      {/* LOCATION */}
      <div id="location" className="scroll-mt-36 bg-stone-band">
      <div className="mx-6 md:mx-14 py-12">
          <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-1.5">Location</h2>
          <div className="text-[15px] text-stone-muted mb-5">
            {project.locality}, {project.city}
            {project.state ? `, ${project.state}` : ''}
            {project.pincode ? ` ${project.pincode}` : ''}
          </div>
          <LocationCard
            locality={project.locality}
            city={project.city}
            state={project.state}
            pincode={project.pincode}
            landmark={project.landmark}
            coordinates={project.coordinates}
          />
      </div>
      </div>

      {/* CONTACT */}
      <div id="contact" className="scroll-mt-36 bg-stone-bg" ref={inquiryRef}>
      <div className="mx-6 md:mx-14 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="border border-stone-border bg-stone-card p-7">
              <h2 className="text-xl font-semibold tracking-tight text-stone-ink mb-1">Contact for enquiries</h2>
              <div className="text-sm text-stone-muted mb-5">Sales contact for this project</div>
              <div className="flex items-center gap-3.5 pb-5 border-b border-stone-hairline-soft">
                <div className="w-[46px] h-[46px] shrink-0 bg-accent-blue-bg text-accent-blue text-sm font-semibold flex items-center justify-center">
                  {initials(project.contactPerson || project.builderName)}
                </div>
                <div>
                  <div className="text-[17px] font-semibold text-stone-ink">{project.contactPerson || project.builderName}</div>
                  <div className="text-[13px] text-stone-faint mt-0.5">{project.companyName || project.builderName}</div>
                </div>
              </div>
              <div className="flex flex-col">
                <Row label="Phone" value={project.contactPhone ?? 'Not provided'} mono={Boolean(project.contactPhone)} bottomless />
                <Row label="Email" value={project.contactEmail ?? 'Not provided'} bottomless />
                <Row label="Site visits" value={project.siteVisitAvailability ?? 'Contact for availability'} bottomless noBorder />
              </div>
            </div>

            <div className="flex flex-col gap-5">
              {user?.role === 'builder' ? (
                <div className="border border-stone-hairline bg-stone-wash p-[26px]">
                  <div className="text-base font-semibold text-stone-ink mb-2">Ask the builder</div>
                  <div className="text-sm leading-relaxed text-stone-muted">
                    Inquiries come from buyer accounts only. You are signed in as a builder — your own inquiries are
                    under <span className="text-stone-ink-soft">Inquiries</span> in the builder area.
                  </div>
                </div>
              ) : (
                <InquiryComposer
                  projectId={project.slug ?? project._id}
                  projectName={project.name}
                  builderName={project.builderName}
                />
              )}
              <ListingCompletenessCard project={project} />
            </div>
          </div>
      </div>
      </div>

      {/* VERIFIED REPORT CTA — full-bleed dark banner. */}
      <div className="bg-stone-ink text-white px-6 md:px-14 py-12 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-16 items-center">
        <div>
          <div className="text-[11px] font-semibold tracking-widest uppercase text-[#8DB4D6]">
            Verified full report
          </div>
          <div className="text-[32px] font-semibold tracking-tight mt-3">Verified full construction report</div>
          <div className="text-[17px] leading-relaxed text-[#A8ACB0] mt-3 max-w-[600px]">
            Trust score, site findings and delivery history, from a CREM physical site visit.
          </div>
          <button
            type="button"
            disabled
            title="Verified reports are not available yet"
            className="mt-6 inline-flex px-[26px] py-3.5 bg-white text-stone-ink text-[15px] font-semibold disabled:opacity-60"
          >
            Buy verified report
          </button>
        </div>
        <div className="flex flex-col gap-2.5">
          <div className="h-4 bg-[#2B2E31] blur-[2px]" />
          <div className="h-4 w-[78%] bg-[#2B2E31] blur-[2px]" />
          <div className="h-4 w-[62%] bg-[#2B2E31] blur-[2px]" />
          <div className="h-4 w-[86%] bg-[#2B2E31] blur-[2px]" />
          <div className="mt-2.5 text-xs tracking-wider uppercase text-[#7C8085]">Unlocks with report</div>
        </div>
      </div>

      {/* SIMILAR PROJECTS */}
      {similar.length > 0 && (
        <div className="mx-6 md:mx-14 py-12">
          <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-5">Similar projects nearby</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {similar.map((p) => (
              <Link
                key={p._id}
                to={`/projects/${p.slug ?? p._id}`}
                className="border border-stone-border bg-stone-card grid grid-cols-[190px_1fr] group"
              >
                <div className="overflow-hidden bg-stone-plate">
                  {p.images[0] ? (
                    <img
                      src={p.images[0].url}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{ backgroundImage: 'repeating-linear-gradient(135deg, #E7E3DC 0 10px, #F1EEE8 10px 20px)' }}
                    />
                  )}
                </div>
                <div className="p-6 flex items-end justify-between gap-4">
                  <div>
                    <div className="text-lg font-semibold text-stone-ink">{p.name}</div>
                    <div className="text-[13px] text-stone-faint mt-1">
                      {p.locality}, {p.city}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-semibold text-stone-ink tabular-nums">
                      {formatRupeesCompact(p.price?.min)}
                    </div>
                    <div className="text-[13px] text-stone-faint mt-1">
                      {p.bhk.length ? `${p.bhk.join(', ')} BHK` : PROPERTY_TYPE_LABELS[p.propertyType]}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* DOCKED BOTTOM BAR */}
      <DockedBar
        project={project}
        soldPercent={soldPercent}
        ctaLabel="Pre-book for ₹5,000"
        onAsk={scrollToInquiry}
        onPreBook={() => openPreBook()}
      />

      <PreBookModal
        open={preBookOpen}
        onClose={() => setPreBookOpen(false)}
        project={project}
        initialUnitIndex={preBookUnitIndex}
      />
    </div>
  );
}

const RERA_STATUS_LABEL: Record<ApiProject['rera']['status'], string> = {
  REGISTERED: 'Registered',
  PENDING: 'Pending',
  EXPIRED: 'Expired',
  MISMATCH: 'Mismatch',
};

const RERA_STATUS_HINT: Record<ApiProject['rera']['status'], string> = {
  REGISTERED: 'Verified against the RERA portal',
  PENDING: 'Verification in progress',
  EXPIRED: 'Registration has lapsed',
  MISMATCH: 'Details do not match the portal',
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function Fact({
  label,
  value,
  hint,
  valueClassName,
}: {
  label: string;
  value: string;
  hint?: string | null;
  valueClassName?: string;
}) {
  return (
    <div>
      <div className="text-[11px] font-semibold tracking-widest uppercase text-stone-label mb-2">{label}</div>
      <div className={`text-[22px] ${valueClassName ?? 'text-stone-ink'}`}>{value}</div>
      {hint && <div className="text-[13px] text-stone-muted mt-1">{hint}</div>}
    </div>
  );
}

function Row({
  label,
  value,
  mono,
  bordered,
  bottomBorder,
  bottomless,
  noBorder,
}: {
  label: string;
  value: string;
  mono?: boolean;
  bordered?: boolean;
  bottomBorder?: boolean;
  bottomless?: boolean;
  noBorder?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-5 py-3.5 text-[15px] text-stone-ink ${
        noBorder ? '' : bottomless ? 'border-b border-stone-hairline-soft' : 'border-t border-stone-hairline-soft'
      } ${bordered && bottomBorder ? 'border-b border-stone-hairline-soft' : ''}`}
    >
      <span className="text-stone-muted">{label}</span>
      <span className={mono ? 'font-mono text-sm' : ''}>{value}</span>
    </div>
  );
}

/** Shape-matched placeholder, so the page does not jump when data lands. */
function ProjectSkeleton() {
  return (
    <div className="font-editorial -mx-6 md:-mx-10 -mt-20 pb-8">
      <div className="h-[560px] bg-stone-hairline-soft animate-pulse" />
      <div className="mx-6 md:mx-14 -mt-24 relative z-[2] bg-stone-bg px-6 md:px-11 py-9">
        <div className="h-8 w-2/3 bg-stone-hairline-soft animate-pulse" />
        <div className="h-4 w-1/3 bg-stone-hairline-soft animate-pulse mt-4" />
      </div>
      <div className="mx-6 md:mx-14 grid grid-cols-2 md:grid-cols-4 gap-6 py-10">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-stone-hairline-soft animate-pulse" />
        ))}
      </div>
      <p className="flex items-center justify-center gap-2 text-stone-muted text-sm mt-10 mb-10">
        <Loader2 size={16} className="animate-spin" /> Loading project…
      </p>
    </div>
  );
}
