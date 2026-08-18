import { api, ApiError } from '../lib/api';
import {
  setSession, clearSession, getUser, setUser, getRole, isSignedIn,
} from '../lib/session';
import type { Gender, UserProfile, UserRole } from '../types';
import type { BuilderRole, BuilderStatus } from './companiesApi';

export { getUser, setUser, clearSession, getRole, isSignedIn };

/**
 * Auth against the three backend services.
 *
 * Vocabulary note: this app says "buyer", the backend says "user" (user
 * service, user_db, role: 'user'). Neither side is renamed — the translation
 * happens here and only here.
 */

// ─── Wire shapes ──────────────────────────────────────────────────────────

interface ApiUser {
  _id: string;
  phone: string;
  name: string | null;
  email: string | null;
  city: string | null;
  avatarUrl: string | null;
  gender: Gender | null;
  role: 'buyer';
  isProfileComplete: boolean;
  /** Most recent first, capped at 10 server-side. */
  recentSearches: string[];
  joinedAt: string;
}

/**
 * A company can have more than one builder login under it, so the account
 * data the backend returns is split the same way: `name`/`phone`/`email` are
 * this specific login, `company` is the shared business record every login
 * under it (and every listing it submits) is attributed to.
 */
export interface ApiBuilder {
  _id: string;
  name: string | null;
  phone: string;
  email: string | null;
  role: 'builder';
  /**
   * The *effective* status — the stricter of this login's own standing and its
   * company's. The server collapses the two deliberately so a client cannot get
   * that combination wrong: a personally-active builder under a suspended
   * company is suspended, and rendering a working dashboard for them would be
   * contradicted by their very next request.
   */
  status: BuilderStatus;
  statusReason: string | null;
  /**
   * Authority *within* the company, distinct from `role` above (which is the user
   * type, always 'builder'). Only an OWNER may manage the team; this is what
   * decides whether to offer that surface at all, and the server re-checks it on
   * every one of those calls regardless.
   */
  builderRole: BuilderRole;
  profilePhoto: string | null;
  designation: string | null;
  department: string | null;
  yearsOfExperience: number | null;
  /**
   * Which government ID is on file. The number itself is never returned — it is
   * hard PII that exists for a reviewer to check once, so the API omits it from
   * every profile read.
   */
  idProofType: 'AADHAAR' | 'PAN' | null;
  company: {
    _id: string;
    name: string;
    logo: string | null;
    city: string | null;
    /**
     * Years the business has traded — not years on CREM. Null until an admin
     * or the builder fills it in, so the dashboard omits the line rather than
     * printing "0 years active".
     */
    yearsInBusiness: number | null;
    /** Free text, e.g. "RERA Registered". Empty for a company that has none. */
    certifications: string[];
    /** CREM's own analyst verdict, 0-10. Never the same scale as `rating`. */
    trustScore: number;
    /** Real buyer ratings of the company, 0-5. */
    rating: { average: number; count: number };
    status: string;
  };
  joinedAt: string;
}

