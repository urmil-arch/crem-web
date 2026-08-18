import { api, apiFetchPaginated, ApiError, type Pagination } from '../lib/api';

/**
 * Catalog service — projects.
 *
 * The wire format is numeric throughout. Rupees for money, square feet for
 * area, ISO dates for dates, canonical enum keys for amenities. Formatting
 * happens in the UI; nothing here sends or expects a display string.
 */

// ─── Wire types ───────────────────────────────────────────────────────────

export interface Range {
  min?: number | null;
  max?: number | null;
}

export type PropertyType = 'APARTMENT' | 'VILLA' | 'PLOT' | 'COMMERCIAL' | 'PENTHOUSE' | 'STUDIO';
export type ConstructionStatus = 'UNDER_CONSTRUCTION' | 'READY_TO_MOVE' | 'UPCOMING';
export type ModerationStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
export type ListingStatus = 'ACTIVE' | 'SOLD_OUT' | 'ARCHIVED';
export type ReraStatus = 'REGISTERED' | 'PENDING' | 'EXPIRED' | 'MISMATCH';
export type OwnershipType = 'FREEHOLD' | 'LEASEHOLD' | 'COOPERATIVE_SOCIETY';
export type Facing = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'NORTH_EAST' | 'NORTH_WEST' | 'SOUTH_EAST' | 'SOUTH_WEST';
export type Furnishing = 'UNFURNISHED' | 'SEMI_FURNISHED' | 'FULLY_FURNISHED';

export interface ProjectDocument {
  url: string;
  key?: string;
  name?: string;
  mimeType?: string;
  size?: number;
  uploadedAt?: string;
}

export interface ApiProject {
  _id: string;
  slug: string | null;
  name: string;
  companyId: string | null;
  companyName: string;
  builderId: string | null;
  builderName: string;
  tagline: string | null;
  description: string | null;

  locality: string;
  city: string;
  address: string | null;
  coordinates: [number, number] | null;

  propertyType: PropertyType;
  constructionStatus: ConstructionStatus;
  isNewLaunch: boolean;

  bhk: number[];
  baths: number | null;
  price: Range | null;              // rupees
  originalPrice: Range | null;
  pricePerSqft: Range | null;       // rupees
  areaSqft: Range | null;
  carpetAreaSqft: number | null;
  builtUpAreaSqft: number | null;
  superBuiltUpAreaSqft: number | null;

  landAreaAcres: number | null;
  totalTowers: number | null;
  floors: Range | null;
  totalUnits: number;
  soldUnits: number;
  unitTypes: {
    bhk: number;
    baths?: number;
    areaSqft?: number;
    priceMin?: number;
    priceMax?: number;
    totalUnits: number;
    soldUnits: number;
    pricePerSqftMin?: number;
    pricePerSqftMax?: number;
    carpetAreaSqft?: number;
    builtUpAreaSqft?: number;
    superBuiltUpAreaSqft?: number;
    floorsAvailable?: string;
    facing?: Facing;
    furnishing?: Furnishing;
    floorPlanImage?: ProjectDocument | null;
  }[];
  possessionDate: string | null;    // ISO

  rera: { number: string | null; status: ReraStatus; validTill: string | null; certificates: ProjectDocument[] };
  approvalDocuments: ProjectDocument[];
  titleDocuments: ProjectDocument[];
  sitePlan: ProjectDocument | null;
  brochure: ProjectDocument | null;

  images: { url: string; key?: string; order?: number }[];
  accentColor: string;
  amenities: string[];              // canonical keys, see AMENITY_LABELS
  highlights: { icon?: string; title: string; subtitle?: string }[];

  moderationStatus: ModerationStatus;
  listingStatus: ListingStatus;
  adminReviewNotes: string | null;

  isCremVerified: boolean;
  isFeatured: boolean;
  badge: string | null;
  cremScore: number | null;
  rating: { average: number; count: number };
  stats: { views: number; inquiries: number; newInquiries: number; saves: number };

