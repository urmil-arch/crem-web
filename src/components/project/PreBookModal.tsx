import { useState } from 'react';
import { CheckCircle2, Copy, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { LabeledField, inputClass } from '../ui/FormControls';
import { cn } from '../../lib/utils';
import { getUser } from '../../services/auth';
import { formatRupeeRange, formatRupeesCompact } from '../../lib/format';
import type { ApiProject } from '../../services/projectsApi';

/**
 * Pre-booking is not a real backend feature — commerce/payments do not exist
 * in crem-stud yet (see CLAUDE.md). This simulates the whole flow (pick a
 * unit, take details, a fake ₹5,000 payment, a generated token) entirely
 * client-side, so the experience can be built and reviewed now. Wiring a real
 * gateway later only replaces `pay()` below — the rest of this component's
 * shape does not change.
 */

const PREBOOK_AMOUNT = 5000;

type Step = 'unit' | 'details' | 'payment' | 'done';

type UnitOption = ApiProject['unitTypes'][number];

/** A short, readable prefix for the token — not a real allocation scheme. */
function projectCode(project: ApiProject): string {
  const letters = (project.slug || project.name).replace(/[^a-zA-Z]/g, '').toUpperCase();
  return letters.slice(0, 3) || 'CRM';
}

function generateToken(project: ApiProject): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `CREM-${projectCode(project)}-${digits}`;
}

