import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * Frosted-glass card primitive for the project detail page — translucent
 * white, blurred, with a soft inset top highlight instead of a flat
 * `bg-white border`. `warm` adds a subtle primary/star gradient wash, meant
 * for the one block per page that reads as "the thing a buyer checks first"
 * (the spec grid) — used sparingly on purpose, not as a second default.
 *
 * Unopinionated about padding/layout: callers pass that through `className`
 * the same way they did with the plain divs this replaces.
 */
export function GlassCard({
  children,
  warm = false,
  className,
  id,
}: {
  children: ReactNode;
  warm?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={cn(
        'rounded-2xl border backdrop-blur-xl',
        warm
          ? 'border-primary/[0.14] bg-gradient-to-br from-primary/[0.07] via-white/70 to-star/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_2px_rgba(0,0,0,0.04)]'
          : 'border-black/[0.07] bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_2px_rgba(0,0,0,0.04)]',
        className,
      )}
    >
      {children}
    </div>
  );
}
