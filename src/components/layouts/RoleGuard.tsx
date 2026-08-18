import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { UserRole } from '../../types';
import { useProfile } from '../../lib/useProfile';
import { useSessionGuard } from '../../lib/useSessionGuard';

/**
 * Reads through useProfile rather than getUser() so a profile edit is reflected
 * on guarded surfaces too, not only on the public layout. Still a UX
 * affordance and nothing more — the server authorises every request.
 */
export function useGuardedUser(role: UserRole) {
  // Renders the stored snapshot immediately (optimistic — same as elsewhere in
  // this app), then confirms in the background that the account behind it
  // still exists; see useSessionGuard's doc comment for why that's not the
  // same thing as reading the snapshot.
  useSessionGuard();
  const user = useProfile();
  if (!user || (user.role !== role && user.role !== 'admin')) return null;
  return user;
}

export function RoleGuard({ role, children }: { role: UserRole; children: (user: NonNullable<ReturnType<typeof useGuardedUser>>) => ReactNode }) {
  const user = useGuardedUser(role);
  if (!user) return <Navigate to="/login" replace />;
  return <>{children(user)}</>;
}
