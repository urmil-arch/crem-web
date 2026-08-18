import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { GradientCta } from './GradientCta';
import { cn } from '../../lib/utils';

/**
 * The closing section: the intro film shown whole, with the page's one loud
 * action under it.
 *
 * The fold uses the same file as atmosphere — cropped to the viewport, behind
 * the claim. This is the other job: the band is the film's own 16:9 at 75% of
 * the viewport, so what plays here is what was shot. The source is 848x480 (1.767)
 * against 16:9 (1.778), so `object-cover` trims about half a percent; the frame
 * is effectively whole without the letterbox bars `object-contain` would leave.
 * On a phone the band goes 16:10, which is the most height a 390px-wide screen
 * can give it before the film becomes a strip.
 *
 * It plays only while it is on screen. An `IntersectionObserver` starts it on
 * entry and pauses on exit — this is the second video element on the page, and
 * two decoding at once for no reason is a laptop fan and a battery. Sound is
 * off until asked for, and asking for it here mutes nothing else: the fold's
 * player is a separate element with its own state, so a visitor who turns this
 * one on hears one film, not two.
 *
 * Under `prefers-reduced-motion` the poster stands in and nothing plays until
 * the sound button is pressed.
 */

const REDUCED_MOTION =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function FilmShowcase({ onJoin }: { onJoin: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || REDUCED_MOTION) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // `play()` rejects when a browser has not granted autoplay yet. That
          // is a normal outcome, not an error worth surfacing — the poster
          // stays up and the sound button is still there to start it by hand.
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    setMuted(next);
    if (!next && video.paused) void video.play();
  }

  return (
    <section className="relative bg-[color:var(--pb-film-soft)] pb-16 pt-20 md:pb-24 md:pt-28">
      <div className="mx-auto mb-10 w-full max-w-[80rem] px-6 md:mb-12 md:px-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[color:var(--pb-ash)]">
          The film · 27 seconds
        </p>
        <h2 className="mt-4 max-w-[20ch] text-balance text-[30px] font-semibold leading-[1.08] tracking-[-0.03em] text-[color:var(--pb-bone)] md:text-[44px]">
          What a verified listing actually means.
        </h2>
      </div>

      {/* Held at 75% of the viewport rather than run edge to edge: the band is
          the biggest object on the page either way, and inset it reads as a
          plate placed on the page instead of a hole cut through it — the ink
          margin either side is what makes it look deliberate. Wider on small
          screens, where 75% would leave the film a strip. */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto aspect-[16/10] w-[92%] overflow-hidden rounded-2xl border border-[color:var(--pb-line)] bg-black shadow-[0_40px_100px_rgba(0,0,0,0.55)] sm:aspect-[16/9] sm:w-[84%] lg:w-[75%]"
      >
        <video
          ref={videoRef}
          src="/crem-intro.mp4"
          poster="/crem-intro-poster.jpg"
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="The CREM intro film"
          className="absolute inset-0 h-full w-full object-cover grayscale"
        />

        {/* Only enough veil to seat the controls and let the band resolve into
            the page at top and bottom — the point of this section is that you
            can see the film, so the scrim stays out of the middle of it. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,14,17,0.5)_0%,transparent_22%,transparent_74%,rgba(12,14,17,0.75)_100%)]"
        />

        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'Play the film with sound' : 'Mute the film'}
          className={cn(
            'absolute bottom-5 right-5 z-10 inline-flex items-center gap-2.5 rounded-full md:bottom-7 md:right-8',
            'border border-[color:var(--pb-glass-edge)] bg-[color:var(--pb-glass)] px-4 py-2.5 backdrop-blur-md',
            'font-mono text-[10px] uppercase tracking-[0.18em] text-[color:var(--pb-bone)] transition-colors',
            'hover:bg-[color:var(--pb-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--pb-bone)]',
          )}
        >
          {muted ? <VolumeX size={14} strokeWidth={1.75} /> : <Volume2 size={14} strokeWidth={1.75} />}
          {muted ? 'Sound on' : 'Sound off'}
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto mt-12 w-full max-w-[80rem] px-6 text-center md:mt-14 md:px-10"
      >
        <GradientCta onClick={onJoin}>Join the wait list now</GradientCta>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[color:var(--pb-ash)]">
          No payment now · Builders and buyers both welcome
        </p>
      </motion.div>
    </section>
  );
}