interface ApiAdmin {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: 'admin';
  adminRole: 'SUPER_ADMIN' | 'STAFF';
  // Sent so the console can hide actions the caller cannot perform — the
  // server still enforces every one of them regardless, this is presentation only.
  permissions: string[];
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// ─── Mappers ──────────────────────────────────────────────────────────────

/**
 * `joinedDate` is rendered as "Jan 2024" throughout the account screens, while
 * the API returns an ISO timestamp. Formatting is the client's job.
 */
const formatJoined = (iso?: string): string =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : '';

/**
 * savedProjectIds and purchasedReportIds are owned by the engagement and
 * commerce services, not by auth. They stay empty until those endpoints exist;
 * every screen reading them already tolerates an empty array.
 */
const fromApiUser = (u: ApiUser): UserProfile => ({
  id: u._id,
  name: u.name ?? '',
  phone: u.phone,
  email: u.email ?? '',
  location: u.city ?? '',
  role: 'buyer',
  savedProjectIds: [],
  purchasedReportIds: [],
  recentSearches: u.recentSearches ?? [],
  joinedDate: formatJoined(u.joinedAt),
  avatarUrl: u.avatarUrl ?? '',
  gender: u.gender ?? undefined,
  isProfileComplete: u.isProfileComplete,
});

const fromApiBuilder = (b: ApiBuilder): UserProfile => ({
  id: b._id,
  // Falls back to the company name: a brand-new login added by an admin may
  // not have its own name set yet, and the screens that read this expect a
  // non-empty display name.
  name: b.name ?? b.company.name,
  phone: b.phone,
  email: b.email ?? '',
  location: b.company.city ?? '',
  role: 'builder',
  savedProjectIds: [],
  purchasedReportIds: [],
  recentSearches: [],
  joinedDate: formatJoined(b.joinedAt),
  avatarUrl: b.profilePhoto ?? '',
});

const fromApiAdmin = (a: ApiAdmin): UserProfile => ({
  id: a._id,
  name: a.name,
  phone: a.phone,
  email: a.email,
  location: '',
  role: 'admin',
  savedProjectIds: [],
  purchasedReportIds: [],
  recentSearches: [],
  joinedDate: '',
  adminRole: a.adminRole,
  permissions: a.permissions,
});

// ─── Role resolution ──────────────────────────────────────────────────────

export interface ResolvedAccount {
  phone: string;
  /** Backend role, uppercase (cream-stud2's UserType enum name). */
  role: 'BUYER' | 'BUILDER' | 'ADMIN';
  exists: boolean;
  /** How this account authenticates. Always "otp" — buyer, builder and admin all sign in the same way. */
  method: 'otp';
  /** Builders only — PENDING_APPROVAL / REJECTED / SUSPENDED block sign-in. */
  status?: string;
}

/**
 * Asks the gateway which service owns a mobile number.
 *
 * This is what lets one login form serve all three roles. The gateway answers
 * from a Redis phone->role directory in a single lookup; it does not query the
 * three auth services in turn.
 *
 * An unknown number resolves to `{ role: 'user', exists: false }` — not an
 * error. Verifying an OTP is what creates a buyer account, so the client
 * proceeds exactly as it would for a returning user. An unknown *admin* phone
 * is not a real possibility here (unlike buyer), since only the admin console
 * can create an admin account — but resolve has no way to distinguish that
 * case from a genuinely new buyer, so the caller must key off `role`, not `exists`.
 */
export function resolveAccount(phone: string): Promise<ResolvedAccount> {
  return api.post('/auth/resolve', { phone }, { anonymous: true });
}

// ─── Buyer (backend: user) ────────────────────────────────────────────────

export function sendOtp(phone: string): Promise<{ phone: string; expiresIn: number }> {
  return api.post('/auth/buyer/send-otp', { phone }, { anonymous: true });
}

export async function verifyOtp(
  phone: string,
  otp: string,
): Promise<{ user: UserProfile; isNewUser: boolean }> {
  const data = await api.post<TokenPair & { isNewBuyer: boolean; buyer: ApiUser }>(
    '/auth/buyer/verify-otp',
    { phone, otp, platform: 'WEB' },
    { anonymous: true },
  );

  const user = fromApiUser(data.buyer);
  setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user });

  return { user, isNewUser: data.isNewBuyer };
}

interface UploadTicket {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

/**
 * Presigns, PUTs, and hands back the public URL to save as `avatarUrl`.
 *
 * A bare `fetch` for the PUT, not `apiFetch`: the target is the storage host,
 * so it must not carry our Authorization header, and its response is not our
 * JSON envelope. Kept local to this file rather than sharing `uploadToStorage`
 * from `projectsApi` — same reasoning as `builderRegistrationApi`'s own copy:
 * this one is authorised by the signed-in buyer's session, and conflating it
 * with another service's upload path is the wrong kind of reuse.
 */
export async function uploadBuyerAvatar(file: File): Promise<string> {
  const ticket = await api.post<UploadTicket>('/buyers/me/upload-url', {
    filename: file.name,
    mimeType: file.type,
    size: file.size,
  });

  const res = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) throw new ApiError(`Upload failed (${res.status})`, res.status);

  return ticket.publicUrl;
}

// ─── Builder ──────────────────────────────────────────────────────────────