  state: string | null;
  pincode: string | null;
  landmark: string | null;
  ownershipType: OwnershipType | null;
  bookingAmount: number | null;
  maintenanceCharges: string | null;
  paymentPlan: string | null;
  priceNegotiable: boolean;
  brokerageApplicable: boolean;
  videoWalkthroughUrl: string | null;
  contactPerson: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  siteVisitAvailability: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  companyId?: string;
  companyName?: string;
  builderId?: string;
  builderName?: string;
  tagline?: string;
  description?: string;
  locality: string;
  city: string;
  address?: string;
  coordinates?: [number, number];
  propertyType?: PropertyType;
  constructionStatus?: ConstructionStatus;
  isNewLaunch?: boolean;
  bhk: number[];
  baths?: number;
  price?: Range;
  pricePerSqft?: Range;
  areaSqft?: Range;
  carpetAreaSqft?: number;
  builtUpAreaSqft?: number;
  superBuiltUpAreaSqft?: number;
  landAreaAcres?: number;
  totalTowers?: number;
  floors?: Range;
  totalUnits?: number;
  soldUnits?: number;
  possessionDate?: string | null;
  rera?: { number?: string; status?: ReraStatus };
  amenities?: string[];
  accentColor?: string;
  adminReviewNotes?: string;
  state?: string;
  pincode?: string;
  landmark?: string;
  ownershipType?: OwnershipType;
  bookingAmount?: number;
  maintenanceCharges?: string;
  paymentPlan?: string;
  priceNegotiable?: boolean;
  brokerageApplicable?: boolean;
  videoWalkthroughUrl?: string;
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
  siteVisitAvailability?: string;
  unitTypes?: {
    bhk: number;
    baths?: number;
    areaSqft?: number;
    priceMin?: number;
    priceMax?: number;
    totalUnits?: number;
    soldUnits?: number;
    pricePerSqftMin?: number;
    pricePerSqftMax?: number;
    carpetAreaSqft?: number;
    builtUpAreaSqft?: number;
    superBuiltUpAreaSqft?: number;
    floorsAvailable?: string;
    facing?: Facing;
    furnishing?: Furnishing;
  }[];
  /**
   * Builder submissions only, and only ever 'DRAFT' or 'PENDING_REVIEW' — the
   * server's builder schema rejects the other two outright, since a builder
   * awarding themselves APPROVED is what the review step exists to prevent.
   * Omitting it defaults to PENDING_REVIEW.
   */
  moderationStatus?: Extract<ModerationStatus, 'DRAFT' | 'PENDING_REVIEW'>;
}

export interface ListProjectsQuery {
  page?: number;
  limit?: number;
  q?: string;
  city?: string;
  propertyType?: PropertyType;
  constructionStatus?: ConstructionStatus;
  moderationStatus?: ModerationStatus;
  listingStatus?: ListingStatus;
  bhk?: number;
  /** Budget filters are sent in LAKHS; the backend converts to rupees. */
  minPriceLakhs?: number;
  maxPriceLakhs?: number;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'possession';
}

// ─── Calls ────────────────────────────────────────────────────────────────

export function listProjects(
  query: ListProjectsQuery = {},
): Promise<{ data: ApiProject[]; pagination: Pagination }> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  });
  return apiFetchPaginated<ApiProject>(`/projects?${params}`);
}

/** The search box's as-you-type dropdown. Prefix match on project name, locality and city. */
export interface ApiSuggestion {
  type: 'PROJECT' | 'LOCATION';
  label: string;
  value: string;
  /** Set only for `type: 'PROJECT'` — a `LOCATION` pick narrows the search instead of navigating. */
  slug: string | null;
}

export const suggestProjects = (q: string, limit = 5) =>
  api.get<ApiSuggestion[]>(`/projects/suggest?q=${encodeURIComponent(q)}&limit=${limit}`);

export const getProject = (idOrSlug: string) => api.get<ApiProject>(`/projects/${idOrSlug}`);

