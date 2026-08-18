import { useState } from 'react';
import { Heart } from 'lucide-react';
import { cn } from '../lib/utils';
import { addFavorite, removeFavorite } from '../services/favoritesApi';

/**
 * Heart-icon favorite toggle. Controlled: the caller owns the favorited-ids set (there is no
 * global store in this app) and passes down whether *this* project is in it, plus a callback to
 * update that set. Optimistic — flips immediately, rolls back if the request fails.
 *
 * Calls stopPropagation/preventDefault unconditionally since this is meant to sit inside a
 * clickable card (Masonry puts navigation on the overlay's wrapper div); harmless where there is
 * no enclosing click target, e.g. the project detail page's hero.
 */
export function FavoriteButton({
  projectId,
  isFavorited,
  onToggle,
  className,
}: {
  projectId: string;
  isFavorited: boolean;
  onToggle: (projectId: string, isFavorited: boolean) => void;
  className?: string;
}) {
  const [pending, setPending] = useState(false);

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pending) return;

    const next = !isFavorited;
    setPending(true);
    onToggle(projectId, next);
    try {
      await (next ? addFavorite(projectId) : removeFavorite(projectId));
    } catch (err) {
      onToggle(projectId, isFavorited);
      console.warn('Could not update favorite', err);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={isFavorited}
      className={cn(
        'w-9 h-9 rounded-full flex items-center justify-center bg-black/40 backdrop-blur-sm text-white transition hover:bg-black/55 disabled:opacity-60',
        className,
      )}
    >
      <Heart size={16} fill={isFavorited ? 'currentColor' : 'none'} />
    </button>
  );
}
