import { api } from '../lib/api';
import type { ApiProject } from './projectsApi';

/**
 * Ranked listings blended into the top of the catalogue.
 *
 * One endpoint for both signed-in and anonymous visitors, deliberately — the backend degrades
 * to a quality-and-popularity ranking when it has no profile to work with, so there is nothing
 * for the client to branch on to *fetch*. What the client must branch on is what it then
 * *claims*: see `personalized`.
 */

export interface RecommendedProject {
  project: ApiProject;
  /**
   * Why this listing was picked, derived server-side from the score components that actually
   * fired. Rendered as-is: a "picked for you" strip that cannot say why reads as an ad slot.
   */
  matchReasons: string[];
  /** The ranking score. Exposed for tuning; not something the UI should show a buyer. */
  score: number;
  /** 0-based slot in the slate as served. Echoed back on the impression and click. */
  rank: number;
  /** Filled by exploration rather than by score — measured separately, never labelled differently. */
  exploration: boolean;
  /**
   * Whether the ranking had a real profile behind it. A slate property, repeated per item.
   *
   * The UI must not say "picked for you" when this is false: with no profile the ordering is
   * quality, freshness and popularity, which is a good ordering and an honest "trending" claim,
   * but it is not personalization and a first-time visitor has been given no reason to believe
   * it is. See `RECOMMENDED_LABEL` in `pages/buyer/Projects.tsx`.
   */
  personalized: boolean;
}

export const getRecommended = (limit = 5) =>
  api.get<RecommendedProject[]>(`/projects/recommended?limit=${limit}`);
