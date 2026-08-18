import { computeOverallScore } from './useReportForm';
import type { ReportFormState } from './useReportForm';
import {
  CONFIDENCE_LABELS, FINDING_TYPE_LABELS, type FindingType, type StageStatus,
} from '../../services/reportsApi';

/**
 * Renders the current checklist form the way `crem-canvas`'s real buyer
 * report screen (`app/(buyer)/project/report/[id].tsx`) lays it out — same
 * section order, same dark trust-score card, same site-visit card — so an
 * admin can see roughly how a report will read on mobile without needing
 * Expo running. This is a restyled approximation built in web, not the
 * native screen itself: it can drift from the real app if that screen's
 * design changes independently. It also omits "Units & Sales Breakdown",
 * which the mobile screen renders from the *project* record, not the report
 * form this editor owns.
 */

function ScoreCircle({ score }: { score: number }) {
  const SIZE = 88;
  const STROKE = 6;
  const R = (SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * R;
  const GAP = 0.12;
  const FILL_RATIO = (score / 10) * (1 - GAP);
  const dashFill = FILL_RATIO * CIRCUMFERENCE;
  const dashGap = CIRCUMFERENCE - dashFill;
  const ROTATION = -90 + (GAP / 2) * 360;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} className="absolute">
        <circle
          cx={SIZE / 2} cy={SIZE / 2} r={R}
          stroke="rgba(255,255,255,0.12)" strokeWidth={STROKE} fill="none"
          strokeDasharray={`${(1 - GAP) * CIRCUMFERENCE} ${GAP * CIRCUMFERENCE}`}
          strokeLinecap="round"
          transform={`rotate(${ROTATION} ${SIZE / 2} ${SIZE / 2})`}
        />
        <circle
          cx={SIZE / 2} cy={SIZE / 2} r={R}
          stroke="#22c55e" strokeWidth={STROKE} fill="none"
          strokeDasharray={`${dashFill} ${dashGap + GAP * CIRCUMFERENCE}`}
          strokeLinecap="round"
          transform={`rotate(${ROTATION} ${SIZE / 2} ${SIZE / 2})`}
        />
      </svg>
      <span className="text-white text-2xl font-semibold">{score}</span>
      <span className="text-white/50 text-[10px] absolute bottom-2.5">/10</span>
    </div>
  );
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="text-[11px] text-white/70 w-24 shrink-0 truncate">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full bg-green" style={{ width: `${(score / 10) * 100}%` }} />
      </div>
      <span className="text-[11px] text-white w-6 text-right shrink-0">{score}</span>
    </div>
  );
}

const STAGE_DOT: Record<StageStatus, string> = { DONE: 'bg-green', IN_PROGRESS: 'bg-amber-500', PENDING: 'bg-black/20' };

function SectionLabel({ label }: { label: string }) {
  return <p className="text-[11px] font-semibold tracking-wide text-label uppercase px-4 pt-4 pb-2">{label}</p>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="mx-4 rounded-2xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] p-3.5">{children}</div>;
}

const FINDING_ICON: Record<FindingType, string> = { OK: 'text-green', INFO: 'text-amber-500', WARN: 'text-amber-500' };

interface Props {
  form: ReportFormState;
}

