import { api } from '../lib/api';
import { getAccessToken, getRole } from '../lib/session';
import type { ApiProject, PropertyType, ConstructionStatus } from './projectsApi';

/**
 * Behavioural signals the server cannot observe for itself — what a buyer saw and skipped,
 * how long they stayed, and what they explicitly rejected.
 *
 * Views, favorites, inquiries and ratings are deliberately absent: those are recorded
 * backend-side where they happen, so the signals that carry the most weight in ranking are
 * also the ones this file cannot fabricate.
 *
 * Everything here is fire-and-forget. Losing a batch costs a rounding error in one buyer's
 * recommendations, and no failure in this file may ever surface to a buyer who was only
 * trying to browse.
 */

export type ActivityType =
  | 'VIEW_LONG'
  | 'GALLERY'
  | 'VIDEO'
  | 'BROCHURE'
  | 'SEARCH'
  | 'FILTER_APPLY'
  | 'CARD_IMPRESSION'
  | 'CARD_CLICK'
  | 'DISMISS'
  | 'COMPARE'
  | 'SHARE';

/**
 * What the buyer acted on. For a listing event these are the listing's attributes; for
 * `SEARCH` and `FILTER_APPLY` they are what the buyer asked for. The backend rolls both up
 * identically, and should — filtering for a 3BHK in Pune and opening a 3BHK in Pune express
 * the same preference.
 */
export interface ActivityContext {
  city?: string | null;
  locality?: string | null;
  propertyType?: PropertyType | null;
  bhk?: number[] | null;
  priceMin?: number | null;
  priceMax?: number | null;
  companyId?: string | null;
  constructionStatus?: ConstructionStatus | null;
  amenities?: string[] | null;
  /** Which surface produced this, e.g. `home_recommended` — separates CTR by placement. */
  source?: string | null;
  dwellMs?: number | null;
  /**
   * Which slot of a recommendation strip this card sat in, 0-based, straight off
   * `RecommendedProject.rank`. Only meaningful on `CARD_IMPRESSION` / `CARD_CLICK` / `DISMISS`.
   *
   * Without it the dashboard's click-through rate is dominated by position — the first slot
   * out-clicks the rest for being first — and a weight change cannot be distinguished from a
   * reordering. Comparing CTR *within* a slot is the only comparison that measures the ranking.
   */
  rank?: number | null;
  /** Whether this card was an exploration pick. Kept out of headline CTR, not out of the ledger. */
  exploration?: boolean | null;
}

export interface ActivityEvent {
  type: ActivityType;
  projectId?: string | null;
  context?: ActivityContext;
  occurredAt?: string;
}

/**
 * A listing's attributes, in the shape the ledger stores.
 *
 * One helper rather than the copy in every caller it replaced: these fields are what the
 * server's rollup keys its affinity maps on, so a caller that quietly omits one — `amenities`,
 * say — does not fail, it just stops teaching the recommender anything about that facet. That
 * is the kind of bug nobody finds by looking at it.
 */
export function projectContext(
  project: ApiProject,
  source: string,
  extra: Partial<ActivityContext> = {},
): ActivityContext {
  return {
    city: project.city,
    locality: project.locality,
    propertyType: project.propertyType,
    bhk: project.bhk,
    priceMin: project.price?.min ?? null,
    priceMax: project.price?.max ?? null,
    companyId: project.companyId,
    constructionStatus: project.constructionStatus,
    amenities: project.amenities,
    source,
    ...extra,
  };
}

/** Matches the server's per-request cap; a longer buffer is split across flushes. */
const MAX_BATCH = 100;

/** Long enough that scrolling a page produces one request, short enough to survive a tab close. */
const FLUSH_DELAY_MS = 5000;

let buffer: ActivityEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function isTrackable(): boolean {
  return getAccessToken() !== null && getRole() === 'buyer';
}

/**
 * Queues one signal. Timestamped here rather than on arrival so that events batched across a
 * few seconds still land in the order they happened.
 */
export function track(type: ActivityType, projectId?: string | null, context?: ActivityContext): void {
  if (!isTrackable()) return;

  buffer.push({ type, projectId: projectId ?? null, context, occurredAt: new Date().toISOString() });
  if (buffer.length >= MAX_BATCH) {
    void flush();
    return;
  }
  if (timer === null) {
    timer = setTimeout(() => void flush(), FLUSH_DELAY_MS);
  }
}

/**
 * Drains the buffer. Cleared before the request rather than after, so a failure drops that
 * batch instead of retrying it forever — these are disposable by nature, and a stuck buffer
 * would replay stale events on every subsequent flush.
 */
export async function flush(): Promise<void> {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (buffer.length === 0 || !isTrackable()) {
    buffer = [];
    return;
  }

  const events = buffer;
  buffer = [];
  try {
    await api.post<void>('/buyers/me/activity', { events });
  } catch {
    // Intentionally silent. See the file note.
  }
}

/**
 * Flushes whatever is still buffered when the page goes away.
 *
 * Uses `fetch` with `keepalive` rather than `navigator.sendBeacon`: a beacon cannot set
 * request headers, and the gateway authenticates on `Authorization` alone, so every beacon
 * would 401 and lose exactly the events this exists to save. `keepalive` outlives the
 * document the same way and keeps the header.
 *
 * `pagehide` rather than `unload`, because Safari and any bfcache-restored page never fire
 * the latter — a tab close would otherwise discard the session's last few dismissals.
 *
 * Call once, at app start.
 */
export function installActivityFlush(): () => void {
  const onHide = () => {
    if (buffer.length === 0 || !isTrackable()) return;
    const events = buffer;
    buffer = [];

    const base = import.meta.env.VITE_API_BASE_URL ?? `http://${window.location.hostname}:6010/api/v1`;
    void fetch(`${base}/buyers/me/activity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getAccessToken()}`,
      },
      body: JSON.stringify({ events }),
      // Browsers cap keepalive bodies at 64KB. A full MAX_BATCH of impressions is well
      // under that; the periodic flush is what keeps it that way.
      keepalive: true,
    }).catch(() => {});
  };

  window.addEventListener('pagehide', onHide);
  return () => window.removeEventListener('pagehide', onHide);
}
