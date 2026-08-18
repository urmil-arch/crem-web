import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

import { cn } from '../../lib/utils';

/**
 * The mosaic hero at the top of the "stone" project page (2026-08-11 exact
 * mockup rebuild) plus its full-screen lightbox.
 *
 * The mockup's mosaic is a fixed 4-tile asymmetric grid (1.6fr/1fr/1fr columns,
 * 2 rows, the first tile spanning both rows), not the previous 5-tile grid —
 * so this is a rebuild of the layout, not a restyle, though the lightbox
 * itself (portal, keyboard nav, wrap-around paging, thumbnail strip, scroll
 * lock) is carried over unchanged from the prior version of this file. Every
 * tile still opens the lightbox at its own index, and "View all N" opens it
 * at the first image, same behaviour as before under a new look.
 *
 * Fewer than 4 photos (or none) falls back to the mockup's own placeholder
 * style for unfilled tiles: a repeating diagonal stripe with a small
 * monospace caption, rather than stretching or repeating a real photo.
 */

const TILE_POSITION = [
  'row-span-2 col-start-1',
  'col-start-2 row-start-1',
  'col-start-3 row-start-1',
  'col-start-2 col-span-2 row-start-2',
];

function PlaceholderTile({ label }: { label: string }) {
  return (
    <div
      className="flex items-center justify-center font-mono text-[11px] text-[#9DA1A5]"
      style={{
        backgroundImage:
          'repeating-linear-gradient(135deg, #3A3D40 0 10px, #46494C 10px 20px)',
      }}
    >
      {label}
    </div>
  );
}

export function ProjectGallery({
  images,
  alt,
  sitePlanUrl,
  brochureUrl,
  onSignal,
}: {
  images: string[];
  alt: string;
  sitePlanUrl?: string | null;
  brochureUrl?: string | null;
  /**
   * Reports a deliberate interaction with the hero to whoever owns the listing's activity
   * context. A callback rather than a `track` call in here, because this component is given
   * urls and a caption — it has no project to describe, and passing one in just to report on
   * it would make a presentational component depend on the catalogue's shape.
   */
  onSignal?: (signal: 'GALLERY' | 'BROCHURE') => void;
}) {
  const [openAt, setOpenAt] = useState<number | null>(null);
  const isOpen = openAt !== null;

  /** Opening the lightbox from any tile is the same act; the thumbnail strip inside is not. */
  function open(index: number) {
    onSignal?.('GALLERY');
    setOpenAt(index);
  }

  const close = useCallback(() => setOpenAt(null), []);
  const step = useCallback(
    (delta: number) => {
      setOpenAt((current) => {
        if (current === null || images.length === 0) return current;
        return (current + delta + images.length) % images.length;
      });
    },
    [images.length],
  );

  useEffect(() => {
    if (!isOpen) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, close, step]);

  const tileCount = 4;
  const tiles = Array.from({ length: tileCount }, (_, i) => images[i] ?? null);

  return (
    <>
      <div
        className="relative grid gap-1 bg-stone-ink"
        style={{
          height: 560,
          gridTemplateColumns: '1.6fr 1fr 1fr',
          gridTemplateRows: '1fr 1fr',
        }}
      >
        {tiles.map((url, index) => {
          const isLastTile = index === tileCount - 1;
          return (
            <button
              key={index}
              type="button"
              onClick={() => url && open(index)}
              disabled={!url}
              aria-label={url ? `Open image ${index + 1} of ${images.length}` : undefined}
              className={cn('group relative overflow-hidden', TILE_POSITION[index])}
            >
              {url ? (
                <img
                  src={url}
                  alt={`${alt} — ${index + 1}`}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <PlaceholderTile label={index === 0 ? `${alt} — ${index + 1}` : `— ${index + 1}`} />
              )}
              {url && <span className="absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />}

              {isLastTile && (
                <div className="absolute right-5 bottom-5 flex gap-2">
                  {sitePlanUrl && (
                    <a
                      href={sitePlanUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="px-4 py-2.5 bg-black/[0.72] text-white text-[13px] font-semibold"
                    >
                      Site plan
                    </a>
                  )}
                  {brochureUrl && (
                    <a
                      href={brochureUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSignal?.('BROCHURE');
                      }}
                      className="px-4 py-2.5 bg-black/[0.72] text-white text-[13px] font-semibold"
                    >
                      Brochure PDF
                    </a>
                  )}
                  {images.length > 0 && (
                    <span className="px-4 py-2.5 bg-stone-bg text-stone-ink text-[13px] font-semibold">
                      View all {images.length}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {createPortal(
        <AnimatePresence>
          {isOpen && images.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex flex-col"
              role="dialog"
              aria-modal="true"
              aria-label={`${alt} gallery`}
            >
              <div className="flex items-center justify-between px-5 py-4 shrink-0">
                <span className="text-sm font-mono tabular-nums text-white bg-black/40 px-3.5 py-1.5">
                  {(openAt ?? 0) + 1} / {images.length}
                </span>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close gallery"
                  className="w-9 h-9 bg-black/40 hover:bg-white/20 text-white transition flex items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="relative flex-1 min-h-0 flex items-center justify-center px-4 pb-2">
                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous image"
                    className="absolute left-3 md:left-6 z-10 w-11 h-11 rounded-full bg-black/40 hover:bg-white/20 text-white transition flex items-center justify-center"
                  >
                    <ChevronLeft size={20} />
                  </button>
                )}

                <AnimatePresence mode="wait">
                  <motion.img
                    key={openAt}
                    src={images[openAt ?? 0]}
                    alt={`${alt} — ${(openAt ?? 0) + 1}`}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="max-h-full max-w-full object-contain"
                  />
                </AnimatePresence>

                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next image"
                    className="absolute right-3 md:right-6 z-10 w-11 h-11 rounded-full bg-black/40 hover:bg-white/20 text-white transition flex items-center justify-center"
                  >
                    <ChevronRight size={20} />
                  </button>
                )}
              </div>

              {images.length > 1 && (
                <div className="shrink-0 flex gap-2 overflow-x-auto px-5 py-4 justify-start md:justify-center">
                  {images.map((url, index) => (
                    <button
                      key={`thumb-${url}-${index}`}
                      type="button"
                      onClick={() => setOpenAt(index)}
                      aria-label={`Go to image ${index + 1}`}
                      className={cn(
                        'h-14 w-20 shrink-0 overflow-hidden transition',
                        index === openAt ? 'ring-2 ring-white' : 'opacity-50 hover:opacity-90',
                      )}
                    >
                      <img src={url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