export const createProject = (input: CreateProjectInput) =>
  api.post<ApiProject>('/projects', input);

export const updateProject = (id: string, input: Partial<CreateProjectInput>) =>
  api.patch<ApiProject>(`/projects/${id}`, input);

export const archiveProject = (id: string) =>
  api.post<{ _id: string; listingStatus: ListingStatus }>(`/projects/${id}/archive`);

export const restoreProject = (id: string) =>
  api.post<{ _id: string; listingStatus: ListingStatus }>(`/projects/${id}/restore`);

export const deleteProject = (id: string) => api.delete<{ _id: string }>(`/projects/${id}`);

export const moderateProject = (
  id: string,
  moderationStatus: ModerationStatus,
  adminReviewNotes?: string,
) => api.post<ApiProject>(`/projects/${id}/moderate`, { moderationStatus, adminReviewNotes });

export const listCities = () => api.get<{ name: string; projectCount: number }[]>('/cities');

// ─── Enum <-> display ─────────────────────────────────────────────────────
// The backend stores canonical keys so a builder-created project and a catalog
// project can match on the same amenity filter. The two vocabularies that used
// to exist in the mock data ('Pool' vs 'Swimming Pool', '24×7' with a
// multiplication sign vs '24x7') could never match each other.

export const AMENITY_LABELS: Record<string, string> = {
  SWIMMING_POOL: 'Swimming Pool',
  GYM: 'Gym',
  CLUBHOUSE: 'Clubhouse',
  CHILDRENS_PLAY_AREA: "Children's Play Area",
  SECURITY_24X7: '24x7 Security',
  POWER_BACKUP: 'Power Backup',
  COVERED_PARKING: 'Covered Parking',
  GARDEN: 'Garden',
  LIFT: 'Lift',
  RAINWATER_HARVESTING: 'Rainwater Harvesting',
  INTERCOM: 'Intercom',
  CCTV_SURVEILLANCE: 'CCTV Surveillance',
};

export const AMENITY_KEYS = Object.keys(AMENITY_LABELS);

export const amenityLabel = (key: string) => AMENITY_LABELS[key] ?? key;

export const CONSTRUCTION_LABELS: Record<ConstructionStatus, string> = {
  UNDER_CONSTRUCTION: 'Under Construction',
  READY_TO_MOVE: 'Ready to Move',
  UPCOMING: 'Upcoming',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  APARTMENT: 'Apartment',
  VILLA: 'Villa',
  PLOT: 'Plot',
  COMMERCIAL: 'Commercial',
  PENTHOUSE: 'Penthouse',
  STUDIO: 'Studio',
};

/**
 * 'New Launch' is an editorial flag (isNewLaunch), not a construction stage —
 * folding it into constructionStatus is what made the buyer filter screen
 * unbuildable, since the same value would mean two different things.
 */
export const displayProjectStatus = (p: Pick<ApiProject, 'isNewLaunch' | 'constructionStatus'>): string =>
  p.isNewLaunch ? 'New Launch' : CONSTRUCTION_LABELS[p.constructionStatus];

// ─── Builder-scoped ───────────────────────────────────────────────────────

/**
 * A builder's own listings, including ones still awaiting verification.
 *
 * `builder` narrows to one team member's listings (a login id, or the literal
 * `"unassigned"`) — additive only, the company scope from the token still
 * applies underneath it.
 */
export function listMyProjects(
  query: { page?: number; limit?: number; moderationStatus?: ModerationStatus; builder?: string } = {},
): Promise<{ data: ApiProject[]; pagination: Pagination }> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null) params.set(k, String(v));
  });
  return apiFetchPaginated<ApiProject>(`/projects/my?${params}`);
}

export const getMyProject = (id: string) => api.get<ApiProject>(`/projects/my/${id}`);

/** Always lands as PENDING_REVIEW — only an admin can publish. */
export const createMyProject = (input: CreateProjectInput) =>
  api.post<ApiProject>('/projects/my', input);

