import { ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * The page's loud control: a brushed-metal pill. It opens the wait-list dialog
 * from the closing section, and it is also the form's own submit — the same
 * shape for the same promise, wherever a visitor meets it.
 *
 * The gradient is greys, because the brand is grey — but a flat grey fill on an
 * ink page reads as a disabled control, so this one is lit like metal instead:
 * white at the top-left corner falling to a mid steel at the bottom-right, an
 * inset highlight along the top edge, and a wide soft shadow underneath so the
 * pill sits above the page rather than in it.
 *
 * The sheen is the one piece of decoration on the page that exists purely to be
 * enjoyed: a diagonal band that sweeps across the face on hover, once, in
 * 700ms. It is a `::before` on the label's own container rather than an extra
 * element, and it is clipped by the pill's radius — a sweep that escaped the
 * shape would read as a glitch. `motion-reduce` drops it.
 */
export function GradientCta({
  children,
  onClick,
  type = 'button',
  disabled,
  showArrow = true,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Off for a form's own submit, where the arrow reads as "go somewhere". */
  showArrow?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'group relative isolate inline-flex items-center justify-center gap-3 overflow-hidden rounded-full',
        'px-9 py-4 text-[15px] font-semibold tracking-[-0.01em] text-[color:var(--pb-film)]',
        'bg-[linear-gradient(135deg,#FFFFFF_0%,#EDEFF2_34%,#C3C8CE_68%,#9BA1A9_100%)]',
        'shadow-[0_18px_44px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.85)]',
        'transition-transform duration-300 hover:-translate-y-0.5 active:translate-y-0',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--pb-film)]',
        'motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 -left-full w-1/2 -z-10 skew-x-[-18deg]',
          'bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.9),transparent)]',
          'transition-[left] duration-700 ease-out group-hover:left-[150%]',
          'motion-reduce:hidden',
        )}
      />
      {children}
      {showArrow && (
        <ArrowRight
          size={17}
          strokeWidth={2.25}
          className="transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
        />
      )}
    </button>
  );
}
