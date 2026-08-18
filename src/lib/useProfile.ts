import { useEffect, useState } from 'react';
import { getUser } from './session';
import { USER_CHANGED_EVENT } from './session';
import type { UserProfile } from '../types';

/**
 * The signed-in user, kept current.
 *
 * `getUser()` alone is a read at render time: a layout that calls it once keeps
 * showing the sign-in-time snapshot after the user edits their profile, because
 * writing to localStorage does not re-render anything. This subscribes to the
 * session module's change event, plus the browser's own `storage` event so a
 * second tab signing out updates this one.
 *
 * Deliberately does not fetch. Re-reading the profile from the server belongs
 * to the screen that needs it fresh (the profile page does exactly that), not
 * to every layout on every mount.
 */
export function useProfile(): UserProfile | null {
  const [user, setUser] = useState<UserProfile | null>(() => getUser());

  useEffect(() => {
    function sync() {
      setUser(getUser());
    }
    window.addEventListener(USER_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(USER_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return user;
}

/**
 * The letter in the avatar bubble.
 *
 * A buyer who signed in by OTP and never filled in a profile has an empty
 * name, and `''.charAt(0)` is `''` — which the navbar reads as "nobody is
 * signed in" and renders a Sign in link to an already-signed-in user. Falling
 * back through email and phone means there is always something to show.
 */
export function profileInitial(user: UserProfile | null): string | null {
  if (!user) return null;
  const source = user.name || user.email || user.phone;
  return source ? source.charAt(0).toUpperCase() : '?';
}

/** The name to show when the account has no name yet. */
export function profileDisplayName(user: UserProfile | null): string | null {
  if (!user) return null;
  return user.name || user.phone || user.email || 'Your account';
}
