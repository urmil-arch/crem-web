import { api, apiFetchPaginated } from '../lib/api';

/**
 * Builder service — companies.
 *
 * A company can have more than one builder login under it (two staff members,
 * two phone numbers, one business). Moderation, RERA, trust score and rating
 * all live on the company; a login is just phone/email/name plus devices.
 */

export type CompanyStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';

export interface ApiCompany {
  _id: string;
  name: string;
  logo: string | null;
  email: string | null;
  supportEmail: string | null;
  phone: string | null;
  contactNumber: string | null;
  website: string | null;
  companyType: string | null;
  yearEstablished: number | null;
  reraRegistrationNumber: string | null;
  gstNumber: string | null;
  panNumber: string | null;
  city: string | null;
  state: string | null;
  officeAddress: string | null;
  yearsInBusiness: number | null;
  certifications: string[];
  trustScore: number;
  rating: { average: number; count: number };
  status: CompanyStatus;
  statusReason: string | null;
  subscriptionPlan: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiCompanyBuilder {
  _id: string;
  name: string | null;
  phone: string;
  email: string | null;
  /**
   * This login's own standing — a join request against an already-active
   * company sits at PENDING_APPROVAL until its owner or an admin approves it.
   * Do not confuse with the company's own status (`ApiCompany.status`):
   * a login can be pending under a perfectly active company.
   */
  status: BuilderStatus;
  statusReason: string | null;
  builderRole: BuilderRole;
  profilePhoto: string | null;
  designation: string | null;
  department: string | null;
  yearsOfExperience: number | null;
  /** Which document is on file — never the number itself; that stays server-side, write-only. */
  idProofType: 'AADHAAR' | 'PAN' | null;
  lastLoginAt: string | null;
  createdAt: string;
  roles: ApiTeamRoleAssignment[];
}

export interface ApiCompanyDetail extends ApiCompany {
  builders: ApiCompanyBuilder[];
}

/** A builder login plus the company it belongs to — backs the admin Builders page's flat, cross-company list. */
export interface ApiBuilderLogin extends ApiCompanyBuilder {
  company: ApiCompany;
}

/** Wire shape of GET /admins/companies/:id — company and its logins are separate objects. */
interface ApiCompanyDetailResponse {
  company: ApiCompany;
  builders: ApiCompanyBuilder[];
}

export const COMPANY_STATUS_LABELS: Record<CompanyStatus, string> = {
  PENDING_APPROVAL: 'Pending approval',
  ACTIVE: 'Active',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

/** Typeahead search — backs the company picker on the project form. */
export function searchCompanies(query: string, limit = 6) {
  const params = new URLSearchParams({ search: query, limit: String(limit) });
  return apiFetchPaginated<ApiCompany>(`/admins/companies?${params}`);
}

export interface ListCompaniesQuery {
  page?: number;
  limit?: number;
  status?: CompanyStatus;
  search?: string;
}

/** Full paginated list — backs the admin Builders page. */
export function listCompanies(query: ListCompaniesQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  return apiFetchPaginated<ApiCompany>(`/admins/companies?${params}`);
}

export const getCompany = async (id: string): Promise<ApiCompanyDetail> => {
  const { company, builders } = await api.get<ApiCompanyDetailResponse>(`/admins/companies/${id}`);
  return { ...company, builders };
};

export interface ListBuildersQuery {
  page?: number;
  limit?: number;
  companyId?: string;
  search?: string;
}

/** Cross-company builder logins list — backs the redesigned admin Builders page. */
export function listBuilders(query: ListBuildersQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  return apiFetchPaginated<ApiBuilderLogin>(`/admins/builders?${params}`);
}

/** Typeahead search — backs the builder picker on the project form. */
export function searchBuilders(query: string, limit = 6) {
  const params = new URLSearchParams({ search: query, limit: String(limit) });
  return apiFetchPaginated<ApiBuilderLogin>(`/admins/builders?${params}`);
}

/**
 * Creates a bare company — no login yet. An admin attributing a project to a
 * builder that does not exist in the directory uses this: the listing can be
 * linked immediately, and a login is staffed in separately (via addBuilder)
 * whenever the company's own people are ready to sign in.
 */
export const createCompany = (input: {
  name: string;
  city?: string;
  yearsInBusiness?: number;
}) => api.post<ApiCompany>('/admins/companies', input);

/**
 * Partial update of the Company record itself — name, city, size, certifications.
 * `trustScore` is SUPER_ADMIN-only server-side (BUILDERS_TRUST_SCORE_WRITE) — sending
 * it as a STAFF admin gets a 403, so callers should only include it when the signed-in
 * admin actually has that permission.
 */
export const updateCompany = (
  id: string,
  input: {
    name?: string;
    city?: string;
    yearsInBusiness?: number;
    certifications?: string[];
    logo?: string;
    trustScore?: number;
  },
) => api.patch<ApiCompany>(`/admins/companies/${id}`, input);

export interface BuilderLoginFields {
  name?: string;
  designation?: string;
  department?: string;
  yearsOfExperience?: number;
  idProofType?: 'AADHAAR' | 'PAN';
  /** Write-only — never echoed back by the server. Omit to leave whatever is on file untouched. */
  idProofNumber?: string;
}

/**
 * Adds a builder login under an existing company.
 *
 * `force` defaults away (undefined, not false) on the wire — the backend
 * checks the phone against buyer_db unless it's explicitly true, and only
 * ever needs to be true on a deliberate resubmit after the caller has seen
 * and confirmed past a "this number already has a buyer account" 409.
 */
export const addBuilder = (
  companyId: string,
  input: BuilderLoginFields & { phone: string; email: string; force?: boolean },
) => api.post<ApiCompanyBuilder>(`/admins/companies/${companyId}/builders`, input);

/** Partial update of a single builder login. */
export const updateBuilderLogin = (
  companyId: string,
  builderId: string,
  input: BuilderLoginFields & { phone?: string; email?: string },
) => api.patch<ApiCompanyBuilder>(`/admins/companies/${companyId}/builders/${builderId}`, input);

/** Hard-deletes a single builder login. Irreversible — the company itself is untouched. */
export const deleteBuilderLogin = (companyId: string, builderId: string) =>
  api.delete<void>(`/admins/companies/${companyId}/builders/${builderId}`);

/**
 * Admin override of a builder login's within-company authority — the same
 * decision the company's own Owner / Managing Director makes from their Team
 * page (`changeTeamMemberRole`), available here for the same reason every
 * other admin override on this login exists: an unreachable owner must not
 * be able to permanently strand their colleagues.
 */
export const changeBuilderRole = (builderId: string, role: BuilderRole) =>
  api.patch<ApiCompanyBuilder>(`/admins/builders/${builderId}/role`, { role });

/**
 * Admin override of a single login's join request — the same decision a
 * company owner makes on their own Team page, available here too since an
 * unreachable owner would otherwise leave a request stuck forever.
 */
export const approveBuilderLogin = (builderId: string) =>
  api.post<ApiCompanyBuilder>(`/admins/builders/${builderId}/approve`);

export const rejectBuilderLogin = (builderId: string, reason?: string) =>
  api.post<ApiCompanyBuilder>(`/admins/builders/${builderId}/reject`, reason ? { reason } : undefined);

export const approveCompany = (id: string) =>
  api.post<{ _id: string; status: CompanyStatus }>(`/admins/companies/${id}/approve`);

export const rejectCompany = (id: string, reason: string) =>
  api.post<{ _id: string; status: CompanyStatus }>(`/admins/companies/${id}/reject`, { reason });

export const suspendCompany = (id: string, reason: string) =>
  api.post<{ _id: string; status: CompanyStatus }>(`/admins/companies/${id}/suspend`, { reason });

// ─── Public company directory ─────────────────────────────────────────────

/**
 * A company as the public registration form sees it — four fields, and
 * deliberately not `ApiCompany`.
 *
 * The caller is anonymous, so the server does not return moderation status,
 * trust score or subscription plan on this route. Do not widen this type to
 * match `ApiCompany`: the fields are absent from the response, not merely
 * unused here.
 */
export interface ApiCompanyOption {
  _id: string;
  name: string;
  logo: string | null;
  city: string | null;
}

/**
 * The company picker on the builder registration form — the one anonymous read
 * into builder_db, hence its own unauthenticated endpoint rather than the
 * admin-scoped `/admins/companies` the rest of this file uses.
 *
 * Returns ACTIVE companies only, and that is not a filter this client can relax:
 * a company still awaiting approval has no approved owner, so a join request
 * against it would have nobody with the authority to answer it.
 */
export function searchPublicCompanies(query: string, limit = 8) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query.trim()) params.set('search', query.trim());
  return apiFetchPaginated<ApiCompanyOption>(`/companies?${params}`, { anonymous: true });
}

