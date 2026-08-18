import { useCallback, useState } from 'react';
import type {
  ApiReport, ConfidenceLevel, CreateReportInput, DeliveryStatus, FindingType, ProjectSnapshot, SitePhotoItem, StageStatus,
} from '../../services/reportsApi';

/**
 * Form state and wire conversion for the report checklist form.
 *
 * Every enum field uses `SelectField`, whose `{value, label}[]` shape already
 * separates the wire value from its display text — unlike `useProjectForm`'s
 * `ChipGroup`-backed fields, which need a `_KEY`/`_LABEL` map pair because a
 * chip's label IS its value. So form state here holds the literal wire
 * constant ('DONE', 'HIGH', ...) throughout; there is no conversion step for
 * any enum in toPayload/formFromReport.
 */

export interface TrustScoreRow { label: string; score: string }
export interface ConstructionStageRow { label: string; status: StageStatus; dateLabel: string }
export interface MaterialRow { icon: string; name: string; spec: string; verified: boolean }
export interface ReraComplianceRow { label: string; value: string; highlight: boolean }
export interface DeliveryRecordRow {
  projectLabel: string;
  detail: string;
  status: DeliveryStatus;
  badgeText: string;
  isCurrentProject: boolean;
}
export interface FindingRow { type: FindingType; label: string; detail: string }

export interface ReportFormState {
  projectId: string;
  projectSnapshot: ProjectSnapshot | null;

  confidenceLevel: ConfidenceLevel;
  asOfDate: string;

  trustScores: TrustScoreRow[];

  constructionProgressPercent: string;
  constructionStages: ConstructionStageRow[];

  materials: MaterialRow[];
  reraCompliance: ReraComplianceRow[];
  deliveryRecords: DeliveryRecordRow[];

  complaintsActiveCases: string;
  complaintsResolvedCases: string;
  complaintsSourceNote: string;

  inspectorName: string;
  inspectorRole: string;
  visitDate: string;
  findings: FindingRow[];
  sitePhotos: SitePhotoItem[];
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export const EMPTY_FORM: ReportFormState = {
  projectId: '',
  projectSnapshot: null,
  confidenceLevel: 'MEDIUM',
  asOfDate: todayIso(),
  trustScores: [],
  constructionProgressPercent: '',
  constructionStages: [],
  materials: [],
  reraCompliance: [],
  deliveryRecords: [],
  complaintsActiveCases: '0',
  complaintsResolvedCases: '0',
  complaintsSourceNote: '',
  inspectorName: '',
  inspectorRole: '',
  visitDate: todayIso(),
  findings: [],
  sitePhotos: [],
};

/**
 * The overall score is not editable input — it's the average of the trust
 * scores below it. Rows with a blank or non-numeric score are excluded rather
 * than counted as zero, so a half-filled-in row doesn't drag the average down.
 */
export function computeOverallScore(trustScores: TrustScoreRow[]): number {
  const values = trustScores
    .filter((t) => t.score.trim() !== '')
    .map((t) => Number(t.score))
    .filter((v) => Number.isFinite(v));
  if (values.length === 0) return 0;
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Math.round(avg * 10) / 10;
}

/** Populates the form from an existing report, for the edit case. */
export function formFromReport(r: ApiReport): ReportFormState {
  return {
    projectId: r.projectId,
    projectSnapshot: r.projectSnapshot,
    confidenceLevel: r.confidenceLevel,
    asOfDate: r.asOfDate,
    trustScores: r.trustScores.map((t) => ({ label: t.label, score: String(t.score) })),
    constructionProgressPercent: String(r.constructionProgressPercent),
    constructionStages: r.constructionStages.map((s) => ({ ...s })),
    materials: r.materials.map((m) => ({ ...m })),
    reraCompliance: r.reraCompliance.map((c) => ({ ...c })),
    deliveryRecords: r.deliveryRecords.map((d) => ({ ...d })),
    complaintsActiveCases: String(r.complaints.activeCases),
    complaintsResolvedCases: String(r.complaints.resolvedCases),
    complaintsSourceNote: r.complaints.sourceNote,
    inspectorName: r.siteVisit.inspectorName,
    inspectorRole: r.siteVisit.inspectorRole,
    visitDate: r.siteVisit.visitDate,
    findings: r.siteVisit.findings.map((f) => ({ ...f })),
    sitePhotos: r.siteVisit.photos.map((p) => ({ ...p })),
  };
}

const n = (v: string) => Number(v) || 0;

/**
 * Returns the full create shape. PATCH sends the same editable fields minus
 * `projectId`/`projectSnapshot` — the edit page's save handler destructures
 * those two off before calling `updateReport`, since the binding is
 * immutable after creation.
 */
export function toPayload(form: ReportFormState): CreateReportInput {
  return {
    projectId: form.projectId,
    projectSnapshot: form.projectSnapshot as ProjectSnapshot, // guarded by isValid before this is ever called
    overallScore: computeOverallScore(form.trustScores),
    confidenceLevel: form.confidenceLevel,
    asOfDate: form.asOfDate,
    trustScores: form.trustScores.map((t) => ({ label: t.label.trim(), score: n(t.score) })),
    constructionProgressPercent: n(form.constructionProgressPercent),
    constructionStages: form.constructionStages.map((s) => ({
      label: s.label.trim(), status: s.status, dateLabel: s.dateLabel.trim(),
    })),
    materials: form.materials.map((m) => ({
      icon: m.icon.trim(), name: m.name.trim(), spec: m.spec.trim(), verified: m.verified,
    })),
    reraCompliance: form.reraCompliance.map((c) => ({
      label: c.label.trim(), value: c.value.trim(), highlight: c.highlight,
    })),
    deliveryRecords: form.deliveryRecords.map((d) => ({
      projectLabel: d.projectLabel.trim(), detail: d.detail.trim(), status: d.status,
      badgeText: d.badgeText.trim(), isCurrentProject: d.isCurrentProject,
    })),
    complaints: {
      activeCases: n(form.complaintsActiveCases),
      resolvedCases: n(form.complaintsResolvedCases),
      sourceNote: form.complaintsSourceNote.trim(),
    },
    siteVisit: {
      inspectorName: form.inspectorName.trim(),
      inspectorRole: form.inspectorRole.trim(),
      visitDate: form.visitDate,
      findings: form.findings.map((f) => ({ type: f.type, label: f.label.trim(), detail: f.detail.trim() })),
      photos: form.sitePhotos,
    },
  };
}

export function useReportForm(initial?: ApiReport) {
  const [form, setForm] = useState<ReportFormState>(initial ? formFromReport(initial) : EMPTY_FORM);

  const set = useCallback(
    <K extends keyof ReportFormState>(key: K, value: ReportFormState[K]) =>
      setForm((f) => ({ ...f, [key]: value })),
    [],
  );
  const reset = useCallback((r?: ApiReport) => setForm(r ? formFromReport(r) : EMPTY_FORM), []);

  const progress = Number(form.constructionProgressPercent);
  const isValid =
    form.projectId.trim() !== '' &&
    form.projectSnapshot !== null &&
    form.constructionProgressPercent.trim() !== '' && Number.isFinite(progress) && progress >= 0 && progress <= 100 &&
    form.asOfDate.trim() !== '';

  return { form, set, setForm, reset, isValid };
}
