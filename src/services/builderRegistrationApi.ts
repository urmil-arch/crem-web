import { api, ApiError } from '../lib/api';

/**
 * Builder self-registration — the four-step flow behind
 * `/register/builder`.
 *
 * The ordering is not a UI preference, it is the contract: the phone number is
 * proven first, and everything after it is authorised by the resulting
 * `registrationToken` rather than by a session (there isn't one yet).
 *
 *   1. sendRegistrationOtp(phone)          -> code by SMS
 *   2. verifyRegistrationOtp(phone, otp)   -> { registrationToken }
 *   3. uploadRegistrationFile(token, file) -> an S3 key, repeatable per file
 *   4. registerBuilder({ registrationToken, ... })
 *
 * **There is no phone field on the final submit.** The server reads it from the
 * ticket. Do not add one — accepting a phone alongside the token is exactly what
 * would let a verified ticket be spent filing an account under someone else's
 * number, and the server ignores it regardless.
 *
 * The ticket is single-use: a successful submit consumes it, and so does a
 * submit that fails a uniqueness check. Either way the wizard has to start again
 * from the number, which is why the last step should be a review screen rather
 * than a hopeful save.
 */

// ─── Wire shapes ──────────────────────────────────────────────────────────

export type IdProofType = 'AADHAAR' | 'PAN';

export type CompanyType =
  | 'PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'LLP'
  | 'PRIVATE_LIMITED'
  | 'PUBLIC_LIMITED'
  | 'OTHER';

/**
 * Canonical `CompanyDocumentPurpose` keys, exactly as the backend enum spells
 * them. Same rule as `MediaPurpose` in projectsApi: canonical key on the wire,
 * display string only in the UI — an unrecognised value is a
 * `400 Malformed request body` from Jackson before the controller runs.
 */
export type CompanyDocumentPurpose =
  | 'REGISTRATION_CERTIFICATE'
  | 'GST_CERTIFICATE'
  | 'PAN_CARD'
  | 'RERA_CERTIFICATE'
  | 'AUTHORIZED_SIGNATORY_PROOF';

/** Builder-owned `MediaPurpose` values. The three project ones are rejected on this endpoint. */
export type BuilderMediaPurpose = 'BUILDER_PROFILE_PHOTO' | 'COMPANY_LOGO' | 'COMPANY_DOCUMENT';

export const COMPANY_TYPE_LABELS: Record<CompanyType, string> = {
  PROPRIETORSHIP: 'Proprietorship',
  PARTNERSHIP: 'Partnership',
  LLP: 'LLP',
  PRIVATE_LIMITED: 'Private Limited',
  PUBLIC_LIMITED: 'Public Limited',
  OTHER: 'Other',
};

export const COMPANY_DOCUMENT_LABELS: Record<CompanyDocumentPurpose, string> = {
  REGISTRATION_CERTIFICATE: 'Company registration certificate',
  GST_CERTIFICATE: 'GST certificate',
  PAN_CARD: 'Company PAN',
  RERA_CERTIFICATE: 'RERA certificate',
  AUTHORIZED_SIGNATORY_PROOF: 'Authorised signatory proof',
};

export interface RegistrationTicket {
  registrationToken: string;
  /** Seconds. The wizard has this long before the number must be verified again. */
  expiresIn: number;
}

export interface UploadedDocument {
  purpose: CompanyDocumentPurpose;
  key: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
}

export interface NewCompanyInput {
  name: string;
  logo?: string;
  email?: string;
  supportEmail?: string;
  phone?: string;
  contactNumber?: string;
  website?: string;
  reraRegistrationNumber?: string;
  companyType?: CompanyType;
  yearEstablished?: number;
  /** The headquarters city. There is no separate `headquartersCity` field server-side, by design. */
  city?: string;
  state?: string;
  officeAddress?: string;
  /** Both or neither — the server rejects one without the other. */
  mapLat?: number;
  mapLng?: number;
  yearsInBusiness?: number;
  gstNumber?: string;
  panNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  youtubeUrl?: string;
  xUrl?: string;
  documents?: UploadedDocument[];
}

export interface RegisterBuilderInput {
  registrationToken: string;
  name: string;
  email: string;
  profilePhoto?: string;
  designation?: string;
  department?: string;
  yearsOfExperience?: number;
  idProofType: IdProofType;
  idProofNumber: string;
  /** Exactly one of these two. `companyId` joins; `company` creates. */
  companyId?: string;
  company?: NewCompanyInput;
}

export interface RegisterBuilderResult {
  builderId: string;
  companyId: string;
  companyName: string;
  builderStatus: 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  companyStatus: 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  /** Who decides: a new company waits on CREM, a join request waits on that company's owner. */
  approvedBy: 'CREM_ADMIN' | 'COMPANY_OWNER';
}

/** Same shape `registerBuilder` returns, wrapped in a `found` flag for a number with no registration at all. */
export interface RegistrationStatus {
  found: boolean;
  registration: RegisterBuilderResult | null;
}

// ─── Calls ────────────────────────────────────────────────────────────────

/** 409 if the number already has a builder account — the caller should offer sign-in instead. */
export const sendRegistrationOtp = (phone: string) =>
  api.post<{ phone: string; expiresIn: number }>(
    '/auth/builder/register/send-otp',
    { phone },
    { anonymous: true },
  );

export const verifyRegistrationOtp = (phone: string, otp: string) =>
  api.post<RegistrationTicket>(
    '/auth/builder/register/verify-otp',
    { phone, otp },
    { anonymous: true },
  );

interface UploadTicket {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

/**
 * Presigns, PUTs, and hands back the key plus the URL to render a preview from.
 *
 * The PUT is a bare `fetch`, not `apiFetch`: the target is the storage host, so
 * it must not carry an Authorization header (the presigned URL carries its own
 * signature) and its response is not our JSON envelope. Same reasoning as
 * `uploadToStorage` in projectsApi — kept separate because this one is
 * authorised by a registration ticket rather than a session, and the two must
 * not be confused for each other.
 */
export async function uploadRegistrationFile(
  registrationToken: string,
  file: File,
  purpose: BuilderMediaPurpose,
): Promise<{ key: string; publicUrl: string }> {
  const ticket = await api.post<UploadTicket>(
    '/auth/builder/register/upload-url',
    {
      registrationToken,
      filename: file.name,
      mimeType: file.type,
      size: file.size,
      purpose,
    },
    { anonymous: true },
  );

  const res = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    // Must match the ContentType bound into the signature, or storage rejects it.
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) throw new ApiError(`Upload failed (${res.status})`, res.status);

  return { key: ticket.key, publicUrl: ticket.publicUrl };
}

export const registerBuilder = (input: RegisterBuilderInput) =>
  api.post<RegisterBuilderResult>('/auth/builder/register', input, { anonymous: true });

/**
 * Lets a number check its own registration, before or after submitting one.
 * Anonymous like the rest of this flow — a phone with no account is not a
 * secret here either, see the module comment on `sendRegistrationOtp`.
 */
export const getRegistrationStatus = (phone: string) =>
  api.get<RegistrationStatus>(
    `/auth/builder/register/status?phone=${encodeURIComponent(phone)}`,
    { anonymous: true },
  );