export function sendBuilderOtp(phone: string): Promise<{ phone: string; expiresIn: number }> {
  return api.post('/auth/builder/send-otp', { phone }, { anonymous: true });
}

export async function verifyBuilderOtp(phone: string, otp: string): Promise<UserProfile> {
  const data = await api.post<TokenPair & { builder: ApiBuilder }>(
    '/auth/builder/verify-otp',
    { phone, otp, platform: 'WEB' },
    { anonymous: true },
  );

  const user = fromApiBuilder(data.builder);
  setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user });

  return user;
}

/**
 * Builder registration lives in `services/builderRegistrationApi.ts`, not here.
 *
 * It stopped being a single call: a builder now proves their phone number by OTP
 * first, then submits a form that either joins an existing company or registers a
 * new one, and the phone comes from the resulting ticket rather than the request
 * body. The old one-shot `registerBuilder({ companyName, phone, ... })` that used
 * to sit here always created a brand-new company and never verified the number.
 */

// ─── Admin ────────────────────────────────────────────────────────────────

/**
 * Admins sign in the same way as buyers and builders: phone + OTP. Unlike
 * buyer, an unknown phone is rejected here rather than creating an account —
 * only the admin console (Staff page) can mint a new admin.
 */
export function sendAdminOtp(phone: string): Promise<{ phone: string; expiresIn: number }> {
  return api.post('/auth/admin/send-otp', { phone }, { anonymous: true });
}

export async function verifyAdminOtp(phone: string, otp: string): Promise<UserProfile> {
  const data = await api.post<TokenPair & { admin: ApiAdmin }>(
    '/auth/admin/verify-otp',
    { phone, otp, platform: 'WEB' },
    { anonymous: true },
  );

  const user = fromApiAdmin(data.admin);
  setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user });

  return user;
}

// ─── Shared ───────────────────────────────────────────────────────────────

const LOGOUT_PATH: Record<UserRole, string> = {
  buyer: '/auth/buyer/logout',
  builder: '/auth/builder/logout',
  admin: '/auth/admin/logout',
};

/**
 * Ends the session. The local session is cleared even if the network call
 * fails — a user who clicked "sign out" must end up signed out of this browser
 * regardless of whether the server acknowledged it.
 */
export async function logout(): Promise<void> {
  const role = getRole();
  try {
    if (role) await api.post(LOGOUT_PATH[role]);
  } catch {
    // Intentional: local sign-out proceeds regardless.
  } finally {
    clearSession();
  }
}

/**
 * Edits the signed-in account's own profile.
 *
 * Three services, three shapes, one call site. The buyer keeps name, email,
 * city, gender and avatar on their own record; a builder login owns its name,
 * email, photo, designation, department and years of experience, while
 * "location" is the *company's* city — shared by every login under it — so
 * changing it is a second request to a different endpoint. That is why this
 * returns the merged profile rather than either response alone.
 *
 * Phone is not editable here on purpose: it is the credential the OTP flow
 * authenticates against. Only an admin can move it, through the admin console.
 *
 * Admin accounts have no self-service profile endpoint at all; the caller is
 * expected not to offer the form (see AccountProfile).
 */
export async function updateMyProfile(input: {
  name?: string;
  email?: string;
  location?: string;
  gender?: Gender;
  avatarUrl?: string;
  designation?: string;
  department?: string;
  yearsOfExperience?: number;
}): Promise<UserProfile> {
  const role = getRole();
  if (!role) throw new Error('Not signed in');

  if (role === 'buyer') {
    const u = await api.patch<ApiUser>('/buyers/me', {
      name: input.name,
      email: input.email,
      city: input.location,
      gender: input.gender,
      avatarUrl: input.avatarUrl,
    });
    const user = fromApiUser(u);
    setUser(user);
    return user;
  }

  if (role === 'builder') {
    const loginFields: {
      name?: string; email?: string; profilePhoto?: string;
      designation?: string; department?: string; yearsOfExperience?: number;
    } = {};
    if (input.name !== undefined) loginFields.name = input.name;
    if (input.email !== undefined) loginFields.email = input.email;
    if (input.avatarUrl !== undefined) loginFields.profilePhoto = input.avatarUrl;
    if (input.designation !== undefined) loginFields.designation = input.designation;
    if (input.department !== undefined) loginFields.department = input.department;
    if (input.yearsOfExperience !== undefined) loginFields.yearsOfExperience = input.yearsOfExperience;

    // Both endpoints reject an empty body with "Nothing to update", so each is
    // called only when it has something to say. The login's own fields go
    // first: a company edit landing under a name change that failed would be
    // the confusing half-success.
    let b: ApiBuilder | null = null;
    if (Object.keys(loginFields).length > 0) {
      b = await api.patch<ApiBuilder>('/builders/me', loginFields);
    }
    if (input.location !== undefined) {
      b = await api.patch<ApiBuilder>('/builders/me/company', { city: input.location });
    }
    if (!b) b = await api.get<ApiBuilder>('/builders/me');

    const user = fromApiBuilder(b);
    setUser(user);
    return user;
  }

  throw new Error('Admin profiles are managed from the Staff page');
}

