import { Navigate } from 'react-router-dom';
import { useProfile } from '../../lib/useProfile';
import { TopNavLayout } from './TopNavLayout';

const ITEMS = [
  { label: 'Home', to: '/buyer' },
  { label: 'Projects', to: '/projects' },
  { label: 'Inquiries', to: '/buyer/inquiries' },
  { label: 'Favorites', to: '/buyer/favorites' },
];

/**
 * Bounces a signed-in buyer with no name yet to `/onboarding`, for anyone who
 * lands on `/buyer/*` directly (bookmark, back button, refresh) rather than
 * through `/verify`'s own redirect.
 *
 * Checked with `=== false`, not a falsy check: `isProfileComplete` is
 * `undefined` for the admin escape-hatch view of this surface (`user.role`
 * is `'admin'` there, not `'buyer'`), which must never bounce to onboarding.
 */
export function BuyerLayout() {
  const user = useProfile();
  if (user?.role === 'buyer' && user.isProfileComplete === false) {
    return <Navigate to="/onboarding" replace />;
  }
  return <TopNavLayout role="buyer" items={ITEMS} />;
}
