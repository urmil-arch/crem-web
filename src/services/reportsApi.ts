import { api, apiFetchPaginated } from '../lib/api';
import type { ApiProject } from './projectsApi';

/**
 * Verification service — admin-authored reports.
 *
 * A report is wired to exactly one project (`projectId`, unique server-side —
 * a second create against the same project 409s). `projectSnapshot` is a
 * denormalized copy of the project's display fields, captured once at create
 * time and immutable after that: a report describes the project as it was
 * investigated, not whatever it has since been renamed to.
 */

export type ReportStatus = 'DRAFT' | 'PUBLISHED';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type StageStatus = 'DONE' | 'IN_PROGRESS' | 'PENDING';
export type DeliveryStatus = 'ON_TIME' | 'DELAYED' | 'TRACKING';
export type FindingType = 'OK' | 'INFO' | 'WARN';

export interface ProjectSnapshot {
  name: string;
  slug: string;
  locality: string;
  city: string;
  builderName: string;
  heroImageUrl: string | null;
}

export interface TrustScoreItem { label: string; score: number }
export interface ConstructionStageItem { label: string; status: StageStatus; dateLabel: string }
export interface MaterialItem { icon: string; name: string; spec: string; verified: boolean }
export interface ReraComplianceItem { label: string; value: string; highlight: boolean }
export interface DeliveryRecordItem {
  projectLabel: string;
  detail: string;
  status: DeliveryStatus;
  badgeText: string;
  isCurrentProject: boolean;
}
export interface Complaints { activeCases: number; resolvedCases: number; sourceNote: string }
export interface FindingItem { type: FindingType; label: string; detail: string }
export interface SitePhotoItem { key: string; url: string }
export interface SiteVisit {
  inspectorName: string;
  inspectorRole: string;
  visitDate: string;
  findings: FindingItem[];
  photos: SitePhotoItem[];
}

export interface ApiReport {
  _id: string;
  projectId: string;
  projectSnapshot: ProjectSnapshot;
  status: ReportStatus;
  overallScore: number;
  confidenceLevel: ConfidenceLevel;
  asOfDate: string;
  trustScores: TrustScoreItem[];
  constructionProgressPercent: number;
  constructionStages: ConstructionStageItem[];
  materials: MaterialItem[];
  reraCompliance: ReraComplianceItem[];
  deliveryRecords: DeliveryRecordItem[];
  complaints: Complaints;
  siteVisit: SiteVisit;
  createdByAdminId: string;
  updatedByAdminId: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

/** List-row shape — no checklist content, just enough for a table. */
export interface ApiReportSummary {
  _id: string;
  projectId: string;
  projectSnapshot: ProjectSnapshot;
  status: ReportStatus;
  overallScore: number;
  updatedAt: string;
  publishedAt: string | null;
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = { DRAFT: 'Draft', PUBLISHED: 'Published' };
export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
export const STAGE_STATUS_LABELS: Record<StageStatus, string> = { DONE: 'Done', IN_PROGRESS: 'In progress', PENDING: 'Pending' };
export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = { ON_TIME: 'On time', DELAYED: 'Delayed', TRACKING: 'Tracking' };
export const FINDING_TYPE_LABELS: Record<FindingType, string> = { OK: 'OK', INFO: 'Info', WARN: 'Warning' };

/** Every field the checklist covers — everything PATCH accepts. */
export interface ReportEditableFields {
  overallScore: number;
  confidenceLevel: ConfidenceLevel;
  asOfDate: string;
  trustScores: TrustScoreItem[];
  constructionProgressPercent: number;
  constructionStages: ConstructionStageItem[];
  materials: MaterialItem[];
  reraCompliance: ReraComplianceItem[];
  deliveryRecords: DeliveryRecordItem[];
  complaints: Complaints;
  siteVisit: SiteVisit;
}

/** `projectId`/`projectSnapshot` are create-only — the binding is immutable after that. */
export interface CreateReportInput extends ReportEditableFields {
  projectId: string;
  projectSnapshot: ProjectSnapshot;
}

export type UpdateReportInput = ReportEditableFields;

export interface ListReportsQuery {
  page?: number;
  limit?: number;
  status?: ReportStatus;
  search?: string;
}

export function listReports(query: ListReportsQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  return apiFetchPaginated<ApiReportSummary>(`/reports?${params}`);
}

export const getReport = (id: string) => api.get<ApiReport>(`/reports/${id}`);

export const createReport = (input: CreateReportInput) => api.post<ApiReport>('/reports', input);

export const updateReport = (id: string, input: UpdateReportInput) => api.patch<ApiReport>(`/reports/${id}`, input);

export const publishReport = (id: string) => api.post<ApiReport>(`/reports/${id}/publish`);

export const unpublishReport = (id: string) => api.post<ApiReport>(`/reports/${id}/unpublish`);

export const deleteReport = (id: string) => api.delete<{ _id: string }>(`/reports/${id}`);

// ─── Site visit photos ──────────────────────────────────────────────────────

export interface ReportUploadTicket {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

/**
 * Presigned upload for a site-visit photo. Purpose is fixed server-side
 * (`SITE_VISIT_PHOTO`) — this call is not tied to a report id, so a photo can
 * be picked while drafting a brand-new report that has not been created yet,
 * same as every other checklist field only reaching the backend on save.
 */
export const requestSiteVisitUploadUrl = (input: { filename: string; mimeType: string; size?: number }) =>
  api.post<ReportUploadTicket>('/reports/media/upload-url', input);

/**
 * Builds `projectSnapshot` straight off an already-fetched `ApiProject` — no
 * extra call. `slug` falls back to '': `ApiProject.slug` is nullable but this
 * field is not, and there is no more honest placeholder than "no slug".
 */
export function snapshotFromProject(p: ApiProject): ProjectSnapshot {
  return {
    name: p.name,
    slug: p.slug ?? '',
    locality: p.locality,
    city: p.city,
    builderName: p.builderName,
    heroImageUrl: p.images[0]?.url ?? null,
  };
}
