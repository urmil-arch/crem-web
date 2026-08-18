import { Outlet, useMatches, useNavigate } from 'react-router-dom';
import { logout } from '../../services/auth';
import { profileDisplayName, profileInitial } from '../../lib/useProfile';
import { RoleGuard } from './RoleGuard';
import { SiteNavbar } from './SiteNavbar';
import type { UserRole } from '../../types';

interface NavItem {
  label: string;
  to: string;
}

interface TopNavLayoutProps {
  role: UserRole;
  items: NavItem[];
  /**
   * Full-bleed content, gutters matching `SiteNavbar`'s own `px-6 md:px-10` so
   * the page lines up with the nav above it. The default 80% column is right
   * for reading-width buyer pages; a data-dense dashboard wants the width.
   */
  wide?: boolean;
}

export function TopNavLayout({ role, items, wide = false }: TopNavLayoutProps) {
  const navigate = useNavigate();

  // `full` comes off the route's `handle`, not a prop, because it is a property
  // of the page rather than of the surface — the same mechanism and the same flag
  // name `PublicLayout` uses. It exists here because `/buyer` now lands on the
  // pre-booking page, which runs its bands to the viewport edge and renders its
  // own spacing under the navbar; a 20-unit top padding and an 80% column would
  // both fight it. `full` wins over `wide`, since a page asking for no gutters
  // cannot also want gutters.
  const matches = useMatches();
  const full = matches.some((match) => (match.handle as { full?: boolean } | undefined)?.full);

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <RoleGuard role={role}>
      {(user) => (
        <div className="min-h-screen bg-light">
          <SiteNavbar
            items={items}
            homePath={`/${role}`}
            userInitial={profileInitial(user)}
            userName={profileDisplayName(user)}
            userEmail={user.email}
            userRole={user.role}
            userSubtitle={user.location || null}
            userAvatarUrl={user.avatarUrl || null}
            accountHref={`/${role}/account`}
            onSignOut={handleSignOut}
          />
          <main
            className={
              full
                ? 'w-full'
                : wide
                  ? 'w-full px-6 md:px-10 pt-20 pb-8'
                  : 'w-[90%] md:w-[80%] mx-auto pt-20 pb-8'
            }
          >
            <Outlet />
          </main>
        </div>
      )}
    </RoleGuard>
  );
}
