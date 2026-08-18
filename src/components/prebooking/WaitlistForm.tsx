import { useId, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { GradientCta } from './GradientCta';
import { cn } from '../../lib/utils';

/**
 * The wait-list form: category choice, then the fields that category is asked
 * for. It appears twice on the page, in two shapes:
 *
 *   framed   the glass card in the fold, standing on the film — heavy blur and
 *            a dark fill, because whatever frame is behind it is out of our
 *            hands. Its heading is visually hidden; the page's own h1 above it
 *            already says what this is.
 *   unframed inside `WaitlistDialog`, which owns the panel, the scrim and the
 *            close button. No container of its own, so it never ends up as a
 *            card inside a card — and its heading IS shown, because a dialog
 *            that opens with no title is a dialog you have to guess at.
 *
 * Category comes first because the two are asked for different things: a
 * builder gives a name, a number and optionally an email; a buyer also gives
 * their city and how they heard about CREM. Switching category keeps whatever
 * was already typed into the fields the two share, so a mis-click costs
 * nothing.
 *
 * NOTHING IS SENT. There is no wait-list endpoint in `crem-stud` — no lead,
 * campaign or slot-reservation handler in any service — so `handleSubmit`
 * validates and then acknowledges in place. `submitWaitlist` below is the
 * single seam to replace when the endpoint exists; nothing else here changes.
 */

type Category = 'builder' | 'buyer';

interface WaitlistFields {
  name: string;
  mobile: string;
  email: string;
  city: string;
  source: string;
}

const EMPTY: WaitlistFields = { name: '', mobile: '', email: '', city: '', source: '' };

const CATEGORIES: { id: Category; label: string; note: string }[] = [
  { id: 'builder', label: 'Builder / Developer', note: 'Listing a project' },
  { id: 'buyer', label: 'Buyer / Property Seeker', note: 'Looking for a Property' },
];

/**
 * The seam. Resolves without a network call, on purpose — see the note above.
 * When `crem-stud` grows a wait-list endpoint this becomes the one `apiFetch`
 * in this file, and the form's states (`submitting`, `error`) are already here
 * to carry it.
 */
async function submitWaitlist(_category: Category, _fields: WaitlistFields): Promise<void> {
  void _category;
  void _fields;
}

/** Indian mobile number: ten digits, first one 6-9, with spaces/dashes tolerated on input. */
const MOBILE = /^[6-9]\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<keyof WaitlistFields, string>>;

function validate(category: Category, fields: WaitlistFields): Errors {
  const errors: Errors = {};
  if (!fields.name.trim()) errors.name = 'Tell us who you are.';
  if (!MOBILE.test(fields.mobile.replace(/[\s-]/g, ''))) {
    errors.mobile = 'A 10-digit Indian mobile number.';
  }
  // Email is optional in both forms, so it is only checked once something is in it.
  if (fields.email.trim() && !EMAIL.test(fields.email.trim())) {
    errors.email = 'That does not look like an email address.';
  }
  if (category === 'buyer' && !fields.city.trim()) errors.city = 'Which city are you looking in?';
  return errors;
}

export function WaitlistForm({ framed = false }: { framed?: boolean }) {
  const [category, setCategory] = useState<Category>('builder');
  const [fields, setFields] = useState<WaitlistFields>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const headingId = useId();

  const set = (key: keyof WaitlistFields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    // Clear this field's error as soon as it is touched; re-validated on submit.
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  function chooseCategory(next: Category) {
    setCategory(next);
    // Errors belong to the form that raised them — a buyer's missing city must
    // not stay on screen after switching to the builder form, which never asks
    // for one.
    setErrors({});
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(category, fields);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    await submitWaitlist(category, fields);
    setSubmitting(false);
    setDone(true);
  }

  return (
    <div
      className={
        framed
          ? 'rounded-3xl border border-[color:var(--pb-glass-edge)] bg-[color:var(--pb-glass)] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.5)] backdrop-blur-2xl md:p-7'
          : undefined
      }
    >
      {done ? (
        <Acknowledgement name={fields.name} headingId={headingId} />
      ) : (
        <>
          {/* Framed, the card sits under the page's own h1 and needs no title
              of its own, so the label leads and the heading is for screen
              readers. In the dialog the title has to come first — a panel that
              opens on a field label reads as the middle of something. */}
          <h2
            id={headingId}
            className={
              framed
                ? 'sr-only'
                : 'text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-[color:var(--pb-bone)]'
            }
          >
            Join the wait list
          </h2>
          <p
            className={cn(
              'font-mono text-[10px] uppercase tracking-[0.2em] text-[color:var(--pb-ash)]',
              !framed && 'mt-4',
            )}
          >
            Choose your category
          </p>

          {/* Two up, each label on one line. At 26rem the card only affords
              this at 12.5px with `whitespace-nowrap`, which is why the tile
              type is a step smaller than the fields below it — and why they
              stack again below `sm`, where the card is narrower still and
              "Buyer / Property Seeker" would run past its own tile. */}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {CATEGORIES.map((option) => (
              <CategoryButton
                key={option.id}
                label={option.label}
                note={option.note}
                selected={category === option.id}
                onSelect={() => chooseCategory(option.id)}
              />
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 grid content-start gap-3.5">
            <Field
              label="Full name"
              value={fields.name}
              onChange={set('name')}
              error={errors.name}
              autoComplete="name"
            />
            <Field
              label="Mobile number"
              value={fields.mobile}
              onChange={set('mobile')}
              error={errors.mobile}
              type="tel"
              autoComplete="tel"
              inputMode="numeric"
            />
            <Field
              label="Email"
              value={fields.email}
              onChange={set('email')}
              error={errors.email}
              type="email"
              autoComplete="email"
              optional
            />

            {category === 'buyer' && (
              <>
                <Field
                  label="City"
                  value={fields.city}
                  onChange={set('city')}
                  error={errors.city}
                  autoComplete="address-level2"
                />
                <Field
                  label="How did you hear about CREM?"
                  value={fields.source}
                  onChange={set('source')}
                  optional
                />
              </>
            )}

            <GradientCta type="submit" disabled={submitting} showArrow={false} className="mt-1 w-full">
              {submitting ? 'Joining…' : 'Join the wait list'}
            </GradientCta>
            <p className="text-center text-[12px] text-[color:var(--pb-ash-dim)]">
              No payment now. We call before the catalogue opens.
            </p>
          </form>
        </>
      )}
    </div>
  );
}

/**
 * One of the two category buttons. A radio in behaviour — `aria-pressed` says
 * which one is on — with the selected tile taking the page's bone fill. On
 * glass over moving footage a border alone does not survive a bright frame; a
 * filled tile does.
 */
function CategoryButton({
  label,
  note,
  selected,
  onSelect,
}: {
  label: string;
  note: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'rounded-2xl border px-3.5 py-3 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--pb-bone)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--pb-film)]',
        selected
          ? // The same brushed-metal fill as the CTA that opens this form, so
            // "chosen" and "go" are one material on the page rather than two
            // different whites.
            'border-transparent bg-[linear-gradient(135deg,#FFFFFF_0%,#EDEFF2_34%,#C3C8CE_68%,#9BA1A9_100%)] text-[color:var(--pb-film)] shadow-[0_10px_26px_rgba(0,0,0,0.40),inset_0_1px_0_rgba(255,255,255,0.85)]'
          : 'border-[color:var(--pb-line-strong)] bg-white/[0.04] text-[color:var(--pb-bone)] hover:bg-white/[0.09]',
      )}
    >
      <span className="block whitespace-nowrap text-[12.5px] font-semibold leading-tight">
        {label}
      </span>
      <span
        className={cn(
          'mt-1 block whitespace-nowrap text-[11px]',
          // A literal rather than `text-[color:var(--pb-film)]/60`: these tokens resolve
          // to CSS variables now, and Tailwind's opacity modifier cannot take
          // an alpha off a `var()` — it would emit a colour the browser drops.
          selected ? 'text-[#0C0E11]/65' : 'text-[color:var(--pb-ash-dim)]',
        )}
      >
        {note}
      </span>
    </button>
  );
}

/** Replaces the form in place once it is submitted, so nothing about the fold moves under the visitor. */
function Acknowledgement({ name, headingId }: { name: string; headingId: string }) {
  const firstName = name.trim().split(/\s+/)[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="py-6 text-center"
    >
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[color:var(--pb-bone)] text-[color:var(--pb-film)]">
        <Check size={24} strokeWidth={2} />
      </span>
      <h2
        id={headingId}
        className="mt-6 text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] text-[color:var(--pb-bone)]"
      >
        {firstName ? `Thanks, ${firstName}.` : 'Thanks.'}
      </h2>
      <p className="mx-auto mt-3 max-w-[28ch] text-[14.5px] leading-[1.6] text-[color:var(--pb-ash)]">
        You are on the wait list. We will be in touch before the catalogue opens.
      </p>
    </motion.div>
  );
}

/** One labelled input, dark-filled so it reads as a well cut into the glass. */
function Field({
  label,
  value,
  onChange,
  error,
  optional,
  type = 'text',
  autoComplete,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  optional?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: 'numeric';
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="block text-[12px] font-medium text-[color:var(--pb-ash)]">
        {label}
        {optional && <span className="ml-1.5 text-[color:var(--pb-ash-dim)]">optional</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'mt-1.5 h-11 w-full rounded-xl border bg-black/25 px-3.5 text-[15px] text-[color:var(--pb-bone)] outline-none transition-colors',
          'focus:border-[color:var(--pb-bone)]',
          error ? 'border-red-400/70' : 'border-[color:var(--pb-line-strong)] hover:border-[color:var(--pb-ash-dim)]',
        )}
      />
      {error && (
        <p id={errorId} className="mt-1.5 text-[12px] text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
