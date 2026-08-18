import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from './api';
import { isSignedIn, clearSession } from './session';
import { refreshProfile } from '../services/auth';

/**
 * Confirms a stored session still corresponds to a real account.
 *
 * A stored access token can be perfectly valid — unexpired, unrevoked — while
 * the account behind it no longer exists (deleted straight from the DB, for
 * instance): the gateway only checks the JWT itself, and no service consults
 * the DB until some request actually reaches it. `useProfile()` only ever
 * reads the `localStorage` snapshot, so it never notices that gap either —
 * a deleted account stayed "signed in" in the browser indefinitely, until it
 * happened to hit some other authenticated call that 401'd.
 *
 * This runs one `refreshProfile()` (`GET /{buyers,builders,admins}/me`) per
 * mount to close that gap actively instead of waiting for it to be found by
 * accident. 404 ("Buyer/Builder/Admin not found") is treated the same as 401
 * here — both mean this credential no longer maps to anything — even though
 * `lib/api.ts`'s own interceptor only auto-signs-out on 401 (a 404 elsewhere,
 * on a project or a report, must never sign anyone out, so that decision
 * can't live there; it belongs at this specific "is this really me" call
 * site instead). Anything else (a network blip, a 500) is left alone — a
 * stale snapshot is a better failure mode than logging someone out over a
 * transient error.
 */
export function useSessionGuard(): void {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSignedIn()) return;

    let cancelled = false;
    refreshProfile().catch((err) => {
      if (cancelled) return;
      const status = err instanceof ApiError ? err.code : null;
      if (status === 401 || status === 404) {
        clearSession();
        navigate('/login', { replace: true });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [navigate]);
}