export function MobileReportPreview({ form }: Props) {
  const snapshot = form.projectSnapshot;
  const overallScore = computeOverallScore(form.trustScores);
  const progress = Number(form.constructionProgressPercent) || 0;

  if (!snapshot) {
    return (
      <div className="flex items-center justify-center h-full px-8 text-center">
        <p className="text-sm text-white/70">Pick a project to preview how this report will look on mobile.</p>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <div
        className="relative h-[150px] bg-cover bg-center flex items-end"
        style={{
          backgroundImage: snapshot.heroImageUrl
            ? `linear-gradient(rgba(0,0,0,0.22), rgba(0,0,0,0.68)), url(${snapshot.heroImageUrl})`
            : 'linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.7))',
        }}
      >
        <div className="flex items-center gap-2.5 p-3.5 w-full">
          <div className="w-9 h-9 rounded-full bg-white/25 flex items-center justify-center text-white font-semibold shrink-0">
            {snapshot.builderName[0] ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-white text-sm font-semibold truncate">{snapshot.name || 'Untitled project'}</p>
            <p className="text-white/75 text-xs truncate">{snapshot.builderName} · {snapshot.locality}</p>
          </div>
        </div>
      </div>

      <div className="-mt-6 relative z-10">
        <div className="mx-4 rounded-2xl overflow-hidden relative p-4" style={{
          background: 'linear-gradient(135deg, rgba(60,65,76,0.98), rgba(34,38,46,0.98) 50%, rgba(18,20,24,1))',
        }}>
          <p className="text-white/90 text-xs font-semibold mb-3">CREM Trust Score</p>
          <div className="flex items-center gap-4">
            <ScoreCircle score={overallScore} />
            <div className="flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 mb-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green" />
                <span className="text-white text-[10px] font-medium leading-tight">
                  {CONFIDENCE_LABELS[form.confidenceLevel].toUpperCase()} CONFIDENCE
                </span>
              </div>
              <p className="text-white/50 text-[11px]">Updated {form.asOfDate || '—'}</p>
            </div>
          </div>
          {form.trustScores.length > 0 && (
            <>
              <div className="h-px bg-white/10 my-3" />
              <div>
                {form.trustScores.map((s, i) => (
                  <ScoreBar key={i} label={s.label || 'Untitled'} score={Number(s.score) || 0} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <SectionLabel label="Construction progress" />
      <Card>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-secondary">Overall completion</span>
          <span className="text-sm font-semibold text-dark">{progress}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden mb-3">
          <div className="h-full rounded-full bg-green" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
        {form.constructionStages.map((s, i) => (
          <div key={i} className={`flex items-center gap-2.5 py-2 ${i > 0 ? 'border-t border-black/[0.06]' : ''}`}>
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${STAGE_DOT[s.status]}`} />
            <span className="text-xs text-dark flex-1 truncate">{s.label || 'Untitled stage'}</span>
            <span className="text-xs text-label shrink-0">{s.dateLabel}</span>
          </div>
        ))}
      </Card>

      {form.materials.length > 0 && (
        <>
          <SectionLabel label="Construction materials" />
          <Card>
            {form.materials.map((m, i) => (
              <div key={i} className={`flex items-center gap-2.5 py-2 ${i > 0 ? 'border-t border-black/[0.06]' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-dark truncate">{m.name || 'Untitled material'}</p>
                  <p className="text-[11px] text-label truncate">{m.spec}</p>
                </div>
                {m.verified && (
                  <span className="text-[10px] font-medium text-green bg-green/10 rounded-full px-2 py-0.5 shrink-0">Verified</span>
                )}
              </div>
            ))}
          </Card>
        </>
      )}

      {form.reraCompliance.length > 0 && (
        <>
          <SectionLabel label="RERA & compliance" />
          <Card>
            {form.reraCompliance.map((r, i) => (
              <div key={i} className={`flex items-center justify-between py-2 ${i > 0 ? 'border-t border-black/[0.06]' : ''}`}>
                <span className="text-xs text-secondary">{r.label || 'Untitled'}</span>
                <span className={`text-xs font-medium ${r.highlight ? 'text-green' : 'text-dark'}`}>{r.value}</span>
              </div>
            ))}
          </Card>
        </>
      )}

      {form.deliveryRecords.length > 0 && (
        <>
          <SectionLabel label="Builder's delivery record" />
          <Card>
            {form.deliveryRecords.map((d, i) => (
              <div key={i} className={`py-2 ${i > 0 ? 'border-t border-black/[0.06]' : ''}`}>
                <p className="text-xs font-medium text-dark truncate">
                  {d.projectLabel || 'Untitled project'}{d.isCurrentProject && <span className="text-label"> · this project</span>}
                </p>
                <p className="text-[11px] text-label truncate mb-1">{d.detail}</p>
                <span className="text-[10px] font-medium text-secondary bg-black/[0.04] rounded-full px-2 py-0.5">{d.badgeText}</span>
              </div>
            ))}
          </Card>
        </>
      )}

      <SectionLabel label="Complaints & legal cases" />
      <Card>
        <div className="flex items-center">
          <div className="flex-1 text-center py-2">
            <p className="text-lg font-semibold text-dark">{form.complaintsActiveCases || 0}</p>
            <p className="text-[11px] text-label">Active cases</p>
          </div>
          <div className="w-px h-8 bg-black/[0.06]" />
          <div className="flex-1 text-center py-2">
            <p className="text-lg font-semibold text-dark">{form.complaintsResolvedCases || 0}</p>
            <p className="text-[11px] text-label">Resolved</p>
          </div>
        </div>
        {form.complaintsSourceNote && (
          <>
            <div className="h-px bg-black/[0.06] my-1" />
            <p className="text-[10px] text-label pt-1.5">{form.complaintsSourceNote}</p>
          </>
        )}
      </Card>

      <SectionLabel label="CREM site visit" />
      <Card>
        <div className="flex items-center gap-2.5 pb-2.5">
          <div className="w-9 h-9 rounded-full bg-dark flex items-center justify-center text-white text-xs font-semibold shrink-0">
            {form.inspectorName ? form.inspectorName[0] : '?'}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-dark truncate">{form.inspectorName || 'Inspector not set'}</p>
            <p className="text-[11px] text-label truncate">{form.inspectorRole}{form.inspectorRole && ' · '}{form.visitDate}</p>
          </div>
        </div>

        {form.findings.length > 0 && (
          <>
            <div className="h-px bg-black/[0.06]" />
            <div className="py-2 space-y-1.5">
              {form.findings.map((f, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <span className={`text-xs mt-0.5 shrink-0 ${FINDING_ICON[f.type]}`}>
                    {f.type === 'OK' ? '✓' : 'ℹ'}
                  </span>
                  <p className="text-xs text-dark">
                    <span className="font-medium">{f.label || FINDING_TYPE_LABELS[f.type]}</span>
                    {f.detail && <span className="text-secondary"> · {f.detail}</span>}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="h-px bg-black/[0.06]" />
        <p className="text-[11px] font-medium text-secondary pt-2 pb-1.5">Site visit photos ({form.sitePhotos.length})</p>
        <div className="flex gap-1.5">
          {form.sitePhotos.length === 0 ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="w-14 h-14 rounded-lg bg-black/[0.04] flex items-center justify-center text-label text-lg">+</div>
            ))
          ) : (
            form.sitePhotos.slice(0, 3).map((p) => (
              <img key={p.key} src={p.url} alt="" className="w-14 h-14 rounded-lg object-cover" />
            ))
          )}
          {form.sitePhotos.length > 3 && (
            <div className="w-14 h-14 rounded-lg bg-black/[0.04] flex items-center justify-center text-label text-xs font-medium">
              +{form.sitePhotos.length - 3}
            </div>
          )}
        </div>
      </Card>

      <p className="text-[10px] text-label leading-relaxed px-4 pt-4">
        This report is CREM's independent verification of {snapshot.name || 'this project'}.
        Information accurate as of {form.asOfDate || '—'}.
      </p>
    </div>
  );
}
