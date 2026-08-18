import { useEffect, useRef } from 'react';
import { track, type ActivityContext } from '../services/activityApi';

/**
 * Fires one `CARD_IMPRESSION` when a card has genuinely been looked at.
 *
 * The point of tracking impressions is not to count renders — it is to make silence
 * meaningful. Without them, a listing shown twenty times and never clicked is indistinguishable
 * from one never shown, and the recommender can only ever learn from what a buyer likes.
 *
 * "Looked at" is therefore held to a real threshold: more than half the card visible for a
 * continuous second. A card that flicks past mid-scroll is not evidence of anything, and
 * counting it would make every strip's click-through rate look worse than it is.
 */

const VISIBLE_RATIO = 0.5;
const DWELL_MS = 1000;

export function useImpressionTracking(
  projectId: string | null | undefined,
  context: ActivityContext,
): (node: HTMLElement | null) => void {
  const nodeRef = useRef<HTMLElement | null>(null);
  // Once per mount. A buyer scrolling a strip up and down is one impression, not six —
  // otherwise a fidgety session would outweigh an attentive one.
  const firedRef = useRef(false);
  const contextRef = useRef(context);
  contextRef.current = context;

  useEffect(() => {
    const node = nodeRef.current;
    if (!node || !projectId || firedRef.current) return;

    let dwellTimer: ReturnType<typeof setTimeout> | null = null;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= VISIBLE_RATIO) {
          if (dwellTimer === null) {
            dwellTimer = setTimeout(() => {
              if (!firedRef.current) {
                firedRef.current = true;
                track('CARD_IMPRESSION', projectId, contextRef.current);
              }
              observer.disconnect();
            }, DWELL_MS);
          }
        } else if (dwellTimer !== null) {
          // Scrolled away before the second was up — it does not count, and a later pass
          // starts the clock again.
          clearTimeout(dwellTimer);
          dwellTimer = null;
        }
      },
      { threshold: [VISIBLE_RATIO] },
    );

    observer.observe(node);
    return () => {
      if (dwellTimer !== null) clearTimeout(dwellTimer);
      observer.disconnect();
    };
  }, [projectId]);

  return (node: HTMLElement | null) => {
    nodeRef.current = node;
  };
}