/**
 * Records one buyer search into `buyer_recent_searches`. Deduped case-insensitively
 * and capped at 10 server-side, most recent first. Re-caches the returned profile so
 * anything reading `getUser().recentSearches` sees the update without a refetch.
 */
export async function addRecentSearch(query: string): Promise<string[]> {
  const trimmed = query.trim();
  if (!trimmed) return getUser()?.recentSearches ?? [];

  const u = await api.post<ApiUser>('/buyers/me/recent-searches', { query: trimmed });
  const user = fromApiUser(u);
  setUser(user);
  return user.recentSearches;
}

export async function clearRecentSearches(): Promise<void> {
  const u = await api.delete<ApiUser>('/buyers/me/recent-searches');
  setUser(fromApiUser(u));
}

/**
 * Presigns and PUTs a builder login's profile photo, then hands back both
 * the bare storage key and a public URL for an immediate preview.
 *
 * Unlike `uploadBuyerAvatar`, the *key* is what must be saved: `BuilderMapper`
 * on the backend re-derives a public URL from `profilePhoto` on every read
 * (`uploadService.publicUrlFor(login.getProfilePhoto())`), the same way it
 * already does for a company logo (builder registration sends `logo.key`,
 * never the full URL, for exactly this reason). Saving the full `publicUrl`
 * here instead makes the backend prepend its base URL onto an already-full
 * URL on the next read — a doubled, unreachable link. The public URL this
 * function also returns exists purely so the edit form has something to
 * show in the `<img>` preview before the save round-trip.
 */
export async function uploadBuilderAvatar(file: File): Promise<{ key: string; publicUrl: string }> {
  const ticket = await api.post<UploadTicket>('/builders/me/upload-url', {
    filename: file.name,
    mimeType: file.type,
    size: file.size,
  });

  const res = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) throw new ApiError(`Upload failed (${res.status})`, res.status);

  return { key: ticket.key, publicUrl: ticket.publicUrl };
}

/**
 * Re-reads the signed-in account from the server.
 *
 * The stored copy is a snapshot from login time. Anything that changed since —
 * a completed profile, a builder's approval status — needs this.
 */
/**
 * The signed-in builder's full record, company block included.
 *
 * Separate from `refreshProfile()` because `UserProfile` is the mock-shaped type
 * every surface shares and has nowhere to put certifications, years in business
 * or a company rating. The builder dashboard needs those; flattening them into
 * `UserProfile` would put builder-only fields on the buyer and admin types too.
 */
export const fetchBuilderProfile = () => api.get<ApiBuilder>('/builders/me');

export async function refreshProfile(): Promise<UserProfile | null> {
  const role = getRole();
  if (!role) return null;

  if (role === 'buyer') {
    const u = await api.get<ApiUser>('/buyers/me');
    const user = fromApiUser(u);
    setUser(user);
    return user;
  }

  if (role === 'builder') {
    const b = await api.get<ApiBuilder>('/builders/me');
    const user = fromApiBuilder(b);
    setUser(user);
    return user;
  }

  const a = await api.get<ApiAdmin>('/admins/me');
  const user = fromApiAdmin(a);
  setUser(user);
  return user;
}
