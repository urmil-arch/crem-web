import { useState } from 'react';
import { useSmoothScroll } from '../../lib/useSmoothScroll';
import { PreBookHero } from '../../components/prebooking/PreBookHero';
import { AboutCrem } from '../../components/prebooking/AboutCrem';
import { FilmShowcase } from '../../components/prebooking/FilmShowcase';
import { WaitlistDialog } from '../../components/prebooking/WaitlistDialog';
import { PreBookFooter } from '../../components/prebooking/PreBookFooter';
import { Grain } from '../../components/prebooking/Grain';

/**
 * The pre-booking landing page, served at `/` and at `/buyer` (see
 * `routes.tsx`). Builders and buyers join the wait list here before the
 * catalogue opens.
 *
 * Not to be confused with `components/project/PreBookModal.tsx`, which is the
 * buyer-side flow for reserving a *unit* in a listed project. Different actor,
 * different thing reserved.
 *
 * Built to the "Cinema" direction, chosen 2026-08-17 from ten grey mock-ups.
 * The film does two jobs on the page and they are deliberately different: it is
 * atmosphere behind the fold (cropped to the viewport, under the claim and the
 * wait-list card), and it is the whole uncropped frame at full width in
 * `FilmShowcase` near the foot, where the closing action sits under it.
 *
 * The wait-list form also appears twice, as one component in two shapes: framed
 * as the card in the fold, and unframed inside `WaitlistDialog`, which the two
 * gradient CTAs and the footer open. Both write to the same (endpoint-less)
 * seam, so there is one form to wire up when the backend grows one.
 *
 * The route carries `handle: { full: true }` (see `routes.tsx`), so
 * `PublicLayout` gives this page no gutters and no top offset — every section
 * below owns its own container and its own spacing under the fixed navbar.
 */
export function PreBooking() {
  const [joinOpen, setJoinOpen] = useState(false);
  // Scoped to this page — see the hook for why it is not started app-wide.
  // `paused` freezes the momentum scroll while the dialog is open; without it
  // the wheel scrolls the page behind it, because Lenis binds the wheel at the
  // document level.
  useSmoothScroll({ paused: joinOpen });

  const openJoin = () => setJoinOpen(true);

  return (
    // `font-editorial` (Instrument Sans) — the app's own family, one family for
    // the whole page. Weight and size carry the hierarchy; only the small
    // instrument labels switch to `font-mono`.
    <div className="bg-[color:var(--pb-film)] font-editorial">
      <Grain />
      <PreBookHero />
      <AboutCrem />
      <FilmShowcase onJoin={openJoin} />
      <PreBookFooter onJoin={openJoin} />

      <WaitlistDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </div>
  );
}
