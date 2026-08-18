import { api, apiFetchPaginated, type Pagination } from '../lib/api';
import type { Range, ListingStatus } from './projectsApi';

/**
 * Favorites — a buyer's bookmarked listings.
 *
 * Its own service rather than folded into projectsApi: a favorite is a buyer-owned fact about
 * a project, enriched with that project's *current* data at read time, never a snapshot frozen
 * at save time — price and status always reflect what the catalogue shows right now.
 *
 * `available: false` means the favorited project no longer resolves (e.g. removed) — every
 * other field is then absent, and the row is still listed so the buyer can un-favorite it.
 */

export interface ApiFavorite {
  _id: string;
  available: boolean;
  slug?: string | null;
  name?: string | null;
  locality?: string | null;
  city?: string | null;
  imageUrl?: string | null;
  price?: Range | null;
  bhk?: number[] | null;
  listingStatus?: ListingStatus | null;
  savedAt: string;
}

export function listMyFavorites(
  query: { page?: number; limit?: number } = {},
): Promise<{ data: ApiFavorite[]; pagination: Pagination }> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null) params.set(k, String(v));
  });
  return apiFetchPaginated<ApiFavorite>(`/favorites/my?${params}`);
}

/** Plain list of favorited project ids — hydrates the heart icon's filled/outline state. */
export const listMyFavoriteIds = () => api.get<string[]>('/favorites/my/ids');

export const addFavorite = (projectId: string) => api.post<void>(`/favorites/${projectId}`);

export const removeFavorite = (projectId: string) => api.delete<void>(`/favorites/${projectId}`);
