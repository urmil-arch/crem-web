import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  Camera,
  FileCheck2,
  Gauge,
  LayoutDashboard,
  MessagesSquare,
  type LucideIcon,
} from 'lucide-react';
import { ABOUT_CREM, FEATURES, type Feature } from '../../pages/public/prebookingContent';
import { cn } from '../../lib/utils';

/**
 * "What is CREM" — the brief's fourth item: the statement, then six cards
 * saying what the platform actually does.
 *
 * It carries no video of its own, deliberately: the film is the fold in this
 * design, and a second player here would be the same twenty-seven seconds
 * offered twice. Nor does it carry the tagline any more — that moved up under
 * the claim on 2026-08-17, and running the same sentence twice on one page
 * makes the second one read as filler.
 *
 * The cards are the one place this page explains the product rather than asking
 * for a number, so they are written as practice ("someone walks the project")
 * rather than as features, and each is tagged with who it is for — a builder
 * scanning the grid should be able to skip the buyer half at a glance.
 *
 * THE ONE LIGHT SURFACE ON THE PAGE, and inset rather than full-bleed. A white
 * band running edge to edge through an ink page reads as a hole punched in it —
 * the eye takes it as a missing section rather than a chosen one. Held inside
 * the ink with a large radius and its own shadow, the same white reads as a
 * slab laid on the page: it is the brightest thing here, which is right for the
 * one section that explains what the product does.
 *
 * Its palette is a separate light ramp (`--pb-slab-*`), not the ink ramp
 * inverted. Greys tuned to read on black go chalky on white, and the text here
 * is graphite rather than the page's bone.
 */

const ICONS: Record<Feature['icon'], LucideIcon> = {
  Camera,
  FileCheck2,
  Gauge,
  BadgeCheck,
  MessagesSquare,
  LayoutDashboard,
};

const RISE = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0 },
};

const RISE_TIMING = { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const };

/**
 * Tracks `line` out until it measures exactly as wide as `target`.
 *
 * Letter-spacing rather than a transform: `scaleX` would stretch the letterforms
 * themselves, which is the difference between type set wide and type squashed.
 * The trailing space CSS adds after the final character is pulled back with a
 * negative margin, or the line sits one gap left of the word under it.
 *
 * Re-measured on resize and once webfonts have loaded, since both change the
 * natural width underneath us.
 */
function useFitToWidth(
  line: React.RefObject<HTMLElement | null>,
  target: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const lineEl = line.current;
    const targetEl = target.current;
    if (!lineEl || !targetEl) return;

    function fit() {
      if (!lineEl || !targetEl) return;
      lineEl.style.letterSpacing = '0px';
      lineEl.style.marginRight = '0px';
      const gaps = Math.max(1, (lineEl.textContent ?? '').trim().length - 1);
      const extra = (targetEl.getBoundingClientRect().width - lineEl.getBoundingClientRect().width) / gaps;
      lineEl.style.letterSpacing = `${extra}px`;
      lineEl.style.marginRight = `${-extra}px`;
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(targetEl);
    void document.fonts?.ready.then(fit);

    return () => observer.disconnect();
  }, [line, target]);
}