/** Editing an approved listing sends it back for re-verification. */
export const updateMyProject = (id: string, input: Partial<CreateProjectInput>) =>
  api.patch<ApiProject>(`/projects/my/${id}`, input);

/** Sales progress does not trigger re-review — it is inventory, not content. */
export const updateMySales = (id: string, soldUnits: number) =>
  api.patch<ApiProject>(`/projects/my/${id}/sales`, { soldUnits });

export const archiveMyProject = (id: string) =>
  api.post<{ _id: string; listingStatus: ListingStatus }>(`/projects/my/${id}/archive`);

// ─── Media ────────────────────────────────────────────────────────────────

export interface UploadTicket {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

/**
 * Canonical `MediaPurpose` keys, exactly as the backend enum spells them.
 *
 * These used to be sent as `'projectImage'` / `'reraCertificate'` /
 * `'approvalDocument'`, which the Java backend rejects outright — its enum has
 * no camelCase alias and no case-insensitive fallback, so *every* upload
 * returned `400 Malformed request body` before the presign was even attempted.
 * Photos, RERA certificates and approval documents were all unuploadable from
 * this app, on both the builder and the admin path.
 *
 * Same rule as amenities and every status: the client sends the canonical key
 * and formats for display locally. Never a display string on the wire.
 */
export type MediaPurpose =
  | 'PROJECT_IMAGE'
  | 'RERA_CERTIFICATE'
  | 'APPROVAL_DOCUMENT'
  | 'TITLE_DOCUMENT'
  | 'SITE_PLAN'
  | 'BROCHURE'
  | 'FLOOR_PLAN';

export const requestUploadUrl = (input: {
  filename: string;
  mimeType: string;
  size?: number;
  purpose?: MediaPurpose;
}) => api.post<UploadTicket>('/projects/media/upload-url', input);

/**
 * PUTs the file straight to object storage.
 *
 * Deliberately a bare fetch, not apiFetch: the target is the storage host, not
 * our API, so it must not receive an Authorization header (the presigned URL
 * carries its own signature) and its response is not our JSON envelope.
 */
export async function uploadToStorage(uploadUrl: string, file: File): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    // Must match the ContentType bound into the signature, or storage rejects it.
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) throw new ApiError(`Upload failed (${res.status})`, res.status);
}

export const attachMedia = (
  projectId: string,
  files: {
    images?: { key: string; name?: string; mimeType?: string; size?: number }[];
    reraCertificates?: { key: string; name?: string; mimeType?: string; size?: number }[];
    approvalDocuments?: { key: string; name?: string; mimeType?: string; size?: number }[];
    titleDocuments?: { key: string; name?: string; mimeType?: string; size?: number }[];
    /** Singular — replaces whatever was attached, unlike every other media field here. */
    sitePlan?: { key: string; name?: string; mimeType?: string; size?: number };
    /** Singular — replaces whatever was attached, unlike every other media field here. */
    brochure?: { key: string; name?: string; mimeType?: string; size?: number };
    /**
     * Targets one entry inside `unitTypes` by its `bhk` business key, not the
     * whole project document — both must be supplied together.
     */
    floorPlanBhk?: number;
    floorPlanImage?: { key: string; name?: string; mimeType?: string; size?: number };
  },
) =>
  api.post<{
    images: { url: string; key?: string; order?: number }[];
    reraCertificates: ProjectDocument[];
    approvalDocuments: ProjectDocument[];
    titleDocuments: ProjectDocument[];
    sitePlan: ProjectDocument | null;
    brochure: ProjectDocument | null;
    unitTypes?: ApiProject['unitTypes'];
  }>(`/projects/${projectId}/media`, files);

export const removeProjectImage = (projectId: string, key: string) =>
  api.delete<{ images: { url: string; key?: string; order?: number }[] }>(
    `/projects/${projectId}/media?key=${encodeURIComponent(key)}`,
  );

/**
 * Moves the given photo to `images[0]`, the cover image every page reads.
 * Nothing else marks a photo as "the thumbnail" — the array's own order is it.
 */
