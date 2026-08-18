import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Loader2, HeartOff } from 'lucide-react';
import { Reveal } from '../../components/Reveal';
import { FavoriteButton } from '../../components/FavoriteButton';
import { ApiError } from '../../lib/api';
import { formatRupeeRange } from '../../lib/format';
import { listMyFavorites, removeFavorite, type ApiFavorite } from '../../services/favoritesApi';

/**
 * A buyer's saved listings. Every row is enriched with the project's *current* data at read
 * time (see favoritesApi.ts) — `available: false` means the project no longer resolves, and is
 * still shown so the buyer can clear it out rather than have it silently vanish.
 */

const PLACEHOLDER =
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=70';

export function BuyerFavorites() {
  const [favorites, setFavorites] = useState<ApiFavorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError('');
      try {
        const { data } = await listMyFavorites({ limit: 60 });
        if (!cancelled) setFavorites(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load your favorites');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    return () => { cancelled = true; };
  }, []);

  function handleRemoved(projectId: string) {
    setFavorites((prev) => prev.filter((f) => f._id !== projectId));
  }

  /** The unavailable-row button has no live project to route through FavoriteButton, so it calls the API directly. */
  async function handleRemoveUnavailable(projectId: string) {
    setFavorites((prev) => prev.filter((f) => f._id !== projectId));
    try {
      await removeFavorite(projectId);
    } catch (err) {
      console.warn('Could not remove favorite', err);
    }
  }

  return (
    <div className="pt-6 pb-8">
      <Reveal className="mb-10">
        <h1 className="text-5xl font-bold tracking-tighter text-dark mb-3">
          <span className="text-label">|</span>Favorites
        </h1>
        <p className="text-sm text-secondary max-w-sm leading-relaxed">
          Listings you have saved. We will let you know if the price, availability or amenities change.
        </p>
      </Reveal>

      {error && (
        <div className="text-sm">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {!error && loading && (
        <div className="flex items-center gap-2 text-secondary text-sm py-10">
          <Loader2 size={16} className="animate-spin" /> Loading your favorites…
        </div>
      )}

      {!error && !loading && favorites.length === 0 && (
        <div className="py-16 text-center space-y-3">
          <HeartOff className="mx-auto text-label" size={28} />
          <p className="text-dark font-medium">You haven't saved any listings yet</p>
          <p className="text-secondary text-sm">Tap the heart on a listing to save it here.</p>
          <Link to="/projects" className="text-primary text-sm font-medium inline-block">
            Browse projects
          </Link>
        </div>
      )}

      {!error && favorites.length > 0 && (
        <Reveal delay={0.1}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {favorites.map((favorite) =>
              favorite.available ? (
                <Link
                  key={favorite._id}
                  to={`/projects/${favorite.slug ?? favorite._id}`}
                  className="group rounded-[24px] border border-black/[0.06] overflow-hidden block relative transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_rgba(0,0,0,0.1)]"
                >
                  <div
                    className="h-40 bg-cover bg-center"
                    style={{
                      backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.45)), url(${favorite.imageUrl ?? PLACEHOLDER})`,
                    }}
                  />
                  <FavoriteButton
                    projectId={favorite._id}
                    isFavorited
                    onToggle={(id, favorited) => { if (!favorited) handleRemoved(id); }}
                    className="absolute top-3 right-3"
                  />
                  {favorite.listingStatus && favorite.listingStatus !== 'ACTIVE' && (
                    <span className="absolute top-3 left-3 text-xs font-medium text-white bg-black/40 backdrop-blur-sm rounded-full px-3 py-1">
                      {favorite.listingStatus === 'SOLD_OUT' ? 'Sold Out' : 'Archived'}
                    </span>
                  )}
                  <div className="p-5">
                    <h3 className="font-semibold text-dark tracking-heading truncate">{favorite.name}</h3>
                    <p className="text-sm text-secondary flex items-center gap-1 mt-1">
                      <MapPin size={13} />
                      {favorite.locality}, {favorite.city}
                    </p>
                    <div className="mt-4 pt-4 border-t border-black/[0.06] flex items-center justify-between">
                      <span className="font-semibold text-dark">{formatRupeeRange(favorite.price)}</span>
                      <span className="text-xs text-secondary">
                        {favorite.bhk?.length ? `${favorite.bhk.join(', ')} BHK` : '—'}
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <div
                  key={favorite._id}
                  className="rounded-[24px] border border-black/[0.06] overflow-hidden p-5 bg-black/[0.02] flex flex-col justify-between"
                >
                  <div>
                    <p className="font-medium text-dark">This listing is no longer available</p>
                    <p className="text-sm text-secondary mt-1">It may have been removed by the builder.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveUnavailable(favorite._id)}
                    className="text-sm font-medium text-primary self-start mt-4"
                  >
                    Remove from favorites
                  </button>
                </div>
              ),
            )}
          </div>
        </Reveal>
      )}
    </div>
  );
}