// ─── The signed-in owner's own team ───────────────────────────────────────

export type BuilderStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
export type BuilderRole = 'OWNER' | 'MEMBER';

export const BUILDER_STATUS_LABELS: Record<BuilderStatus, string> = {
  PENDING_APPROVAL: 'Awaiting approval',
  ACTIVE: 'Active',
  REJECTED: 'Declined',
  SUSPENDED: 'Suspended',
};

export const BUILDER_ROLE_LABELS: Record<BuilderRole, string> = {
  OWNER: 'Owner / Managing Director',
  MEMBER: 'Member',
};

/**
 * A descriptive organisational role — "Site Engineer on Green Heights" — held
 * by a team member, orthogonal to `BuilderRole` above. `BuilderRole` decides
 * who can manage the team at all; this is org-chart labelling with no access
 * control behind it, and a member can hold several at once.
 */
export type TeamRoleKey =
  | 'DIRECTOR'
  | 'GENERAL_MANAGER'
  | 'PROJECT_MANAGER'
  | 'SALES_MANAGER'
  | 'SALES_EXECUTIVE'
  | 'CRM_EXECUTIVE'
  | 'SITE_ENGINEER'
  | 'CIVIL_ENGINEER'
  | 'ELECTRICAL_ENGINEER'
  | 'PURCHASE_OFFICER'
  | 'SAFETY_OFFICER'
  | 'MARKETING_MANAGER'
  | 'ACCOUNTANT'
  | 'OTHER';