export function AboutCrem() {
  const topRef = useRef<HTMLSpanElement>(null);
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  useFitToWidth(topRef, wordmarkRef);

  return (
    <section className="bg-[color:var(--pb-film)] px-4 py-16 sm:px-6 md:px-10 md:py-24">
      <div className="mx-auto w-full max-w-[84rem] overflow-hidden rounded-[28px] bg-[linear-gradient(160deg,var(--pb-slab-top)_0%,#F1F3F5_46%,var(--pb-slab-bottom)_100%)] px-6 py-16 shadow-[0_40px_100px_rgba(0,0,0,0.5)] sm:px-10 md:rounded-[40px] md:px-14 md:py-24">
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-100px' }}
          transition={{ staggerChildren: 0.12 }}
          className="grid gap-8"
        >
          {/* The paragraph sits BESIDE the title, bottom-aligned to the
              wordmark's baseline, and the one-line statement takes the row
              under the rule on its own. An earlier arrangement put the
              statement here instead, which set two headings of different sizes
              on one line — that reads as a mistake rather than a hierarchy,
              where body copy next to a display word reads as an answer to it. */}
          <div className="grid items-end gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16">
          {/* Two lines, not one: "What is" sets the question at reading size and
              "CREM" answers it at display size, which is the only word on this
              slab worth setting big. The wordmark line is filled with a
              graphite-to-silver gradient rather than flat ink — on a white
              surface a solid black word this large goes heavy and flat, where
              the ramp gives it the same lit-metal quality as the page's buttons
              and the selected category tile. */}
          {/* "What is" is tracked out to the exact width of "CREM" below it, by
              measurement — see `useFitToWidth`. CSS justification was the
              obvious try and it is wrong: `text-align-last: justify` spreads
              the WORD space, which drops "What" and "is" at opposite ends with
              a canyon between them. Stretching the letters is what makes the
              two lines read as one block. */}
          <motion.h2 variants={RISE} transition={RISE_TIMING} className="w-fit leading-[0.86]">
            <span
              ref={topRef}
              className="block whitespace-nowrap text-[26px] font-medium text-[color:var(--pb-slab-body)] sm:text-[34px] lg:text-[42px]"
            >
              What is
            </span>
            <span
              ref={wordmarkRef}
              className="mt-1 block bg-[linear-gradient(118deg,#0F1216_0%,#2C323A_28%,#6E757F_62%,#B4BAC2_100%)] bg-clip-text pb-[0.06em] text-[76px] font-semibold tracking-[-0.05em] text-transparent sm:text-[112px] lg:text-[150px]"
            >
              CREM
            </span>
          </motion.h2>

            <motion.p
              variants={RISE}
              transition={RISE_TIMING}
              // Flush to the slab's right edge rather than starting where the
              // wordmark ends: the two blocks then hold opposite corners of the
              // row, which is a composition, where a paragraph trailing a few
              // centimetres behind the M just looks like it fell short.
              // Left-aligned inside that block — ragged-left body copy is
              // harder to read, and nothing here is worth that trade.
              className="max-w-[46ch] text-[16px] leading-[1.7] text-[color:var(--pb-slab-body)] md:text-[17px] lg:justify-self-end lg:pb-4"
            >
              {ABOUT_CREM}
            </motion.p>
          </div>

          <motion.p
            variants={RISE}
            transition={RISE_TIMING}
            className="text-balance border-t border-[color:var(--pb-slab-line)] pt-8 text-[22px] font-medium leading-[1.25] tracking-[-0.02em] text-[color:var(--pb-slab-ink)] md:text-[26px]"
          >
            We go to the site, then we publish.
          </motion.p>
        </motion.div>

        <motion.ul
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-80px' }}
          transition={{ staggerChildren: 0.07 }}
          className="mt-16 grid gap-4 sm:grid-cols-2 lg:mt-20 lg:grid-cols-3"
        >
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} feature={feature} />
          ))}
        </motion.ul>
      </div>
    </section>
  );
}

/**
 * One card.
 *
 * Structure, top to bottom: the icon in a dark tile, an audience chip, the
 * title, the body. Nothing else — a hover arrow sat in the top-right corner for
 * one revision and was cut: these cards do not open anything, and an affordance
 * that promises navigation it cannot deliver is worse than no affordance.
 *
 * The chip replaced a bare line of mono type. A pill with a hairline round it
 * reads as a tag — a category the card belongs to — where loose uppercase type
 * above a heading reads as an eyebrow, which is a different claim about what
 * that text is for.
 *
 * White falling to light grey, because six flat-white cards on a near-white
 * slab need borders to exist at all and the section becomes a wireframe; the
 * shaded base gives each card something to sit on. Hover flattens it to plain
 * white and lifts it, which on an all-light palette is the strongest "picked
 * up" available without changing hue. Darker treatments — cement, mid grey,
 * near-black — were tried and rejected on the way here.
 */
function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = ICONS[feature.icon];

  return (
    <motion.li
      variants={RISE}
      transition={RISE_TIMING}
      className={cn(
        'group relative overflow-hidden rounded-[22px] border border-[rgba(20,23,28,0.09)] p-7',
        'bg-[linear-gradient(160deg,#FFFFFF_0%,#F7F8FA_45%,#E7EAEE_100%)]',
        'shadow-[0_2px_8px_rgba(20,23,28,0.06)]',
        'transition-[background,box-shadow,transform,border-color] duration-300 ease-out',
        'hover:-translate-y-1 hover:border-[rgba(20,23,28,0.04)]',
        'hover:bg-[linear-gradient(160deg,#FFFFFF_0%,#FFFFFF_100%)]',
        'hover:shadow-[0_22px_48px_rgba(20,23,28,0.16)]',
        'motion-reduce:transition-colors motion-reduce:hover:translate-y-0',
      )}
    >
      {/* A wash that fades in from the top-left on hover, so the lift has light
          behind it rather than being a shadow change alone. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(20,23,28,0.06),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
      />

      <span
        className={cn(
          'relative flex h-12 w-12 items-center justify-center rounded-[15px] text-white',
          'bg-[linear-gradient(145deg,#2A3038_0%,#14171C_100%)]',
          'shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_18px_rgba(20,23,28,0.28)]',
          'transition-transform duration-300 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:rotate-0',
        )}
      >
        <Icon size={19} strokeWidth={1.6} />
      </span>

      <span className="relative mt-6 inline-flex items-center rounded-full border border-[rgba(20,23,28,0.12)] bg-white/70 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[color:var(--pb-slab-faint)]">
        {feature.audience}
      </span>

      <h3 className="relative mt-3.5 text-[18px] font-semibold leading-snug tracking-[-0.015em] text-[color:var(--pb-slab-ink)]">
        {feature.title}
      </h3>
      <p className="relative mt-2.5 text-[14px] leading-[1.65] text-[color:var(--pb-slab-body)]">
        {feature.body}
      </p>
    </motion.li>
  );
}
