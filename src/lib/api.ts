/**
 * HTTP client for the CREM backend.
 *
 * The gateway owns /api/v1/* and every response uses one envelope:
 *   success -> { success: true,  message, data }
 *   failure -> { success: false, message, code }
 *
 * Two things this does that crem-canvas's client does not, both of which are
 * required for anything past the login screen:
 *   1. attaches the bearer token
 *   2. refreshes the access token on 401 and replays the request once
 */

import {
  getAccessToken, getRefreshToken, setAccessToken, clearSession, getRole,
} from './session';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? `http://${window.location.hostname}:6010/api/v1`;

export class ApiError extends Error {
  code: number;
  constructor(message: string, code: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

type Envelope<T> =
  | { success: true; message: string; data: T; pagination?: Pagination }
  | { success: false; message: string; code: number };

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Skip the bearer token. Used by the auth endpoints themselves. */
  anonymous?: boolean;
  /** Internal: prevents a refresh loop. Not for callers. */
  _isRetry?: boolean;
}

/**
 * Refresh endpoints differ per role, because the three auth services each
 * issue and validate their own tokens.
 */
const REFRESH_PATH: Record<string, string> = {
  buyer: '/auth/buyer/refresh-token',
  builder: '/auth/builder/refresh-token',
  admin: '/auth/admin/refresh-token',
};

/**
 * Shared across concurrent 401s.
 *
 * Without this, five parallel requests failing at once would fire five refresh
 * calls. Four of them race, and on a rotating-refresh backend the losers would
 * invalidate the winner's token and log the user out. One in-flight refresh,
 * everyone awaits it.
 */
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    const role = getRole();
    if (!refreshToken || !role) return null;

    try {
      const res = await fetch(`${BASE_URL}${REFRESH_PATH[role] ?? REFRESH_PATH.buyer}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      const json = (await res.json()) as Envelope<{ accessToken: string }>;
      if (!json.success) return null;

      setAccessToken(json.data.accessToken);
      return json.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, anonymous, _isRetry, headers, ...rest } = options;

  const token = anonymous ? null : getAccessToken();

  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let json: Envelope<T>;
  try {
    json = (await res.json()) as Envelope<T>;
  } catch {
    throw new ApiError(`Server returned a non-JSON response (${res.status})`, res.status);
  }

  if (!json.success) {
    // 401 means the access token lapsed or was revoked. Try once with a fresh
    // one; if the refresh also fails the session is genuinely over.
    if (res.status === 401 && !anonymous && !_isRetry) {
      const fresh = await refreshAccessToken();
      if (fresh) {
        return apiFetch<T>(path, { ...options, _isRetry: true });
      }
      clearSession();
      // Full reload rather than a router navigate: this can fire from anywhere,
      // including outside React, and stale in-memory state must not survive.
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }

    throw new ApiError(json.message ?? 'Request failed', json.code ?? res.status);
  }

  return json.data;
}

/** Paginated variant — returns the pagination block alongside the rows. */
export async function apiFetchPaginated<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T[]; pagination: Pagination }> {
  const { body, anonymous, headers, ...rest } = options;
  const token = anonymous ? null : getAccessToken();

  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const json = (await res.json()) as Envelope<T[]>;
  if (!json.success) throw new ApiError(json.message, json.code ?? res.status);

  return {
    data: json.data,
    pagination: json.pagination ?? { page: 1, limit: json.data.length, total: json.data.length, totalPages: 1 },
  };
}

export const api = {
  get: <T>(path: string, o?: RequestOptions) => apiFetch<T>(path, { ...o, method: 'GET' }),
  post: <T>(path: string, body?: unknown, o?: RequestOptions) =>
    apiFetch<T>(path, { ...o, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, o?: RequestOptions) =>
    apiFetch<T>(path, { ...o, method: 'PATCH', body }),
  // PUT, not PATCH, where the body states a complete desired value and an
  // explicit null is meaningful — the assignee routes send `{builderId: null}`
  // to unassign, which a PATCH's absent-vs-null contract could not express.
  put: <T>(path: string, body?: unknown, o?: RequestOptions) =>
    apiFetch<T>(path, { ...o, method: 'PUT', body }),
  delete: <T>(path: string, o?: RequestOptions) => apiFetch<T>(path, { ...o, method: 'DELETE' }),
};
