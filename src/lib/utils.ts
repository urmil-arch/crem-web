import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Shared by `MediaSection.tsx` (site plan) and `ConfigurationsSection.tsx`
 * (per-configuration floor plan) — both need to tell an uploaded image apart
 * from an uploaded PDF to decide between an `<img>` preview and a link-out
 * tile. Kept here rather than exported from a component file so those files
 * stay component-only for Fast Refresh.
 */
export function isImageFile(mimeType?: string | null, url?: string | null): boolean {
  if (mimeType) return mimeType.startsWith('image/');
  // Older uploads may carry no mimeType — fall back to the extension.
  return /\.(png|jpe?g|gif|webp|avif)$/i.test(url ?? '');
}

/** Used by `MediaPreviewModal` to decide between an `<iframe>` and a video/file fallback. */
export function isPdfFile(mimeType?: string | null, url?: string | null): boolean {
  if (mimeType) return mimeType === 'application/pdf';
  return /\.pdf$/i.test(url ?? '');
}

/**
 * Converts a YouTube/Vimeo watch-page URL to its embeddable player URL, so
 * `MediaPreviewModal` can show a video walkthrough (a pasted link, not an
 * upload) inline instead of only ever opening it in a new tab. Returns the
 * original URL unchanged for anything else — a direct video file plays fine
 * as the `src` of an `<iframe>`'s sibling `<video>` element, and an
 * unrecognised host at least gets a same-origin-policy-permitting attempt.
 */
export function videoEmbedUrl(url: string): string {
  const youtube = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  if (youtube) return `https://www.youtube.com/embed/${youtube[1]}`;

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;

  return url;
}
