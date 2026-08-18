import { motion } from 'framer-motion';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { GradientText } from '../components/prebooking/GradientText';
import { PillButton } from '../components/prebooking/PillButton';

/**
 * The app's single error surface, replacing react-router's built-in developer
 * fallback ("Hey developer, you can provide a way better UX than this...").
 *
 * Two jobs, one component, because a visitor cannot tell the difference and
 * needs the same way out of both:
 *
 *   404    an unmatched URL — reached through the catch-all route in
 *          `routes.tsx`, and through a thrown 404 response from a loader
 *   crash  anything a page threw while rendering — reached through the root
 *          route's `errorElement`
 *
 * Rendered standalone rather than inside `PublicLayout`: a crash inside a
 * layout cannot be trusted to render that layout's own chrome, so this page
 * owns its full screen and carries its own way back to the home page.
 *
 * Styled to match the home page (`pages/public/PreBooking.tsx`) — the
 * `font-editorial` stack, the `prebook-*` palette, `GradientText` headings and
 * `PillButton` actions — so an error looks like part of the product rather
 * than a hole in it.
 */

const RISE = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0 },
};

const RISE_TIMING = { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const };

interface ErrorCopy {
  status: string;
  eyebrow: string;
  title: string;
  body: string;
}

const NOT_FOUND: ErrorCopy = {
  status: '404',
  eyebrow: 'Page not found',
  title: 'This page has gone off the plan.',
  body: 'The link you followed is either out of date or was never here. Everything CREM has published is still one step away.',
};

const CRASH: ErrorCopy = {
  status: '500',
  eyebrow: 'Something went wrong',
  title: 'This page could not be loaded.',
  body: 'The error is on our side, not yours. Try again in a moment — if it keeps happening, our team is already better off knowing which page you were on.',
};

function copyFor(error: unknown): ErrorCopy {
  // No error at all means this rendered as the catch-all route's element
  // rather than as the boundary — an unmatched URL, which is a 404.
  if (error === undefined || error === null) {
    return NOT_FOUND;
  }
  if (isRouteErrorResponse(error)) {
    return error.status === 404 ? NOT_FOUND : { ...CRASH, status: String(error.status) };
  }
  return CRASH;
}

/**
 * The message and stack to show a developer. Never rendered in production —
 * see the `import.meta.env.DEV` guard at the call site — because a stack trace
 * names internal files and shapes to anyone who can reach a broken page.
 */
function developerDetail(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    return `${error.status} ${error.statusText}\n${typeof error.data === 'string' ? error.data : JSON.stringify(error.data, null, 2)}`;
  }
  if (error instanceof Error) {
    return error.stack ?? `${error.name}: ${error.message}`;
  }
  return String(error);
}

export function ErrorScreen() {
  const error = useRouteError();
  const { status, eyebrow, title, body } = copyFor(error);

  return (
    <div className="relative min-h-screen overflow-hidden bg-white font-editorial">
      {/* A single soft bloom behind the figure, the same ambient treatment the
          home page's pills use. Decorative only. */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[38rem] w-[38rem] -translate-x-1/2 -translate-y-1/3 rounded-full bg-gradient-to-br from-prebook-azure/25 via-prebook-blue/10 to-transparent blur-3xl"
      />

      <motion.main
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.09, delayChildren: 0.04 }}
        className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-24 text-center md:px-10"
      >
        <motion.p
          variants={RISE}
          transition={RISE_TIMING}
          className="text-sm font-semibold uppercase tracking-[0.14em] text-prebook-label"
        >
          {eyebrow}
        </motion.p>

        <motion.p
          variants={RISE}
          transition={RISE_TIMING}
          className="mt-6 text-[104px] leading-none font-medium tracking-display sm:text-[136px] md:text-[160px]"
        >
          <GradientText>{status}</GradientText>
        </motion.p>

        {/* `text-balance`: both headings run to two lines at this width and
            break with a single orphaned word on the second ("...off the /
            plan."), which reads as a mistake beside the home page's own even
            display headings. `text-wrap` is inherited, so the `GradientText`
            span inside picks it up. */}
        <motion.h1
          variants={RISE}
          transition={RISE_TIMING}
          className="mt-4 text-balance text-[32px] leading-[1.1] font-medium tracking-display sm:text-[42px] md:text-[52px]"
        >
          <GradientText>{title}</GradientText>
        </motion.h1>

        <motion.p
          variants={RISE}
          transition={RISE_TIMING}
          className="mt-7 max-w-xl text-base leading-relaxed text-prebook-body md:text-lg"
        >
          {body}
        </motion.p>

        <motion.div
          variants={RISE}
          transition={RISE_TIMING}
          className="mt-11 flex flex-col items-center gap-4 sm:flex-row"
        >
          <PillButton to="/" variant="solid" className="px-12">
            Back to home
          </PillButton>
          {/* A full reload rather than a re-render: the boundary has already
              caught this render once, so remounting the same tree from the
              same state would most likely throw again. */}
          <PillButton onClick={() => window.location.reload()} variant="light" tone="mono">
            Try again
          </PillButton>
        </motion.div>

        {import.meta.env.DEV && (
          <motion.details
            variants={RISE}
            transition={RISE_TIMING}
            className="mt-14 w-full max-w-2xl rounded-2xl border border-prebook-border bg-prebook-card px-6 py-4 text-left"
          >
            <summary className="cursor-pointer text-sm font-medium text-prebook-ink-soft">
              Error detail (development only)
            </summary>
            <pre className="mt-4 max-h-72 overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-prebook-body">
              {developerDetail(error)}
            </pre>
          </motion.details>
        )}
      </motion.main>
    </div>
  );
}
