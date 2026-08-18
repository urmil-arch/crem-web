import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import {
  resolveAccount, sendOtp, sendBuilderOtp, sendAdminOtp,
  type ResolvedAccount,
} from '../../services/auth';
import { ApiError } from '../../lib/api';

/**
 * One login form for all three roles.
 *
 * The user types a mobile number; the gateway resolves which auth service owns
 * it and an OTP is sent regardless of role. Nothing is asked of the user
 * beyond the number, and no role selector is shown, because the backend
 * already knows.
 *
 * The resolve call is a single Redis lookup at the gateway, not a walk through
 * the three auth services, so this costs one round trip rather than three.
 */
export function Login() {
  const [phone, setPhone] = useState('');
  const [resolved, setResolved] = useState<ResolvedAccount | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handlePhone(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');

    // Matches the backend's rule exactly: Indian mobile numbers are 10 digits
    // starting 6-9. Checking here saves a round trip on an obvious typo.
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }

    try {
      setBusy(true);
      const account = await resolveAccount(phone);
      setResolved(account);

      // Builders whose account is not ACTIVE are rejected by send-otp with a
      // message specific to their status, which is surfaced below rather than
      // replaced with something generic.
      if (account.role === 'BUILDER') {
        await sendBuilderOtp(phone);
        navigate(`/verify?phone=${phone}&role=builder`);
        return;
      }

      if (account.role === 'ADMIN') {
        await sendAdminOtp(phone);
        navigate(`/verify?phone=${phone}&role=admin`);
        return;
      }

      await sendOtp(phone);
      navigate(`/verify?phone=${phone}&role=buyer${account.exists ? '' : '&new=1'}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handlePhone} className="space-y-5">
      <div>
        <h2 className="text-3xl font-bold tracking-tighter text-dark">Welcome!</h2>
        <p className="text-secondary text-sm mt-1">Enter your mobile number to continue</p>
      </div>

      <div className="flex items-center gap-3 bg-black/[0.03] rounded-full px-4 py-3">
        <Phone size={16} className="text-label shrink-0" />
        <span className="text-secondary text-sm shrink-0">+91</span>
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          autoFocus
          placeholder="Mobile number"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          className="bg-transparent outline-none text-dark placeholder:text-label w-full"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {/* Shown only when the number is not yet registered, so a returning user
          never sees copy implying they are new. */}
      {resolved && !resolved.exists && !error && (
        <p className="text-xs text-secondary">
          We could not find an account for this number — continuing will create one.
        </p>
      )}

      <div className="flex items-center justify-end pt-1">
        <Button type="submit" variant="dark" className="px-6 py-2.5" disabled={busy}>
          {busy ? 'Please wait...' : 'Continue'}
        </Button>
      </div>

      {/* Buyers are created by verifying an OTP on this very form, so only
          builders need a separate way in: a builder account has to be attached to
          a company and approved before it can sign in, which is a form, not a
          side effect of logging in. */}
      <p className="text-sm text-secondary text-center pt-1">
        Are you a builder?{' '}
        <Link to="/register/builder" className="text-primary font-medium hover:underline">
          Register here
        </Link>
      </p>

      {/* {import.meta.env.DEV && (
        <div className="text-xs text-label text-center leading-relaxed border-t border-black/5 pt-4">
          <p className="font-medium text-secondary mb-1">Demo accounts — OTP 123456</p>
          <p>9876543219 buyer · 9998887776 builder · 9000000000 admin</p>
        </div>
      )} */}
    </form>
  );
}
