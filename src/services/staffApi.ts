import { api } from '../lib/api';

/**
 * Admin staff — CREM's own internal team, not a buyer/builder/company.
 *
 * SUPER_ADMIN only (`ADMINS_MANAGE` permission) end to end; a STAFF admin
 * calling any of these gets a 403 from the server regardless of what this
 * page shows. Kept deliberately separate from usersApi.ts/companiesApi.ts —
 * three different services, three different shapes, not one generic
 * "add a person" flow.
 */

export type AdminRole = 'SUPER_ADMIN' | 'STAFF';

export const PERMISSIONS = [
  'PROJECTS_READ', 'PROJECTS_WRITE', 'PROJECTS_MODERATE', 'PROJECTS_DELETE',
  'BUILDERS_READ', 'BUILDERS_MODERATE',
  'BUYERS_READ', 'BUYERS_MODERATE',
  'REPORTS_READ', 'REPORTS_WRITE', 'REPORTS_PUBLISH',
  'PAYMENTS_READ',
  'ADMINS_MANAGE',
] as const;

export type Permission = typeof PERMISSIONS[number];

export interface ApiStaff {
  _id: string;
  name: string;
  email: string;
  phone: string;
  adminRole: AdminRole;
  permissions: Permission[];
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export const listStaff = () => api.get<ApiStaff[]>('/admins/staff');

/** `phone` is required — it's how the account signs in, OTP only, no password. */
export const createStaff = (input: {
  name: string;
  email: string;
  phone: string;
  adminRole: AdminRole;
  permissions?: Permission[];
}) => api.post<ApiStaff>('/admins/staff', input);

export const updateStaff = (
  id: string,
  input: { name?: string; adminRole?: AdminRole; permissions?: Permission[] },
) => api.patch<ApiStaff>(`/admins/staff/${id}`, input);

export const setStaffActive = (id: string, isActive: boolean) =>
  api.patch<ApiStaff>(`/admins/staff/${id}/active`, { isActive });
