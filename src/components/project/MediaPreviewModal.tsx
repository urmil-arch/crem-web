import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';

import { isImageFile, isPdfFile, videoEmbedUrl } from '../../lib/utils';

/**
 * Shared in-site preview overlay for every non-gallery media link on the
 * "stone" project page (floor plans, site plan, brochure, video walkthrough,
 * the Photos tile) — everything above the History section that used to open
 * in a new tab, per explicit request. `ProjectGallery`'s own lightbox (the
 * mosaic hero at the top) is a separate, older implementation and was
 * intentionally left untouched — this is not a replacement for it, just the
 * same "preview in place, close on backdrop click" behavior for everything
 * else that only ever opened `target="_blank"` before.
 *
 * A "kind" is picked per item (image / pdf / video / file) rather than
 * assumed by the caller: `mimeType` is trusted first, falling back to the
 * URL's extension or host for the cases with no reliable mimeType (a pasted
 * video link isn't an upload, so it never has one). "file" is the one
 * fallback with no in-place preview — some hosts refuse to render inside an
 * `<iframe>` at all (`X-Frame-Options`), so every preview still keeps a
 * visible "Open in new tab" escape hatch rather than presenting a silently
 * blank frame as if it were the real content.
 */

export interface PreviewItem {
  url: string;
  name?: string | null;
  mimeType?: string | null;
}

type Kind = 'image' | 'pdf' | 'video' | 'file';

function kindOf(item: PreviewItem): Kind {
  if (isImageFile(item.mimeType, item.url)) return 'image';
  if (isPdfFile(item.mimeType, item.url)) return 'pdf';
  if (item.mimeType?.startsWith('video/')) return 'video';
  if (/youtu\.be|youtube\.com|vimeo\.com/.test(item.url)) return 'video';
  return 'file';
}

export function MediaPreviewModal({
  items,
  index,
  title,
  onClose,
  onIndexChange,
}: {
  items: PreviewItem[];
  /** `null` closes the modal — same "controlled by the parent" shape as `ProjectGallery`'s `openAt`. */
  index: number | null;
  title?: string;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
}) {
  const isOpen = index !== null && items.length > 0;
  const item = isOpen ? items[index] : null;

  const step = useCallback(
    (delta: number) => {
      if (index === null || items.length === 0 || !onIndexChange) return;
      onIndexChange((index + delta + items.length) % items.length);
    },
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    if (!isOpen) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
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
  }, [isOpen, onClose, step]);

  return createPortal(
    <AnimatePresence>
      {isOpen && item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          // The backdrop itself closes on click — the content pane below
          // stops propagation, so only a genuine click OUTSIDE the media
          // reaches this handler.
          onClick={onClose}
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={title ?? item.name ?? 'Preview'}
        >
          <div className="flex items-center justify-between px-5 py-4 shrink-0" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm text-white bg-black/40 px-3.5 py-1.5 truncate max-w-[60vw]">
              {title ?? item.name ?? 'Preview'}
              {items.length > 1 && ` — ${index! + 1}/${items.length}`}
            </span>
            <div className="flex items-center gap-2">
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-black/40 hover:bg-white/20 transition px-3 py-2"
              >
                Open in new tab <ExternalLink size={12} />
              </a>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="w-9 h-9 bg-black/40 hover:bg-white/20 text-white transition flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div
            className="relative flex-1 min-h-0 flex items-center justify-center px-4 pb-4"
            onClick={(e) => e.stopPropagation()}
          >
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous"
                className="absolute left-3 md:left-6 z-10 w-11 h-11 rounded-full bg-black/40 hover:bg-white/20 text-white transition flex items-center justify-center"
              >
                <ChevronLeft size={20} />
              </button>
            )}

            <PreviewContent item={item} />

            {items.length > 1 && (
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next"
                className="absolute right-3 md:right-6 z-10 w-11 h-11 rounded-full bg-black/40 hover:bg-white/20 text-white transition flex items-center justify-center"
              >
                <ChevronRight size={20} />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function PreviewContent({ item }: { item: PreviewItem }) {
  const kind = kindOf(item);

  if (kind === 'image') {
    return (
      <img
        src={item.url}
        alt={item.name ?? ''}
        className="max-h-full max-w-full object-contain"
      />
    );
  }

  if (kind === 'pdf') {
    return (
      <iframe
        title={item.name ?? 'Document preview'}
        src={item.url}
        className="w-full h-full max-w-5xl bg-white"
      />
    );
  }

  if (kind === 'video') {
    const embedUrl = videoEmbedUrl(item.url);
    if (embedUrl !== item.url) {
      return (
        <iframe
          title={item.name ?? 'Video'}
          src={embedUrl}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full max-w-4xl aspect-video"
        />
      );
    }
    return <video src={item.url} controls autoPlay className="max-h-full max-w-full" />;
  }

  return (
    <div className="flex flex-col items-center gap-3 text-white text-center px-6">
      <span className="text-3xl">📄</span>
      <p className="text-sm text-white/80 max-w-sm">
        This file type can't be previewed here — use "Open in new tab" above.
      </p>
    </div>
  );
}