/** Mirrors common-core's `TeamRoleType` labels — keep the two in sync if that enum changes. */
export const TEAM_ROLE_LABELS: Record<TeamRoleKey, string> = {
  DIRECTOR: 'Director',
  GENERAL_MANAGER: 'General Manager / Project Director',
  PROJECT_MANAGER: 'Project Manager',
  SALES_MANAGER: 'Sales Manager',
  SALES_EXECUTIVE: 'Sales Executive',
  CRM_EXECUTIVE: 'CRM Executive',
  SITE_ENGINEER: 'Site Engineer',
  CIVIL_ENGINEER: 'Civil Engineer',
  ELECTRICAL_ENGINEER: 'Electrical Engineer',
  PURCHASE_OFFICER: 'Purchase Officer',
  SAFETY_OFFICER: 'Safety Officer',
  MARKETING_MANAGER: 'Marketing Manager',
  ACCOUNTANT: 'Accountant',
  OTHER: 'Other',
};

/** Every role a company can hand out that isn't a free-typed "Other" — the ChipGroup suggestion list. */
export const TEAM_ROLE_KEYS: TeamRoleKey[] = Object.keys(TEAM_ROLE_LABELS) as TeamRoleKey[];

/**
 * One role a team member holds. `projectIds` empty means the role applies
 * company-wide (e.g. a Director overseeing every project); `displayName` is
 * `customName` for `OTHER` and `TEAM_ROLE_LABELS[roleKey]` otherwise, computed
 * server-side so every client renders identical text.
 */
export interface ApiTeamRoleAssignment {
  _id: string;
  roleKey: TeamRoleKey;
  customName: string | null;
  displayName: string;
  projectIds: string[];
  assignedBy: string;
  assignedByType: 'ADMIN' | 'BUILDER';
  createdAt: string;
}

/**
 * One login under the signed-in owner's company.
 *
 * `status` here is the login's *own* standing, not the effective one that
 * `/builders/me` returns — the company is already the context of this list, so
 * collapsing the two would paint every row of a suspended company SUSPENDED and
 * hide which members still have an unanswered request underneath.
 */
