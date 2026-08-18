import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Pencil, MapPin, Star, ShieldCheck, Eye, MessageSquare, Heart, Loader2,
  CheckCircle2, Clock, XCircle, FileEdit, ExternalLink, FileText, Building2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Progress } from '../../components/ui/progress';
import { Reveal } from '../../components/Reveal';
import { AmenityIcon } from '../../components/AmenityIcon';
import { TrendChart, type TrendPoint } from '../../components/project/TrendChart';
import { ModerationBadge } from '../../components/builder/ModerationBadge';
import { Colors } from '../../constants/theme';
import { ApiError } from '../../lib/api';
import {
  formatPossessionDate, formatMonthYear, formatNumberRange, formatRupeeRange, formatRupeesCompact,
} from '../../lib/format';
import {
  getMyProject, getProjectHistory, amenityLabel, displayProjectStatus,
  PROPERTY_TYPE_LABELS, type ApiProject, type ProjectHistory,
} from '../../services/projectsApi';

/**
 * A builder's read-only view of one of their own listings.
 *
 * Reads through `GET /projects/my/:id`, not the public `/projects/:id`, so a
 * DRAFT or PENDING_REVIEW listing — which has no public route at all — still
 * opens here. This is what `/builder/listings/:id` shows now; the form moved to
 * `/builder/listings/:id/edit`, reachable from the Edit button.
 *
 * It shows what a buyer would see plus the three things only the builder cares
 * about: where the listing sits in moderation, how it is performing, and which
 * documents are attached.
 */

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=70';

const STATUS_NOTE: Record<string, { icon: typeof Clock; tone: string; text: string }> = {
  DRAFT: {
    icon: FileEdit,
    tone: 'bg-black/[0.04] text-secondary',
    text: 'Draft — only you can see this. Submit it when you are ready for CREM to verify it.',
  },
  PENDING_REVIEW: {
    icon: Clock,
    tone: 'bg-amber-50 text-amber-800',
    text: 'Awaiting CREM verification. It is not visible to buyers yet.',
  },
  APPROVED: {
    icon: CheckCircle2,
    tone: 'bg-green/10 text-green',
    text: 'Verified and live. Any edit sends it back for re-verification.',
  },
  REJECTED: {
    icon: XCircle,
    tone: 'bg-red-50 text-red-700',
    text: 'Not approved. Address the notes below and resubmit from the edit form.',
  },
};

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-label uppercase tracking-wider">{label}</p>
      <p className="text-sm font-medium text-dark mt-1.5">{value}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 pt-10 border-t border-black/[0.06]">
      <Reveal className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-dark">{title}</h2>
      </Reveal>
      <Reveal delay={0.05}>{children}</Reveal>
    </section>
  );
}

