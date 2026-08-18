import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

/**
 * Sibling to `Reveal`, for lists. `Reveal` animates one block on scroll; this
 * cascades a set of children off a single parent, so a grid of cards arrives
 * in sequence rather than all at once or on a hand-computed per-item delay.
 *
 * Give the container a `key` that changes with the filter/sort to replay the
 * cascade — re-filtering then reads as new results arriving, not a silent swap.
 *
 * Scroll-triggered like `Reveal`, not on mount: a grid far down a long page
 * would otherwise finish its cascade while off-screen and be static by the time
 * anyone scrolled to it. A container already in the viewport fires immediately,
 * so the re-key case above still animates.
 */

const container = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.05, delayChildren: 0.04 },
  },
};

const item = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-60px' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={item} className={className}>
      {children}
    </motion.div>
  );
}
