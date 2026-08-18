import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard, LogIn, LogOut, Menu, User, X } from 'lucide-react';
import type { UserRole } from '../../types';

interface NavItem {
  label: string;
  to: string;
}

interface SiteNavbarProps {
  items: NavItem[];
  homePath: string;
  userInitial?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  userRole?: UserRole | null;
  /** Second line under the name — the user's city, or nothing if not set. */
  userSubtitle?: string | null;
  /** Profile photo. Falls back to `userInitial` on a colored circle when absent. */
  userAvatarUrl?: string | null;
  accountHref?: string;
  onSignOut?: () => void;
  signInHref?: string;
  /**
   * Slide the bar out of view as soon as the page leaves the top, and bring it
   * back only once the visitor is at the top again. Off by default — pages that
   * want it opt in (see `hideNavOnScroll` in `routes.tsx`).
   */
  hideOnScroll?: boolean;
  /**
   * Off for a pre-launch page, where every account surface is closed: the sign-in
   * link, the account menu and the mobile drawer's own sign-in entry all go with
   * it. Signed-in visitors keep their avatar menu — they are already through the
   * door — so this only removes the invitation, never the way out.
   */
  showSignIn?: boolean;
}

/**
 * Two thresholds rather than one, so a scroll that hovers on the boundary (or
 * Lenis' easing tail overshooting by a pixel) cannot flap the bar in and out:
 * it hides past `HIDE_AT` and only returns below `SHOW_AT`.
 */
const HIDE_AT = 24;
const SHOW_AT = 6;

