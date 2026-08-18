import { motion } from 'framer-motion';
import { SitePlanBackdrop } from './SitePlanBackdrop';
import { WaitlistForm } from './WaitlistForm';
import { TAGLINE } from '../../pages/public/prebookingContent';

/**
 * The fold: the claim on the left, the wait-list form on glass to the right,
 * both standing on a live site plan (`SitePlanBackdrop`).
 *
 * The film used to be the background here and now sits whole at the foot of the
 * page (`FilmShowcase`) — a cropped loop behind the copy was competing with it,
 * and the plan says the same thing in the page's own language: the drawing a
 * project exists as before it exists as a building, being surveyed.
 *
 * Everything the brief asks a visitor to do is in the first screen — read the
 * claim, pick a category, leave a number. Adding a "scroll to the form" button
 * here would mean the layout had failed.
 *
 * Content is bottom-aligned rather than centred, which leaves the upper half of
 * the plan open — the drawing needs somewhere to be seen.
 *
 * DOM order is the phone's order — claim, then the card, then the supporting
 * detail. On a phone everything below the claim is a scroll the visitor may not
 * make, and the card is the whole point of the page. At `lg` the three blocks
 * are placed explicitly, so the desktop composition is unchanged: claim and
 * detail stacked down the left, card standing in the right column across both
 * rows.
 *
 * The section carries `id="home-hero"`, which switches `SiteNavbar` into its
 * transparent white-type state — correct over a dark fold, and the reason that
 * branch exists at all.
 */

const RISE = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0 },
};

const RISE_TIMING = { duration: 0.85, ease: [0.22, 1, 0.36, 1] as const };

/**
 * The fold's one statement of substance, and a real sequence rather than three
 * loose facts — a listing is visited, then its paperwork is read against the
 * filings, then a score is published. That order is why they sit on a rail with
 * a marker each: the structure is saying "this happens in this order", which is
 * true, instead of decorating three unrelated boasts.
 */
const STEPS = [
  { label: 'First', value: 'A physical site visit', detail: 'Photographed and dated' },
  { label: 'Then', value: 'RERA and approvals', detail: 'Read, not summarised' },
  { label: 'Published', value: 'A trust score', detail: 'With its reasoning shown' },
];

export function PreBookHero() {
  return (
    <section
      id="home-hero"
      className="relative flex min-h-[100svh] flex-col overflow-hidden bg-[color:var(--pb-film)]"
    >
      <SitePlanBackdrop />

      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.13, delayChildren: 0.25 }}
        className="relative z-10 mx-auto grid w-full max-w-[80rem] flex-1 content-end gap-9 px-6 pb-12 pt-28 sm:pb-14 md:px-10 md:pb-16 md:pt-36 lg:grid-cols-[1.05fr_26rem] lg:grid-rows-[auto_auto] lg:items-end lg:gap-x-16 lg:gap-y-10 lg:pb-20"
      >
        <div className="lg:col-start-1 lg:row-start-1">
          <motion.span
            variants={RISE}
            transition={RISE_TIMING}
            className="inline-flex items-center gap-2.5 font-mono text-[10.5px] uppercase tracking-[0.22em] text-[color:var(--pb-ash)]"
          >
            <span className="h-[5px] w-[5px] rounded-full bg-[color:var(--pb-bone)]" />
            Pre-launch · Founding cohort
          </motion.span>

          <motion.h1
            variants={RISE}
            transition={RISE_TIMING}
            className="mt-5 max-w-[16ch] text-balance text-[38px] font-semibold leading-[1.0] tracking-[-0.035em] text-[color:var(--pb-bone)] sm:mt-7 sm:text-[54px] md:text-[72px] lg:text-[80px]"
          >
            Pre-book now &amp; join the wait list
          </motion.h1>

          {/* The brief's supporting statement, directly under the claim and set
              larger than the paragraph beneath it — it is the second thing read
              on the page, so it takes the second-largest type. Placeholder copy
              until the client sends the final line. */}
          <motion.p
            variants={RISE}
            transition={RISE_TIMING}
            className="mt-4 max-w-[24ch] text-balance text-[19px] font-medium leading-[1.3] tracking-[-0.015em] text-[color:var(--pb-bone)] sm:mt-6 sm:text-[24px] md:text-[28px] lg:text-[32px]"
          >
            {TAGLINE}
          </motion.p>
        </div>

        <motion.div
          variants={RISE}
          transition={RISE_TIMING}
          className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <WaitlistForm framed />
        </motion.div>

        <div className="lg:col-start-1 lg:row-start-2">
          <motion.p
            variants={RISE}
            transition={RISE_TIMING}
            className="max-w-[40ch] text-[14.5px] leading-[1.6] text-[color:var(--pb-ash)] md:text-[16px]"
          >
            Builders reserve a launch slot. Buyers get first access to projects we have
            physically visited and checked. Both take a minute and cost nothing today.
          </motion.p>

          <motion.dl
            variants={RISE}
            transition={RISE_TIMING}
            className="relative mt-7 grid max-w-[46rem] gap-5 sm:mt-10 sm:grid-cols-3 sm:gap-6"
          >
            {/* The rail. Drawn once behind all three markers rather than as a
                border on each cell, so it reads as one line running through the
                sequence instead of three boxes that happen to touch. It stops at
                the last marker — a line continuing past the final step would
                promise a fourth. */}
            <span
              aria-hidden
              className="pointer-events-none absolute left-[3px] top-[3px] hidden h-px w-[calc(66.6%+2px)] bg-gradient-to-r from-[color:var(--pb-line-strong)] to-[color:var(--pb-line)] sm:block"
            />

            {STEPS.map((step) => (
              <div key={step.label} className="relative sm:pt-7">
                <span
                  aria-hidden
                  className="absolute left-0 top-0 hidden h-[7px] w-[7px] rounded-full bg-[color:var(--pb-bone)] sm:block"
                />
                <dt className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[color:var(--pb-ash-dim)]">
                  {step.label}
                </dt>
                <dd className="mt-2">
                  <span className="block text-[15px] font-medium leading-snug text-[color:var(--pb-bone)]">
                    {step.value}
                  </span>
                  <span className="mt-1 block text-[12.5px] leading-snug text-[color:var(--pb-ash)]">
                    {step.detail}
                  </span>
                </dd>
              </div>
            ))}
          </motion.dl>
        </div>
      </motion.div>
    </section>
  );
}
