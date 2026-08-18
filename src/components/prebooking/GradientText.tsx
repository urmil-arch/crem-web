import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * Gradient-filled text, which is how every display heading on `/pre-booking` is
 * coloured: a vertical fill running dark at the top to blue at the baseline,
 * clipped to the glyphs. On a two-line heading this reads as the first line
 * being near-black and the second nearly blue — one fill, not two colours.
 *
 *   ink  black to #013B9A, for headings on white
 *   sky  white to #A5D1EF, for headings and figures on the blue band
 *
 * Rendered `block` so the gradient box spans every line of the heading. As an
 * inline box the fill would restart per line box in some engines, which breaks
 * the top-to-bottom run.
 *
 * The small bottom padding is deliberate — descenders are clipped by the
 * background box without it.
 */
const FILLS = {
  ink: 'bg-gradient-to-b from-prebook-grad-top to-prebook-grad-bottom',
  sky: 'bg-gradient-to-b from-prebook-sky-top to-prebook-sky-bottom',
} as const;

export function GradientText({
  children,
  variant = 'ink',
  className,
}: {
  children: ReactNode;
  variant?: keyof typeof FILLS;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'block bg-clip-text pb-[0.38rem] [-webkit-text-fill-color:transparent]',
        FILLS[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
