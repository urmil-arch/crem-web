import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * The pill buttons the `/pre-booking` design uses, as one component so the
 * gradients are defined once:
 *
 *   light     white pill with a soft diagonal edge-glow (see `EdgeGlow`)
 *             that blooms into a bigger ambient halo on hover (`AmbientGlow`)
 *   gradient  filled pill using the page's `blue`→`azure` accent ramp (the
 *             closing CTA and the footer signup) — named for what those tokens
 *             used to hold; both are grey now, page-wide, so this renders grey
 *             too, not literally blue-to-azure any more.
 *   solid     filled ink pill, for a primary action that has to carry a white
 *             page on its own. `light` cannot do that job: a white pill on white
 *             is separated only by its shadow, so it reads as a disabled or
 *             secondary control no matter how the glow is tuned, and `gradient`
 *             tops out at `azure` (#9CA3AF), which puts white text at roughly
 *             2.3:1 — below the 4.5:1 minimum. Ink against white is ~17:1.
 *
 * `tone` recolours the `light` variant's glow only — `blue` (default) is this
 * page's own accent, used on the hero's button; `mono` is a second, slightly
 * flatter grey originally added to keep the trust band's button from clashing
 * with a literal blue glow. Both read as grey now that the page's whole
 * accent ramp does; kept as two tones rather than collapsed into one; a
 * future accent change might want them to diverge again.
 *
 * Renders as a router `Link` when given `to`, and as a plain button otherwise,
 * so the footer's submit button can share it.
 */

/**
 * `bone` is the landing page's primary action. That page is ink with the intro
 * film behind its fold, where `solid` (ink on white) inverts into a shape you
 * cannot see; a filled bone pill is the one control guaranteed to read against
 * any frame of the footage. The three variants above are unchanged and still
 * used by `pages/ErrorScreen.tsx`, which is a light page.
 */
type Variant = 'light' | 'gradient' | 'solid' | 'bone';
type Tone = 'blue' | 'mono';

const SHELL =
  'relative z-10 inline-flex items-center justify-center px-9 py-4 text-base font-medium transition-all duration-300 disabled:opacity-50 ' +
  // Keyboard focus was invisible on every variant — the shell had no focus style
  // at all, so a tabbing visitor could not tell which control was live.
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prebook-ink focus-visible:ring-offset-2';

/** Radius lives here rather than in `SHELL`, so a variant can change its shape. */
const VARIANTS: Record<Variant, string> = {
  light:
    'rounded-full bg-white text-prebook-ink shadow-[0_4px_18px_rgba(16,24,40,0.10)] hover:shadow-[0_8px_28px_rgba(16,24,40,0.16)] hover:-translate-y-0.5',
  gradient:
    'rounded-full bg-gradient-to-r from-prebook-blue via-[#4B5563] to-prebook-azure text-white shadow-[0_10px_30px_rgba(17,24,39,0.32)] hover:shadow-[0_14px_38px_rgba(17,24,39,0.42)] hover:-translate-y-0.5',
  solid:
    'rounded-full bg-prebook-ink text-white shadow-[0_10px_30px_rgba(14,21,38,0.28)] hover:bg-prebook-ink-soft hover:shadow-[0_16px_40px_rgba(14,21,38,0.38)] hover:-translate-y-0.5',
  bone:
    'rounded-full bg-[color:var(--pb-bone)] text-[color:var(--pb-film)] shadow-[0_10px_30px_rgba(0,0,0,0.35)] hover:bg-white hover:-translate-y-0.5 focus-visible:ring-[color:var(--pb-bone)] focus-visible:ring-offset-[color:var(--pb-film)]',
};

const EDGE_GLOW_GRADIENT: Record<Tone, string> = {
  blue: 'bg-[conic-gradient(from_225deg,#9CA3AF_0deg,transparent_100deg,transparent_260deg,#374151_360deg)]',
  mono: 'bg-[conic-gradient(from_225deg,#D1D5DB_0deg,transparent_100deg,transparent_260deg,#6B7280_360deg)]',
};

const AMBIENT_GLOW_GRADIENT: Record<Tone, string> = {
  blue: 'from-prebook-azure/35 via-prebook-blue/25 to-transparent',
  mono: 'from-white/40 via-gray-400/25 to-transparent',
};

/**
 * A soft diagonal stroke that traces the pill's own edge — always faintly on,
 * brightening on hover — rather than a hard-edged border.
 */
function EdgeGlow({ tone }: { tone: Tone }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 rounded-full opacity-40 blur-[3px] transition-opacity duration-500 group-hover:opacity-90',
        EDGE_GLOW_GRADIENT[tone],
      )}
    />
  );
}

/** The larger ambient bloom that blooms in behind the whole pill on hover. */
function AmbientGlow({ tone }: { tone: Tone }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute -inset-5 scale-90 rounded-full bg-gradient-to-br opacity-0 blur-2xl transition-all duration-500 group-hover:scale-100 group-hover:opacity-100',
        AMBIENT_GLOW_GRADIENT[tone],
      )}
    />
  );
}

export function PillButton({
  children,
  to,
  onClick,
  variant = 'gradient',
  tone = 'blue',
  className,
  type = 'button',
  disabled,
}: {
  children: ReactNode;
  to?: string;
  /** Ignored when `to` is set — a pill is either a link or a button, not both. */
  onClick?: () => void;
  variant?: Variant;
  tone?: Tone;
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
}) {
  const classes = cn(SHELL, VARIANTS[variant], className);

  const pill = to ? (
    <Link to={to} className={classes}>
      {children}
    </Link>
  ) : (
    <button type={type} onClick={onClick} disabled={disabled} className={classes}>
      {children}
    </button>
  );

  if (variant !== 'light') {
    return pill;
  }

  return (
    <span className="group relative inline-flex rounded-full">
      <AmbientGlow tone={tone} />
      <EdgeGlow tone={tone} />
      {pill}
    </span>
  );
}
