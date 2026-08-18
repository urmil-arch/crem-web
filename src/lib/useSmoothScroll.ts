import { useCallback, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/**
 * Momentum scrolling for the page that mounts this hook, and only for that
 * page. Lenis intercepts the wheel and eases the scroll position toward its
 * target instead of jumping to it.
 *
 * Deliberately a hook rather than something started once in `main.tsx`: this
 * changes how every scroll in the app feels, and the data-dense surfaces
 * (admin tables, the builder dashboard, long forms) are worse for it — you
 * want a table to stop where you let go. So it is opt-in per page.
 *
 * It also honours `prefers-reduced-motion`. Hijacked scrolling is a common
 * trigger for motion sickness, and native scrolling is the correct fallback.
 *
 * `lenis.css` sets `html.lenis` sizing rules; Lenis adds and removes that class
 * itself, so importing the stylesheet globally has no effect on other pages.
 */
/**
 * `paused` freezes the momentum scroll where it is — for a modal dialog, which
 * otherwise scrolls the page behind it: Lenis binds the wheel at the document
 * level, so the events never reach a scroll container the overlay could own.
 * Callers should also stop *native* scrolling (there is no Lenis instance under
 * `prefers-reduced-motion`, see below); `PreBookingDialog` does both.
 */
/**
 * Returns a `scrollTo(selector)` for in-page links. It goes through Lenis when
 * Lenis is running, because a native `scrollIntoView` fights the raf loop that
 * is also driving the scroll position; it falls back to the native call under
 * `prefers-reduced-motion`, where there is no Lenis instance to use.
 */
export function useSmoothScroll({ paused = false }: { paused?: boolean } = {}) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      duration: 1.1,
      // Standard ease-out exponential — long tail, no bounce at the end.
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 1.6,
    });

    lenisRef.current = lenis;

    let frame = requestAnimationFrame(function raf(time: number) {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    });

    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Separate effect so toggling `paused` never tears down and rebuilds the
  // instance — that would drop the scroll position mid-gesture.
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (paused) lenis.stop();
    else lenis.start();
  }, [paused]);

  return useCallback((selector: string) => {
    // Next frame, not now: a caller that closes an overlay in the same handler
    // has only *queued* that state change, so the overlay's scroll lock
    // (`documentElement.style.overflow = 'hidden'`, released in an effect
    // cleanup) is still on and a scroll issued here would go nowhere. `force`
    // covers the same ordering for Lenis, which is stopped while paused.
    requestAnimationFrame(() => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(selector, { offset: -16, force: true });
        return;
      }
      document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);
}
