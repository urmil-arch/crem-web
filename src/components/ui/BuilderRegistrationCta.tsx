import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { getRegistrationStatus, type RegistrationStatus } from '../../services/builderRegistrationApi';
import { Button } from './Button';

/**
 * A buyer's entry point into becoming a builder — join an existing company or
 * found a new one — plus the status of a request already in flight.
 *
 * Checks by phone, not by anything on the buyer's own record: builder-service
 * owns this state entirely, and a buyer stays a full buyer (this account, this
 * session) for as long as the request sits pending — see
 * `BuilderRegistrationService`'s registration-vs-approval split in `crem-stud`.
 */
export function BuilderRegistrationCta({ phone }: { phone: string }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<RegistrationStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    getRegistrationStatus(phone)
      .then((result) => {
        if (!cancelled) setStatus(result);
      })
      .catch(() => {
        if (!cancelled) setStatus({ found: false, registration: null });
      });
    return () => {
      cancelled = true;
    };
  }, [phone]);

  // Nothing to show yet, and nothing to show once we know there's no
  // registration and it's simply an option — no flash of empty space either way.
  if (!status) return null;

  return (
    <div className="mt-6 pt-6 border-t border-black/[0.06]">
      {status.found && status.registration ? (
        <RegistrationStatusNote registration={status.registration} />
      ) : (
        <>
          <p className="text-sm text-secondary mb-3">
            Are you a builder, or do you work for one? Register your company, or join one that&apos;s already listed.
          </p>
          <Button
            variant="ghost"
            className="gap-2"
            onClick={() => navigate('/register/builder')}
          >
            <Building size={16} /> Become a Builder
          </Button>
        </>
      )}
    </div>
  );
}

function RegistrationStatusNote({ registration }: { registration: NonNullable<RegistrationStatus['registration']> }) {
  const { builderStatus, companyName, approvedBy } = registration;

  if (builderStatus === 'PENDING_APPROVAL') {
    return (
      <p className="text-sm text-secondary flex items-start gap-2">
        <Clock size={16} className="shrink-0 mt-0.5" />
        {approvedBy === 'CREM_ADMIN'
          ? 'Your builder registration is awaiting verification by our team.'
          : `Your request to join ${companyName} is awaiting approval from their account owner.`}
      </p>
    );
  }

  if (builderStatus === 'ACTIVE') {
    return (
      <p className="text-sm text-secondary flex items-start gap-2">
        <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-green" />
        {`You're approved as a builder with ${companyName}. Sign out and sign back in to switch to your builder dashboard.`}
      </p>
    );
  }

  // REJECTED or SUSPENDED — same shape, since neither has a self-service retry:
  // sign-up blocks re-registering this phone regardless of the reason.
  return (
    <p className="text-sm text-secondary flex items-start gap-2">
      <AlertCircle size={16} className="shrink-0 mt-0.5" />
      {builderStatus === 'REJECTED'
        ? 'Your builder registration was not approved. Contact support for details.'
        : `Your builder account with ${companyName} has been suspended. Contact support for details.`}
    </p>
  );
}
