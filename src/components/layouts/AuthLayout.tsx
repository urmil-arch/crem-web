import { Navigate, Outlet, Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useProfile } from '../../lib/useProfile';

const AUTH_IMAGE = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=70';

const HOME_BY_ROLE: Record<string, string> = {
  buyer: '/buyer',
  builder: '/builder',
  admin: '/admin',
};

export function AuthLayout() {
  const user = useProfile();

  // A signed-in visitor landing on /login or /verify — most commonly by
  // pressing back through browser history after already signing in, since
  // neither page itself navigates you back here — has nothing to do on
  // either page. `Login`/`Verify` are never reached mid-flow with a session
  // already set (verifying the OTP is what creates one), so this can't
  // false-trigger during an actual sign-in.
  if (user) {
    return <Navigate to={HOME_BY_ROLE[user.role] ?? '/'} replace />;
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 overflow-hidden">
      <div
        className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl"
        style={{ backgroundImage: `url(${AUTH_IMAGE})` }}
      />
      <div className="absolute inset-0 bg-black/50" />

      {/* For anyone who opened Login/Verify but doesn't want to sign in — the
          rest of the site is public, there's no reason this should be a
          dead end. */}
      <Link
        to="/"
        aria-label="Back to home"
        className="absolute top-6 left-6 z-10 w-12 h-12 rounded-full border border-white/40 bg-white/10 backdrop-blur-md shadow-lg flex items-center justify-center text-white hover:bg-white/20 transition"
      >
        <ChevronLeft size={24} />
      </Link>

      <div className="relative w-full max-w-3xl rounded-[28px] overflow-hidden shadow-2xl border border-white/20 grid grid-cols-1 md:grid-cols-2">
        <div
          className="relative hidden md:block bg-cover bg-center min-h-[440px]"
          style={{ backgroundImage: `url(${AUTH_IMAGE})` }}
        >
          <div className="absolute inset-0 bg-black/25" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-24 h-24 rounded-full border-2 border-white/70 bg-white/10 backdrop-blur-sm flex items-center justify-center">
              <span className="text-white font-semibold text-xl tracking-display">CREM</span>
            </div>
          </div>
        </div>
        <div className="p-8 sm:p-10 flex flex-col justify-center bg-white/95 backdrop-blur-xl">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
