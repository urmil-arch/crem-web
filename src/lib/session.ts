/**
 * Session storage.
 *
 * localStorage is a deliberate trade-off: it survives a refresh (a page reload
 * must not sign the user out) but is readable by any script on the origin, so
 * an XSS becomes a token theft. The alternative — httpOnly cookies — needs the
 * backend to set them and brings CSRF handling with it. Revisit before launch;
 * short access-token lifetimes limit the blast radius meanwhile.
 *
 * Nothing here decides authorisation. The server does that on every request.
 */

import type { UserProfile, UserRole } from '../types';

const ACCESS_KEY = 'crem_access_token';
const REFRESH_KEY = 'crem_refresh_token';
const USER_KEY = 'crem_user';
const ROLE_KEY = 'crem_role';

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function setAccessToken(token: string): void {
  localStorage.setItem(ACCESS_KEY, token);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

/**
 * The role is stored separately from the user object because the refresh
 * interceptor needs it before any user is loaded — the three roles refresh
 * against three different endpoints.
 */
export function getRole(): UserRole | null {
  return localStorage.getItem(ROLE_KEY) as UserRole | null;
}

/**
 * Announces that the stored user changed.
 *
 * localStorage writes fire no event in the tab that made them, so anything
 * rendering the signed-in user (the navbar, most visibly) would otherwise show
 * a snapshot until the next navigation. Dispatched from here rather than from
 * each caller so no write can forget to.
 */
export const USER_CHANGED_EVENT = 'crem:user-changed';

function announce(): void {
  window.dispatchEvent(new Event(USER_CHANGED_EVENT));
}

export function setSession(opts: {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}): void {
  localStorage.setItem(ACCESS_KEY, opts.accessToken);
  localStorage.setItem(REFRESH_KEY, opts.refreshToken);
  localStorage.setItem(ROLE_KEY, opts.user.role);
  localStorage.setItem(USER_KEY, JSON.stringify(opts.user));
  announce();
}

export function getUser(): UserProfile | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function setUser(user: UserProfile): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(ROLE_KEY, user.role);
  announce();
}

export function clearSession(): void {
  [ACCESS_KEY, REFRESH_KEY, USER_KEY, ROLE_KEY].forEach((k) => localStorage.removeItem(k));
  announce();
}

export function isSignedIn(): boolean {
  return Boolean(getAccessToken() && getUser());
}