export interface ApiTeamMember {
  _id: string;
  name: string | null;
  phone: string;
  email: string | null;
  status: BuilderStatus;
  statusReason: string | null;
  builderRole: BuilderRole;
  profilePhoto: string | null;
  designation: string | null;
  department: string | null;
  yearsOfExperience: number | null;
  lastLoginAt: string | null;
  createdAt: string;
  roles: ApiTeamRoleAssignment[];
}

export interface TeamCounts {
  total: number;
  pendingApproval: number;
  active: number;
  suspended: number;
  rejected: number;
  owners: number;
}

/**
 * Every call below is owner-only server-side and 403s for a MEMBER. The client
 * hides the surface as an affordance (`TeamSection` only renders for an
 * owner); the server is what enforces it, and both matter.
 */
export function listTeam(query: { page?: number; limit?: number; status?: BuilderStatus; search?: string } = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  return apiFetchPaginated<ApiTeamMember>(`/builders/company/team?${params}`);
}

export const getTeamCounts = () => api.get<TeamCounts>('/builders/company/team/counts');

export const approveTeamMember = (builderId: string) =>
  api.post<ApiTeamMember>(`/builders/company/team/${builderId}/approve`);

export const rejectTeamMember = (builderId: string, reason?: string) =>
  api.post<ApiTeamMember>(`/builders/company/team/${builderId}/reject`, { reason });

export const suspendTeamMember = (builderId: string, reason?: string) =>
  api.post<ApiTeamMember>(`/builders/company/team/${builderId}/suspend`, { reason });

export const reactivateTeamMember = (builderId: string) =>
  api.post<ApiTeamMember>(`/builders/company/team/${builderId}/reactivate`);

export const changeTeamMemberRole = (builderId: string, role: BuilderRole) =>
  api.patch<ApiTeamMember>(`/builders/company/team/${builderId}/role`, { role });

export const removeTeamMember = (builderId: string) =>
  api.delete<void>(`/builders/company/team/${builderId}`);

/**
 * Reassigns a listing's attribution to a team member, or unassigns it with
 * `builderId: null`.
 *
 * On builder-service, not project-service, because owner-ness and team
 * membership are only knowable there — it validates both and then writes
 * through. `null` is a real value here, not "leave unchanged".
 */
export const assignListing = (projectId: string, builderId: string | null) =>
  api.put<void>(`/builders/company/listings/${projectId}/assignee`, { builderId });

export const assignInquiry = (inquiryId: string, builderId: string | null) =>
  api.put<void>(`/builders/company/inquiries/${inquiryId}/assignee`, { builderId });

// ─── Organisational roles — owner side ────────────────────────────────────

export interface AssignRoleInput {
  roleKey: TeamRoleKey;
  customName?: string;
  projectIds?: string[];
}

export const listTeamRoles = (builderId: string) =>
  api.get<ApiTeamRoleAssignment[]>(`/builders/company/team/${builderId}/roles`);

export const assignTeamRole = (builderId: string, input: AssignRoleInput) =>
  api.post<ApiTeamRoleAssignment>(`/builders/company/team/${builderId}/roles`, input);

export const updateTeamRoleProjects = (builderId: string, assignmentId: string, projectIds: string[]) =>
  api.put<ApiTeamRoleAssignment>(`/builders/company/team/${builderId}/roles/${assignmentId}`, { projectIds });

export const removeTeamRole = (builderId: string, assignmentId: string) =>
  api.delete<void>(`/builders/company/team/${builderId}/roles/${assignmentId}`);

// ─── Organisational roles — admin override ────────────────────────────────

export const listBuilderRoles = (builderId: string) =>
  api.get<ApiTeamRoleAssignment[]>(`/admins/builders/${builderId}/roles`);

export const assignBuilderRole = (builderId: string, input: AssignRoleInput) =>
  api.post<ApiTeamRoleAssignment>(`/admins/builders/${builderId}/roles`, input);

export const updateBuilderRoleProjects = (builderId: string, assignmentId: string, projectIds: string[]) =>
  api.put<ApiTeamRoleAssignment>(`/admins/builders/${builderId}/roles/${assignmentId}`, { projectIds });

export const removeBuilderRole = (builderId: string, assignmentId: string) =>
  api.delete<void>(`/admins/builders/${builderId}/roles/${assignmentId}`);