export function BuilderListingDetail() {
  const { id } = useParams<{ id: string }>();

  const [project, setProject] = useState<ApiProject | null>(null);
  const [history, setHistory] = useState<ProjectHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      try {
        const p = await getMyProject(id);
        if (cancelled) return;
        setProject(p);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load this listing');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [id]);

  // Separate effect, and deliberately silent on failure: history is served by
  // the public project route, which has nothing to return for a listing that
  // has never been approved. A draft simply shows no charts.
  useEffect(() => {
    if (!project) return;
    let cancelled = false;

    getProjectHistory(project._id)
      .then((h) => { if (!cancelled) setHistory(h); })
      .catch(() => { /* no history for an unpublished listing */ });

    return () => { cancelled = true; };
  }, [project]);

  if (loading) {
    return (
      <div className="pt-6 pb-12">
        <div className="h-64 rounded-[28px] bg-black/[0.05] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-black/[0.05] animate-pulse" />
          ))}
        </div>
        <div className="h-40 rounded-2xl bg-black/[0.05] animate-pulse mt-6" />
        <p className="flex items-center justify-center gap-2 text-secondary text-sm mt-8">
          <Loader2 size={16} className="animate-spin" /> Loading listing…
        </p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="pt-6 pb-12">
        <Link to="/builder/listings" className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-dark mb-6">
          <ArrowLeft size={15} /> Back to listings
        </Link>
        <div className="rounded-2xl bg-white border border-black/[0.06] p-10 text-center">
          <p className="text-sm text-red-600">{error || 'This listing could not be found.'}</p>
        </div>
      </div>
    );
  }

  const images = project.images.length > 0 ? project.images.map((i) => i.url) : [PLACEHOLDER];
  const cover = images[0];
  const soldPercent = project.totalUnits > 0
    ? Math.round((project.soldUnits / project.totalUnits) * 100)
    : 0;
  const note = STATUS_NOTE[project.moderationStatus];
  const NoteIcon = note?.icon;
  const isLive = project.moderationStatus === 'APPROVED' && project.listingStatus === 'ACTIVE';

  const priceTrend: TrendPoint[] = (history?.priceHistory ?? [])
    .filter((p) => p.priceMin != null || p.priceMax != null)
    .map((p) => ({
      label: formatMonthYear(p.recordedAt),
      value: (((p.priceMin ?? p.priceMax) as number) + ((p.priceMax ?? p.priceMin) as number)) / 2,
    }));

  const salesTrend: TrendPoint[] = (history?.salesHistory ?? []).map((p) => ({
    label: formatMonthYear(p.recordedAt),
    value: p.soldUnits,
  }));

  const PERFORMANCE = [
    { label: 'Views', value: project.stats.views.toLocaleString('en-IN'), icon: Eye, tint: 'bg-primary/10', ink: 'text-primary' },
    { label: 'Inquiries', value: project.stats.inquiries.toLocaleString('en-IN'), icon: MessageSquare, tint: 'bg-green/10', ink: 'text-green' },
    { label: 'Saves', value: project.stats.saves.toLocaleString('en-IN'), icon: Heart, tint: 'bg-[#6b4fd8]/10', ink: 'text-[#6b4fd8]' },
    {
      label: 'Rating',
      value: project.rating.count > 0
        ? `${project.rating.average.toFixed(1)} (${project.rating.count})`
        : 'No ratings',
      icon: Star,
      tint: 'bg-star/15',
      ink: 'text-star',
    },
  ];

  return (
    <div className="pt-6 pb-12">
      <Reveal className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link to="/builder/listings" className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-dark">
          <ArrowLeft size={15} /> Back to listings
        </Link>
        <div className="flex items-center gap-2">
          {isLive && (
            <Link to={`/projects/${project.slug ?? project._id}`}>
              <Button variant="ghost" className="gap-2">
                <ExternalLink size={15} /> View public page
              </Button>
            </Link>
          )}
          <Link to={`/builder/listings/${project._id}/edit`}>
            <Button variant="dark" className="gap-2">
              <Pencil size={15} /> Edit listing
            </Button>
          </Link>
        </div>
      </Reveal>

      <Reveal>
        <div
          className="relative overflow-hidden rounded-[28px] p-6 md:p-8 min-h-[260px] flex flex-col justify-end bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.75)), url(${cover})`,
            backgroundColor: project.accentColor,
          }}
        >
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <ModerationBadge project={project} className="bg-white/95 backdrop-blur" />
            <span className="text-xs font-medium rounded-full px-2.5 py-1 bg-white/15 text-white backdrop-blur">
              {displayProjectStatus(project)}
            </span>
            {project.isCremVerified && (
              <span className="inline-flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-1 bg-white/15 text-white backdrop-blur">
                <ShieldCheck size={11} /> CREM verified
              </span>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">{project.name}</h1>
          {project.tagline && <p className="text-white/75 text-sm mt-1.5 max-w-2xl">{project.tagline}</p>}
          <p className="text-white/70 text-sm flex items-center gap-1.5 mt-2">
            <MapPin size={13} /> {project.locality}, {project.city}
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-sm text-white">
            <span className="font-semibold text-lg">{formatRupeeRange(project.price)}</span>
            {project.cremScore != null && (
              <span className="text-white/75">CREM score {project.cremScore}/10</span>
            )}
            {project.rating.count > 0 && (
              <span className="inline-flex items-center gap-1 text-white/75">
                <Star size={13} className="fill-white/75" /> {project.rating.average.toFixed(1)} · {project.rating.count} ratings
              </span>
            )}
          </div>
        </div>
      </Reveal>

      {note && NoteIcon && (
        <Reveal delay={0.05} className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 mt-5 text-sm ${note.tone}`}>
          <NoteIcon size={16} className="shrink-0 mt-0.5" />
          <div>
            <p>{note.text}</p>
            {project.moderationStatus === 'REJECTED' && project.adminReviewNotes && (
              <p className="mt-1 font-medium">{project.adminReviewNotes}</p>
            )}
          </div>
        </Reveal>
      )}

      <Reveal delay={0.1} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {PERFORMANCE.map((p) => {
          const Icon = p.icon;
          return (
            <div
              key={p.label}
              className="flex items-center gap-3 rounded-2xl bg-white border border-black/[0.06] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${p.tint}`}>
                <Icon size={17} className={p.ink} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-label uppercase tracking-wider">{p.label}</p>
                <p className="text-lg font-semibold text-dark leading-tight mt-0.5 truncate">{p.value}</p>
              </div>
            </div>
          );
        })}
      </Reveal>

      <Reveal delay={0.15} className="rounded-2xl bg-white border border-black/[0.06] p-6 mt-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-medium text-dark">Units sold</span>
          <span className="text-secondary tabular-nums">
            {project.totalUnits > 0
              ? `${project.soldUnits} of ${project.totalUnits} (${soldPercent}%)`
              : 'Unit count not set'}
          </span>
        </div>
        <Progress value={soldPercent} />
      </Reveal>

      {images.length > 1 && (
        <Section title="Gallery">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {images.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className={`rounded-2xl overflow-hidden bg-light ${index === 0 ? 'col-span-2 row-span-2 h-full min-h-[220px]' : 'h-[106px]'}`}
              >
                <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Specification">
        <div className="rounded-2xl bg-white border border-black/[0.06] p-6 grid grid-cols-2 md:grid-cols-4 gap-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <Info label="Price" value={formatRupeeRange(project.price)} />
          <Info
            label="Configuration"
            value={project.bhk.length > 0 ? `${project.bhk.join(', ')} BHK` : PROPERTY_TYPE_LABELS[project.propertyType]}
          />
          <Info label="Area" value={formatNumberRange(project.areaSqft, 'sqft')} />
          <Info label="Possession" value={formatPossessionDate(project.possessionDate)} />
          <Info
            label="RERA"
            value={project.rera.number ?? `Not registered (${project.rera.status.toLowerCase()})`}
          />
          <Info label="Property type" value={PROPERTY_TYPE_LABELS[project.propertyType]} />
          <Info
            label="Units sold"
            value={project.totalUnits > 0 ? `${project.soldUnits}/${project.totalUnits} (${soldPercent}%)` : '—'}
          />
          <Info label="Price / sqft" value={formatRupeeRange(project.pricePerSqft)} />
        </div>
      </Section>

      {history && (priceTrend.length >= 2 || salesTrend.length >= 2) && (
        <Section title="History">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <h3 className="text-sm font-semibold text-dark mb-4">Price</h3>
              {priceTrend.length >= 2 ? (
                <TrendChart data={priceTrend} color="#3a6fdb" formatValue={formatRupeesCompact} />
              ) : (
                <p className="text-sm text-secondary">No price changes recorded yet.</p>
              )}
            </div>
            <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <h3 className="text-sm font-semibold text-dark mb-4">Sales</h3>
              {salesTrend.length >= 2 ? (
                <TrendChart
                  data={salesTrend}
                  color={Colors.green}
                  formatValue={(v) => `${Math.round(v)} sold`}
                />
              ) : (
                <p className="text-sm text-secondary">No sales progress recorded yet.</p>
              )}
            </div>
          </div>
        </Section>
      )}

      {project.description && (
        <Section title="About this project">
          <p className="text-secondary whitespace-pre-wrap max-w-3xl leading-relaxed">
            {project.description}
          </p>
        </Section>
      )}

      {project.highlights.length > 0 && (
        <Section title="Highlights">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {project.highlights.map((highlight) => (
              <div
                key={highlight.title}
                className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              >
                <CheckCircle2 size={18} className="text-green mb-2.5" />
                <p className="font-medium text-dark text-sm">{highlight.title}</p>
                {highlight.subtitle && (
                  <p className="text-xs text-secondary mt-1">{highlight.subtitle}</p>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {project.amenities.length > 0 && (
        <Section title="Amenities">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {project.amenities.map((amenity) => (
              <div
                key={amenity}
                className="flex items-center gap-2.5 rounded-2xl bg-white border border-black/[0.06] p-4 text-sm text-dark shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              >
                <AmenityIcon name={amenity} size={18} className="text-primary shrink-0" />
                {amenityLabel(amenity)}
              </div>
            ))}
          </div>
        </Section>
      )}

      {project.unitTypes.length > 0 && (
        <Section title="Unit types">
          <div className="rounded-2xl bg-white border border-black/[0.06] overflow-x-auto shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-[11px] text-label uppercase tracking-wider border-b border-black/[0.06]">
                  <th className="font-medium px-5 py-3">Configuration</th>
                  <th className="font-medium px-5 py-3">Area</th>
                  <th className="font-medium px-5 py-3">Price</th>
                  <th className="font-medium px-5 py-3">Availability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {project.unitTypes.map((unit, index) => (
                  <tr key={`${unit.bhk}-${index}`}>
                    <td className="px-5 py-3.5 font-medium text-dark">{unit.bhk} BHK</td>
                    <td className="px-5 py-3.5 text-secondary">
                      {unit.areaSqft != null ? `${unit.areaSqft.toLocaleString('en-IN')} sqft` : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-secondary">
                      {formatRupeeRange({ min: unit.priceMin, max: unit.priceMax })}
                    </td>
                    <td className="px-5 py-3.5 text-secondary">
                      {unit.totalUnits > 0 ? `${unit.soldUnits}/${unit.totalUnits} sold` : 'On request'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Builder-only: a buyer never sees the document list, but the builder
          needs to confirm what is actually attached before resubmitting. */}
      {(project.rera.certificates.length > 0 || project.approvalDocuments.length > 0) && (
        <Section title="Documents">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <DocumentList
              title="RERA certificates"
              icon={ShieldCheck}
              documents={project.rera.certificates}
            />
            <DocumentList
              title="Approval documents"
              icon={Building2}
              documents={project.approvalDocuments}
            />
          </div>
        </Section>
      )}
    </div>
  );
}

function DocumentList({
  title,
  icon: Icon,
  documents,
}: {
  title: string;
  icon: typeof ShieldCheck;
  documents: ApiProject['approvalDocuments'];
}) {
  return (
    <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <h3 className="text-sm font-semibold text-dark flex items-center gap-2 mb-4">
        <Icon size={15} className="text-primary" /> {title}
      </h3>
      {documents.length === 0 ? (
        <p className="text-sm text-secondary">None attached.</p>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc, index) => (
            <li key={doc.key ?? `${doc.url}-${index}`}>
              <a
                href={doc.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-xl bg-light px-3 py-2.5 text-sm text-dark transition hover:bg-black/[0.06]"
              >
                <FileText size={14} className="text-secondary shrink-0" />
                <span className="truncate flex-1">{doc.name ?? `Document ${index + 1}`}</span>
                <ExternalLink size={13} className="text-label shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
