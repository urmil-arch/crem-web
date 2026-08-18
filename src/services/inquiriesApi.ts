import { api, apiFetchPaginated, type Pagination } from '../lib/api';

/**
 * Engagement service — buyer/builder inquiry threads.
 *
 * An inquiry is a conversation about one listing, not a single message: the
 * buyer opens it, the builder answers in the same thread, and both sides keep
 * writing. Sending a second inquiry on a listing the buyer already asked about
 * appends to the open thread server-side rather than creating a second lead,
 * so the UI can show one "Inquire" button without worrying about duplicates.
 *
 * Nullable fields are declared optional because the backend omits nulls from
 * the envelope entirely (`@JsonInclude(NON_NULL)`) — an absent `projectSlug`
 * and a null one mean the same thing here.
 */

// ─── Wire types ───────────────────────────────────────────────────────────

export type InquiryType =
  | 'GENERAL'
  | 'CALLBACK'
  | 'SITE_VISIT'
  | 'FLOOR_PLAN'
  | 'PAYMENT_PLAN'
  | 'UNIT_AVAILABILITY';

/**
 * NEW means the builder has never written in the thread — not "needs an answer
 * right now", which is `isAwaitingReply` and is orthogonal: a replied thread
 * the buyer has since written in again is REPLIED *and* awaiting.
 */
export type InquiryStatus = 'NEW' | 'REPLIED' | 'CLOSED';

export type MessageSender = 'BUYER' | 'BUILDER';

export interface ApiInquiryMessage {
  _id: string;
  sender: MessageSender;
  body: string;
  sentAt: string;
}

export interface ApiInquiry {
  _id: string;

  projectId: string;
  projectSlug?: string | null;
  projectName: string;
  projectLocality?: string | null;
  projectCity?: string | null;
  projectImageUrl?: string | null;

  buyerId: string;
  buyerName?: string | null;
  buyerPhone: string;
  buyerAvatarUrl?: string | null;

  builderId: string;
  builderName?: string | null;
  /** The company's logo, aliased the same way builderId/builderName are. */
  builderAvatarUrl?: string | null;

  type: InquiryType;
  status: InquiryStatus;
  isAwaitingReply: boolean;

  lastMessage: string;
  lastMessageBy: MessageSender;
  lastMessageAt: string;
  unreadByBuyer: number;
  unreadByBuilder: number;

  createdAt: string;
  updatedAt: string;

  /** Present on a thread response, absent on a list row. */
  messages?: ApiInquiryMessage[];
}

export interface InquiryStats {
  total: number;
  unread: number;
  awaitingReply: number;
  replied: number;
  closed: number;
}

// ─── Buyer ────────────────────────────────────────────────────────────────

/** `projectId` accepts an id or a slug — the detail page has whichever the URL carried. */
export const createInquiry = (input: { projectId: string; type?: InquiryType; message: string }) =>
  api.post<ApiInquiry>('/inquiries', input);

export function listMyInquiries(
  query: { page?: number; limit?: number; status?: InquiryStatus } = {},
): Promise<{ data: ApiInquiry[]; pagination: Pagination }> {
  return apiFetchPaginated<ApiInquiry>(`/inquiries/my?${toParams(query)}`);
}

/** Also marks the builder's messages read, which is why it is not cached anywhere. */
export const getMyInquiry = (id: string) => api.get<ApiInquiry>(`/inquiries/my/${id}`);

export const sendBuyerMessage = (id: string, message: string) =>
  api.post<ApiInquiry>(`/inquiries/my/${id}/messages`, { message });

export const myUnreadCount = () => api.get<{ unread: number }>('/inquiries/my/unread-count');

// ─── Builder ──────────────────────────────────────────────────────────────

/** `assignedTo` narrows to one team member's threads (a login id, or `"unassigned"`). */
export function listBuilderInquiries(
  query: {
    page?: number;
    limit?: number;
    status?: InquiryStatus;
    projectId?: string;
    awaitingReply?: boolean;
    assignedTo?: string;
    search?: string;
  } = {},
): Promise<{ data: ApiInquiry[]; pagination: Pagination }> {
  return apiFetchPaginated<ApiInquiry>(`/inquiries/builder?${toParams(query)}`);
}

export const builderInquiryStats = () => api.get<InquiryStats>('/inquiries/builder/stats');

export const getBuilderInquiry = (id: string) => api.get<ApiInquiry>(`/inquiries/builder/${id}`);

export const sendBuilderReply = (id: string, message: string) =>
  api.post<ApiInquiry>(`/inquiries/builder/${id}/messages`, { message });

/** Builder-only. A buyer's equivalent is simply not writing again. */
export const closeInquiry = (id: string) => api.post<ApiInquiry>(`/inquiries/builder/${id}/close`);

// ─── Enum <-> display ─────────────────────────────────────────────────────

export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  GENERAL: 'General',
  CALLBACK: 'Request callback',
  SITE_VISIT: 'Site visit',
  FLOOR_PLAN: 'Floor plan',
  PAYMENT_PLAN: 'Payment plan',
  UNIT_AVAILABILITY: 'Unit availability',
};

/**
 * The quick-question chips on the project page. Same four as the mobile app's
 * composer, in the same order, so the two clients categorise a lead
 * identically — see ../SYNC.md.
 */
export const QUICK_QUESTIONS: { type: InquiryType; label: string; message: string }[] = [
  {
    type: 'UNIT_AVAILABILITY',
    label: 'Unit availability',
    message: 'Which unit configurations are still available?',
  },
  {
    type: 'PAYMENT_PLAN',
    label: 'Payment plan',
    message: 'What payment plans and financing options do you offer?',
  },
  {
    type: 'SITE_VISIT',
    label: 'Site visit',
    message: 'I would like to schedule a site visit. What slots are available?',
  },
  {
    type: 'FLOOR_PLAN',
    label: 'Floor plan',
    message: 'Could you share the floor plans for this project?',
  },
];

function toParams(query: Record<string, unknown>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== false) params.set(k, String(v));
  });
  return params.toString();
}
