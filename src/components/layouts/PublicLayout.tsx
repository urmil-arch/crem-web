import { Outlet, useNavigate, useMatches } from 'react-router-dom';
import { logout } from '../../services/auth';
import { useProfile, profileInitial, profileDisplayName } from '../../lib/useProfile';
import { useSessionGuard } from '../../lib/useSessionGuard';
import { SiteNavbar } from './SiteNavbar';

// No "Pre-booking" entry in any of these: `/` *is* the pre-booking page since
// 2026-08-12, so it would have been a second link to the page "Home" already
// points at.
// An anonymous visitor gets Home and nothing else, for client demos: the
// catalogue is not what this site is presenting yet, and a signed-out visitor
// following "Projects" lands in a browse surface with no context. Commented out
// rather than deleted — this is a temporary state, and the entry comes straight
// back when the catalogue is meant to be public. A signed-in buyer or builder
// still gets it below; it is only the signed-out case that is trimmed.
const GUEST_ITEMS = [
  { label: 'Home', to: '/' },
  // { label: 'Projects', to: '/projects' },
];

const BUYER_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'Inquiries', to: '/buyer/inquiries' },
  { label: 'Favorites', to: '/buyer/favorites' },
];

const BUILDER_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'Dashboard', to: '/builder' },
  { label: 'Listings', to: '/builder/listings' },
  { label: 'Inquiries', to: '/builder/inquiries' },
];

export function PublicLayout() {
  const navigate = useNavigate();
  // Confirms a signed-in visitor's account still exists — this layout serves
  // `/` and `/projects` to a signed-in buyer too, not only anonymous ones, and
  // is not gated by RoleGuard the way /buyer, /builder and /admin are.
  useSessionGuard();
  // A hook rather than a bare getUser(): editing the profile must update the
  // header without a reload, and this layout stays mounted across navigations.
  const user = useProfile();

  // A signed-in buyer with no name yet can still browse Home/Projects freely —
  // only `BuyerLayout` (the actual `/buyer/*` app surface: inquiries,
  // favorites, account) forces onboarding first. This used to be mandatory
  // here too, but that left `/onboarding` itself with no way out short of
  // submitting the form, which is worse than letting someone look around
  // before committing to a profile.
  const items = !user ? GUEST_ITEMS : user.role === 'builder' ? BUILDER_ITEMS : BUYER_ITEMS;

  // Opt-in per route via `handle` in routes.tsx, three modes:
  //   default  80% reading column, right for copy-led pages like Home
  //   wide     full width with gutters matching SiteNavbar's own px-6/md:px-10
  //   full     true edge-to-edge, no gutters and no top offset — for pages that
  //            own their own section containers and run colour bands to the
  //            viewport edge. Such a page must also render its own top spacing,
  //            or its first section sits under the fixed navbar.
  const matches = useMatches();
  const handleOf = (match: (typeof matches)[number]) =>
    match.handle as
      | { wide?: boolean; full?: boolean; hideNavOnScroll?: boolean; preLaunch?: boolean }
      | undefined;
  const wide = matches.some((match) => handleOf(match)?.wide);
  const full = matches.some((match) => handleOf(match)?.full);
  // Independent of the three width modes above: the navbar slides away the
  // moment the page leaves the top and returns only back at the top.
  const hideNavOnScroll = matches.some((match) => handleOf(match)?.hideNavOnScroll);
  // A pre-launch page carries no navigation at all: every destination behind it
  // is either gated or unbuilt, so the bar is the wordmark and nothing else.
  const preLaunch = matches.some((match) => handleOf(match)?.preLaunch);

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className={full ? 'min-h-screen bg-white' : 'min-h-screen bg-light'}>
      <SiteNavbar
        items={preLaunch ? [] : items}
        homePath="/"
        userInitial={profileInitial(user)}
        userName={profileDisplayName(user)}
        userEmail={user?.email ?? null}
        userRole={user?.role ?? null}
        userSubtitle={user?.location ?? null}
        userAvatarUrl={user?.avatarUrl ?? null}
        accountHref={user ? `/${user.role}/account` : undefined}
        onSignOut={user ? handleSignOut : undefined}
        hideOnScroll={hideNavOnScroll}
        showSignIn={!preLaunch}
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
  );
}