export function SiteNavbar({
  items,
  homePath,
  userInitial = null,
  userName = null,
  userEmail = null,
  userRole = null,
  userSubtitle = null,
  userAvatarUrl = null,
  accountHref,
  onSignOut,
  signInHref = '/login',
  hideOnScroll = false,
  showSignIn = true,
}: SiteNavbarProps) {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    function updateScrolled() {
      const heroEl = document.getElementById('home-hero');
      if (!heroEl) {
        setScrolled(true);
        return;
      }
      setScrolled(heroEl.getBoundingClientRect().bottom <= 80);
    }

    updateScrolled();
    window.addEventListener('scroll', updateScrolled, { passive: true });
    window.addEventListener('resize', updateScrolled);
    return () => {
      window.removeEventListener('scroll', updateScrolled);
      window.removeEventListener('resize', updateScrolled);
    };
  }, [location.pathname]);

  /**
   * Reads are coalesced into one `requestAnimationFrame`: on a Lenis page
   * (`useSmoothScroll`) scroll events keep arriving through the easing tail, and
   * this listener is live for the whole scroll rather than only near the hero.
   */
  useEffect(() => {
    if (!hideOnScroll) {
      setHidden(false);
      return;
    }

    let frame = 0;

    const write = () => {
      frame = 0;
      const y = window.scrollY;
      setHidden((wasHidden) => {
        const next = wasHidden ? y > SHOW_AT : y > HIDE_AT;
        // An account dropdown riding the bar off the top edge reads as a bug.
        if (next && !wasHidden) setUserMenuOpen(false);
        return next;
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(write);
    };

    write();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [hideOnScroll, location.pathname]);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-30 h-20 border-b transition-[transform,background-color,border-color,backdrop-filter] duration-300 ease-out motion-reduce:transition-none ${
          scrolled
            ? 'bg-white/40 backdrop-blur-lg border-black/[0.06]'
            : 'bg-white/0 backdrop-blur-sm border-white/20'
        } ${hidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'}`}
        // Off-screen, so it is out of the tab order and unreadable to a screen
        // reader too — not merely invisible.
        aria-hidden={hidden || undefined}
        inert={hidden || undefined}
      >
        <div className="h-full flex items-center justify-between px-6 md:px-10">
          <div className="flex items-center gap-10">
            {/* The wordmark, replacing the "CREM" text this used to set in the
                UI font — same asset (`/crem-mark.png`) the auth screens already
                use, so the brand is one image everywhere.
                `brightness-0 invert` paints the dark artwork white for the
                transparent state, which is the filter equivalent of the
                `text-white` this replaces: that state exists for a dark hero
                behind the bar, where the artwork's own near-black would
                disappear. No page ships `#home-hero` at the moment — the navbar
                resolves to `scrolled` and stays solid — so this branch is
                currently unreachable and kept for when a hero returns.
                A link, which the text never was: every visitor expects the
                wordmark to go home, and `homePath` was already being passed in
                for the nav's active matching. */}
            <Link to={homePath} aria-label="CREM home" className="shrink-0">
              <img
                src="/crem-mark.png"
                alt="CREM"
                className={`h-6 w-auto transition-[filter] duration-300 ${
                  scrolled ? '' : 'brightness-0 invert'
                }`}
              />
            </Link>
            <nav className="hidden md:flex items-center gap-6">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === homePath || item.to === '/'}
                  className={({ isActive }) =>
                    `text-sm font-medium transition-colors ${
                      scrolled
                        ? isActive
                          ? 'text-dark'
                          : 'text-secondary hover:text-dark'
                        : isActive
                          ? 'text-white'
                          : 'text-white/80 hover:text-white'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            <div className="hidden lg:flex items-center gap-3">
              {/* Was a hardcoded office address and phone number, identical on
                  every page for every visitor. This slot now carries the one
                  thing that is actually per-viewer: who is signed in. */}
              {userName && (
                <div className="text-right">
                  <p className={`text-sm font-medium transition-colors ${scrolled ? 'text-dark' : 'text-white'}`}>
                    {userName}
                  </p>
                  {userSubtitle && (
                    <p className={`text-xs mt-0.5 transition-colors ${scrolled ? 'text-secondary' : 'text-white/70'}`}>
                      {userSubtitle}
                    </p>
                  )}
                </div>
              )}
              {userRole === 'admin' && (
                <NavLink
                  to="/admin"
                  className={`flex items-center gap-1.5 text-sm font-medium rounded-full px-3.5 py-1.5 transition-colors ${
                    scrolled ? 'bg-dark text-white hover:bg-dark/90' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  <LayoutDashboard size={14} />
                  Admin Dashboard
                </NavLink>
              )}
            </div>
            <div className="flex items-center gap-3">
              {userInitial ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen((open) => !open)}
                    className="relative w-10 h-10 rounded-full flex items-center justify-center"
                    aria-label="Account menu"
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                  >
                    <AnimatePresence>
                      {userMenuOpen && (
                        <motion.span
                          layoutId="user-menu-highlight"
                          initial={{ opacity: 0, scale: 0.6 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.6 }}
                          transition={{ duration: 0.18 }}
                          className="absolute inset-0 rounded-full bg-gradient-to-br from-primary via-star to-green blur-[2px]"
                        />
                      )}
                    </AnimatePresence>
                    <span
                      className={`relative w-8 h-8 rounded-full text-sm font-semibold flex items-center justify-center overflow-hidden transition-colors ${
                        userMenuOpen
                          ? 'bg-white text-dark'
                          : scrolled
                            ? 'bg-primary/10 text-primary hover:bg-primary/20'
                            : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {userAvatarUrl ? (
                        <img src={userAvatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        userInitial
                      )}
                    </span>
                  </button>
                  <AnimatePresence>
                    {userMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-black/[0.06] shadow-xl p-2"
                      >
                        {(userName || userEmail) && (
                          <div className="flex items-center justify-between gap-3 px-3 py-3">
                            <div className="min-w-0">
                              {userName && <p className="text-base font-semibold text-dark truncate">{userName}</p>}
                              {userEmail && <p className="text-sm text-secondary truncate mt-0.5">{userEmail}</p>}
                            </div>
                            <span className="w-11 h-11 shrink-0 rounded-full bg-gradient-to-br from-primary via-star to-green p-[2px]">
                              <span className="w-full h-full rounded-full bg-white flex items-center justify-center text-sm font-semibold text-dark overflow-hidden">
                                {userAvatarUrl ? (
                                  <img src={userAvatarUrl} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  userInitial
                                )}
                              </span>
                            </span>
                          </div>
                        )}
                        <div className="pt-1">
                          {accountHref && (
                            <NavLink
                              to={accountHref}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-dark hover:bg-black/[0.04] transition-colors"
                            >
                              <span className="w-8 h-8 shrink-0 rounded-full bg-black/[0.04] flex items-center justify-center">
                                <User size={16} />
                              </span>
                              Profile
                            </NavLink>
                          )}
                          <div className="my-1 border-t border-black/[0.06]" />
                          <button
                            onClick={onSignOut}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                          >
                            <LogOut size={16} />
                            Sign out
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                showSignIn && (
                  <NavLink
                    to={signInHref}
                    className={`text-sm font-medium flex items-center gap-1.5 transition-colors ${
                      scrolled ? 'text-dark hover:text-primary' : 'text-white hover:text-white/80'
                    }`}
                  >
                    <LogIn size={16} />
                    Sign in
                  </NavLink>
                )
              )}
              {/* No drawer to open when there is nothing to put in it — a
                  pre-launch page has no nav items and no sign-in. */}
              {(items.length > 0 || showSignIn || userInitial) && (
                <button
                  onClick={() => setMobileOpen(true)}
                  className={`md:hidden transition-colors ${scrolled ? 'text-dark' : 'text-white'}`}
                  aria-label="Open menu"
                >
                  <Menu size={22} />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/40 md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              key="drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.3, ease: 'easeInOut' }}
              className="fixed top-0 right-0 z-50 h-full w-72 max-w-[80%] bg-white shadow-xl p-6 flex flex-col md:hidden"
            >
              <div className="flex items-center justify-between mb-8">
                {/* Drawer sits on white, so the artwork needs no filter here. */}
                <img src="/crem-mark.png" alt="CREM" className="h-6 w-auto" />
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="text-secondary hover:text-dark"
                >
                  <X size={20} />
                </button>
              </div>
              <nav className="flex flex-col gap-1">
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === homePath || item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `text-base font-medium rounded-lg px-3 py-2.5 transition ${
                        isActive ? 'bg-primary/10 text-primary' : 'text-secondary hover:bg-black/[0.03] hover:text-dark'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
              <div className="mt-auto pt-6 border-t border-black/[0.06]">
                {/* Same swap as the desktop header: this drawer carried a
                    second, differently-wrong copy of the hardcoded contact
                    details (a +1 US number against the header's +91). */}
                {userName && (
                  <>
                    <p className="text-sm font-medium text-dark">{userName}</p>
                    {(userEmail || userSubtitle) && (
                      <p className="text-xs text-secondary mt-0.5">{userEmail || userSubtitle}</p>
                    )}
                  </>
                )}
                {userRole === 'admin' && (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 text-sm font-medium rounded-lg px-3 py-2 mt-3 bg-dark text-white w-fit"
                  >
                    <LayoutDashboard size={16} />
                    Admin Dashboard
                  </NavLink>
                )}
                {userInitial ? (
                  <>
                    {accountHref && (
                      <NavLink
                        to={accountHref}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 text-sm font-medium text-secondary hover:text-dark mt-4"
                      >
                        <User size={16} /> Profile
                      </NavLink>
                    )}
                    <button
                      onClick={onSignOut}
                      className="w-full flex items-center gap-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-xl px-3 py-2.5 mt-4 transition-colors"
                    >
                      <LogOut size={16} /> Sign out
                    </button>
                  </>
                ) : (
                  showSignIn && (
                    <NavLink
                      to={signInHref}
                      className="flex items-center gap-2 text-sm font-medium text-secondary hover:text-dark mt-4"
                    >
                      <LogIn size={16} /> Sign in
                    </NavLink>
                  )
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