export function PreBookModal({
  open,
  onClose,
  project,
  initialUnitIndex = null,
}: {
  open: boolean;
  onClose: () => void;
  project: ApiProject;
  /** Preselects a unit when opened from that unit's row in the unit types table. */
  initialUnitIndex?: number | null;
}) {
  const user = getUser();
  const hasUnits = project.unitTypes.length > 0;

  const [step, setStep] = useState<Step>(hasUnits ? 'unit' : 'details');
  const [unitIndex, setUnitIndex] = useState<number | null>(initialUnitIndex);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [paying, setPaying] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const unit: UnitOption | null = unitIndex != null ? project.unitTypes[unitIndex] : null;
  const canContinueDetails = name.trim().length > 1 && /^\d{10}$/.test(phone.trim());

  function reset() {
    setStep(hasUnits ? 'unit' : 'details');
    setUnitIndex(initialUnitIndex);
    setPaying(false);
    setToken(null);
    setCopied(false);
  }

  function handleClose() {
    onClose();
    // There is no close animation to wait out; the delay just keeps the reset
    // from flashing the first step while the modal is still visibly closing.
    setTimeout(reset, 200);
  }

  function pay() {
    setPaying(true);
    // Stands in for a real gateway call — see the file header.
    setTimeout(() => {
      setToken(generateToken(project));
      setPaying(false);
      setStep('done');
    }, 1200);
  }

  function copyToken() {
    if (!token) return;
    void navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Modal open={open} onClose={handleClose} title="Pre-book your unit" wide>
      {step === 'unit' && (
        <div className="space-y-4">
          <p className="text-sm text-secondary">Which unit are you interested in?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {project.unitTypes.map((u, i) => {
              const left = u.totalUnits > 0 ? u.totalUnits - u.soldUnits : null;
              return (
                <button
                  key={`${u.bhk}-${i}`}
                  type="button"
                  onClick={() => setUnitIndex(i)}
                  className={cn(
                    'text-left rounded-2xl border p-4 transition',
                    unitIndex === i
                      ? 'border-primary bg-primary/[0.05]'
                      : 'border-black/[0.08] hover:border-black/20',
                  )}
                >
                  <p className="font-semibold text-dark">{u.bhk} BHK</p>
                  <p className="text-xs text-secondary mt-0.5">
                    {u.areaSqft != null ? `${u.areaSqft.toLocaleString('en-IN')} sq.ft` : 'Area on request'}
                  </p>
                  <p className="text-sm font-medium text-dark mt-2">
                    {formatRupeeRange({ min: u.priceMin, max: u.priceMax })}
                  </p>
                  {left != null && (
                    <p className="text-xs text-label mt-1">{left} of {u.totalUnits} left</p>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <Button variant="dark" disabled={unitIndex == null} onClick={() => setStep('details')}>
              Continue
            </Button>
          </div>
        </div>
      )}

      {step === 'details' && (
        <div className="space-y-1">
          {unit && (
            <div className="rounded-xl bg-light px-4 py-3 text-sm text-secondary mb-4">
              {unit.bhk} BHK · {formatRupeeRange({ min: unit.priceMin, max: unit.priceMax })}
            </div>
          )}
          <LabeledField label="Full name" required>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Your name"
            />
          </LabeledField>
          <LabeledField label="Phone number" required hint="The builder's sales team will call you on this number.">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className={inputClass}
              placeholder="10-digit mobile number"
              inputMode="numeric"
            />
          </LabeledField>
          <LabeledField label="Email (optional)">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="you@example.com"
              type="email"
            />
          </LabeledField>
          <div className="flex items-center justify-between mt-3">
            {hasUnits ? (
              <button type="button" onClick={() => setStep('unit')} className="text-sm text-secondary hover:text-dark">
                Back
              </button>
            ) : (
              <span />
            )}
            <Button variant="dark" disabled={!canContinueDetails} onClick={() => setStep('payment')}>
              Continue to payment
            </Button>
          </div>
        </div>
      )}

      {step === 'payment' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-black/[0.06] p-5">
            <p className="text-xs text-label uppercase tracking-wider">Pre-booking amount</p>
            <p className="text-3xl font-semibold text-dark mt-1">{formatRupeesCompact(PREBOOK_AMOUNT)}</p>
            <div className="mt-4 pt-4 border-t border-black/[0.06] space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-secondary">Project</span>
                <span className="text-dark font-medium">{project.name}</span>
              </div>
              {unit && (
                <div className="flex justify-between">
                  <span className="text-secondary">Unit</span>
                  <span className="text-dark font-medium">{unit.bhk} BHK</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-secondary">Name</span>
                <span className="text-dark font-medium">{name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">Phone</span>
                <span className="text-dark font-medium">{phone}</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-label">
            This amount reserves the unit and is adjusted against the final booking value. Refundable per{' '}
            {project.builderName}'s cancellation policy.
          </p>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('details')}
              disabled={paying}
              className="text-sm text-secondary hover:text-dark disabled:opacity-40"
            >
              Back
            </button>
            <Button variant="dark" onClick={pay} disabled={paying} className="gap-2">
              {paying && <Loader2 size={15} className="animate-spin" />}
              {paying ? 'Processing payment…' : `Pay ${formatRupeesCompact(PREBOOK_AMOUNT)}`}
            </Button>
          </div>
        </div>
      )}

      {step === 'done' && token && (
        <div className="space-y-5 text-center">
          <span className="w-14 h-14 rounded-2xl bg-green/10 flex items-center justify-center mx-auto">
            <CheckCircle2 size={26} className="text-green" />
          </span>
          <div>
            <p className="font-semibold text-dark text-lg">Pre-booking confirmed</p>
            <p className="text-sm text-secondary mt-1">
              {project.builderName} will contact {name} to complete the booking.
            </p>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-black/[0.12] p-6 bg-gradient-to-br from-primary/[0.04] to-green/[0.04]">
            <p className="text-xs text-label uppercase tracking-wider">Your token number</p>
            <p className="text-3xl font-bold text-dark tracking-wide mt-1.5 tabular-nums">{token}</p>
            <button
              type="button"
              onClick={copyToken}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <Copy size={12} /> {copied ? 'Copied' : 'Copy token'}
            </button>

            <div className="mt-4 pt-4 border-t border-black/[0.08] grid grid-cols-2 gap-3 text-left text-xs">
              <div>
                <p className="text-label">Project</p>
                <p className="text-dark font-medium mt-0.5">{project.name}</p>
              </div>
              {unit && (
                <div>
                  <p className="text-label">Unit</p>
                  <p className="text-dark font-medium mt-0.5">{unit.bhk} BHK</p>
                </div>
              )}
              <div>
                <p className="text-label">Amount paid</p>
                <p className="text-dark font-medium mt-0.5">{formatRupeesCompact(PREBOOK_AMOUNT)}</p>
              </div>
              <div>
                <p className="text-label">Name</p>
                <p className="text-dark font-medium mt-0.5">{name}</p>
              </div>
            </div>
          </div>

          <Button variant="dark" onClick={handleClose} className="w-full">
            Done
          </Button>
        </div>
      )}
    </Modal>
  );
}