export const setProjectThumbnail = (projectId: string, key: string) =>
  api.patch<{ images: { url: string; key?: string; order?: number }[] }>(
    `/projects/${projectId}/media/thumbnail?key=${encodeURIComponent(key)}`,
  );

/**
 * Removes a RERA certificate or an approval document. A separate route from the
 * image delete above, deliberately — see the backend's `MediaController`.
 *
 * Returns the whole media set, not just the affected array, so the caller
 * re-renders from one shape whichever purpose it removed.
 */
export const removeProjectDocument = (
  projectId: string,
  purpose: Exclude<MediaPurpose, 'PROJECT_IMAGE'>,
  key: string,
  /** Only meaningful (and required server-side) for 'FLOOR_PLAN' — every other purpose ignores it. */
  bhk?: number,
) =>
  api.delete<{
    images: { url: string; key?: string; order?: number }[];
    reraCertificates: ProjectDocument[];
    approvalDocuments: ProjectDocument[];
    titleDocuments: ProjectDocument[];
    sitePlan: ProjectDocument | null;
    brochure: ProjectDocument | null;
    unitTypes?: ApiProject['unitTypes'];
  }>(
    `/projects/${projectId}/media/document?purpose=${purpose}&key=${encodeURIComponent(key)}${
      bhk !== undefined ? `&bhk=${bhk}` : ''
    }`,
  );

// ─── Views ────────────────────────────────────────────────────────────────

/**
 * Counts one view of a listing. Anonymous-allowed on purpose — most catalogue
 * traffic is signed out.
 *
 * The server dedupes per viewer per day and ignores the owning builder's own
 * views, so calling this on every mount is correct and the client needs no
 * memory of what it has already reported. Failures are swallowed by the caller:
 * a analytics ping must never surface an error on a page that rendered fine.
 */
export const recordProjectView = (idOrSlug: string) =>
  api.post<void>(`/projects/${idOrSlug}/view`);

// ─── Builder portfolio stats ──────────────────────────────────────────────

export interface DailyViews {
  date: string;   // ISO date, an Indian calendar day
  views: number;
}

/**
 * One call behind the whole builder dashboard. Scoped to the signed-in
 * builder's company server-side — there is no parameter to widen past that.
 * `getMyProjectStats`'s optional `builder` narrows within the company, same
 * as `listMyProjects`'s own `builder` param.
 */
export interface BuilderStats {
  listings: {
    total: number;
    draft: number;
    pendingReview: number;
    approved: number;
    rejected: number;
    archived: number;
    /** APPROVED and not archived — the only combination a buyer can see. */
    live: number;
  };
  /** Archived listings excluded; they are not for sale. */
  units: { total: number; sold: number };
  /** Weighted by each listing's rating count, not a mean of means. */
  rating: { average: number; count: number };
  rera: { registered: number; total: number };
  /** `last7Days` is dense — seven entries, oldest first, zeros included. */
  views: { total: number; last7Days: DailyViews[] };
}

export const getMyProjectStats = (builder?: string) =>
  api.get<BuilderStats>(`/projects/my/stats${builder ? `?builder=${encodeURIComponent(builder)}` : ''}`);

// ─── Price & sales history ────────────────────────────────────────────────
// One point per actual change, not a daily bucket — price and soldUnits only
// move when someone saves an edit, so unlike `DailyViews` there is no gap to
// zero-fill.

export interface PriceHistoryPoint {
  recordedAt: string;
  priceMin: number | null;
  priceMax: number | null;
}

export interface SalesHistoryPoint {
  recordedAt: string;
  soldUnits: number;
  totalUnits: number;
}

export interface ProjectHistory {
  priceHistory: PriceHistoryPoint[];
  salesHistory: SalesHistoryPoint[];
}

export const getProjectHistory = (idOrSlug: string) =>
  api.get<ProjectHistory>(`/projects/${idOrSlug}/history`);
