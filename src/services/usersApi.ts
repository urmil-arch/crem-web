import { api, apiFetchPaginated } from '../lib/api';

/**
 * Buyer service.
 *
 * This is the only role GET/POST /admins/buyers can ever return: the endpoint
 * proxies to buyer-service alone. Builders and admins live in entirely
 * different services with entirely different shapes — see companiesApi.ts
 * and staff management.
 */

export interface ApiUser {
  _id: string;
  phone: string;
  name: string | null;
  email: string | null;
  city: string | null;
  isActive: boolean;
  suspendedReason: string | null;
  createdAt: string;
}

export interface ListUsersQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

export function listUsers(query: ListUsersQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  return apiFetchPaginated<ApiUser>(`/admins/buyers?${params}`);
}

/** Admin onboarding a buyer directly — e.g. someone signed up over the phone. */
export const createUser = (input: { name: string; phone: string; email?: string; city?: string }) =>
  api.post<ApiUser>('/admins/buyers', input);

export const updateUser = (
  id: string,
  input: { name?: string; phone?: string; email?: string; city?: string },
) => api.patch<ApiUser>(`/admins/buyers/${id}`, input);

export const suspendUser = (id: string, reason: string) =>
  api.post<{ _id: string; isActive: false }>(`/admins/buyers/${id}/suspend`, { reason });

export const reactivateUser = (id: string) =>
  api.post<{ _id: string; isActive: true }>(`/admins/buyers/${id}/reactivate`);

/**
 * Grants an existing buyer a builder or admin identity — for a buyer who
 * signed up with plain phone+OTP rather than through either role's own
 * registration door. Neither call touches this buyer's own record: it stays
 * exactly as-is, active or not, in `usersApi`'s own list — these only ever
 * create a row in a different service's database.
 */
export interface ApiCompanyBuilderMinimal {
  _id: string;
  phone: string;
  email: string;
  name: string | null;
  status: string;
}

/** Existing company only — see ConvertToBuilderRequest's own comment on the backend for why. */
export const convertToBuilder = (buyerId: string, input: { companyId: string; email?: string }) =>
  api.post<ApiCompanyBuilderMinimal>(`/admins/buyers/${buyerId}/convert-to-builder`, input);

export interface ApiConvertedAdmin {
  _id: string;
  phone: string;
  email: string;
  name: string;
  adminRole: 'SUPER_ADMIN' | 'STAFF';
}

/** SUPER_ADMIN only — the backend rejects a STAFF caller outright, even one holding ADMINS_MANAGE. */
export const convertToAdmin = (
  buyerId: string,
  input: { adminRole?: 'SUPER_ADMIN' | 'STAFF'; permissions?: string[]; email?: string },
) => api.post<ApiConvertedAdmin>(`/admins/buyers/${buyerId}/convert-to-admin`, input);
