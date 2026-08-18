import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import {
  verifyOtp, verifyBuilderOtp, verifyAdminOtp, sendOtp, sendBuilderOtp, sendAdminOtp,
} from '../../services/auth';
import { ApiError } from '../../lib/api';

export function Verify() {
  const [params] = useSearchParams();
  const phone = params.get('phone') ?? '';
  const role = (params.get('role') ?? 'buyer') as 'buyer' | 'builder' | 'admin';

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code');
      return;
    }

    try {
      setBusy(true);

      if (role === 'builder') {
        await verifyBuilderOtp(phone, otp);
        navigate('/builder', { replace: true });
        return;
      }

      if (role === 'admin') {
        await verifyAdminOtp(phone, otp);
        navigate('/admin', { replace: true });
        return;
      }

      const { user, isNewUser } = await verifyOtp(phone, otp);

      // A first-time buyer has no name yet — send them through the mandatory
      // onboarding gate before the rest of the buyer surface. `BuyerLayout`
      // enforces this too, for anyone who lands on `/buyer/*` directly.
      const needsProfile = isNewUser || user.isProfileComplete === false;
      navigate(needsProfile ? '/onboarding' : '/buyer', { replace: true });
    } catch (err) {
      // The backend counts attempts and says how many remain, so its message
      // is more useful than anything generic we could write here.
      setError(err instanceof ApiError ? err.message : 'Verification failed. Please try again');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (busy) return;
    setError('');
    setNotice('');
    try {
      setBusy(true);
      if (role === 'builder') await sendBuilderOtp(phone);
      else if (role === 'admin') await sendAdminOtp(phone);
      else await sendOtp(phone);
      setNotice('A new code has been sent');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend the code');
    } finally {
      setBusy(false);
    }
  }

  if (!phone) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tighter text-dark">Something went wrong</h2>
        <p className="text-secondary text-sm">No phone number was provided.</p>
        <Link to="/login" className="text-primary text-sm font-medium">Back to sign in</Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-3xl font-bold tracking-tighter text-dark">Verify OTP</h2>
        <p className="text-secondary text-sm mt-1">Sent to +91 {phone}</p>
      </div>

      <div className="flex items-center gap-3 bg-black/[0.03] rounded-full px-4 py-3">
        <Lock size={16} className="text-label shrink-0" />
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="6-digit code"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="bg-transparent outline-none text-dark tracking-widest w-full"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-green">{notice}</p>}

      <div className="flex items-center justify-between gap-4 pt-1">
        <button
          type="button"
          onClick={handleResend}
          disabled={busy}
          className="text-xs text-secondary hover:text-dark disabled:opacity-50"
        >
          Resend code
        </button>
        <Button type="submit" variant="dark" className="px-6 py-2.5" disabled={busy}>
          {busy ? 'Verifying...' : 'Verify'}
        </Button>
      </div>

      {import.meta.env.DEV && (
        <p className="text-xs text-label text-center">
          Dev: <span className="font-medium">123456</span> always verifies
        </p>
      )}
    </form>
  );
}
