import { useRef, useState } from 'react';
import { ImagePlus, X, Loader2 } from 'lucide-react';
import { requestSiteVisitUploadUrl, type SitePhotoItem } from '../../services/reportsApi';
import { uploadToStorage } from '../../services/projectsApi';
import { ApiError } from '../../lib/api';

/**
 * Presigned site-visit photo upload — same 3-step flow as `ImageUploader`
 * (presign, PUT to storage, then hold the result in form state), but simpler:
 * a report's `siteVisit.photos` is a whole-value replace on save just like
 * `findings`, so there is no attach/remove endpoint to call. Removing a photo
 * here is a local array edit, same as removing a finding row.
 */

interface Props {
  photos: SitePhotoItem[];
  onChange: (photos: SitePhotoItem[]) => void;
  disabled?: boolean;
}

export function SitePhotoUploader({ photos, onChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setBusy(true);

    try {
      const uploaded: SitePhotoItem[] = [];

      // Sequential rather than parallel — an inspector uploading a dozen site
      // photos on a phone would saturate their uplink and make every one slower.
      let i = 0;
      for (const file of Array.from(files)) {
        i += 1;
        setProgress(`Uploading ${i} of ${files.length}…`);

        const { uploadUrl, key, publicUrl } = await requestSiteVisitUploadUrl({
          filename: file.name,
          mimeType: file.type,
          size: file.size,
        });

        await uploadToStorage(uploadUrl, file);
        uploaded.push({ key, url: publicUrl });
      }

      onChange([...photos, ...uploaded]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      setProgress('');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function handleRemove(key: string) {
    onChange(photos.filter((p) => p.key !== key));
  }

  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {photos.map((photo) => (
            <div key={photo.key} className="relative group aspect-[4/3] rounded-xl overflow-hidden bg-black/[0.04]">
              <img src={photo.url} alt="" className="w-full h-full object-cover" loading="lazy" />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(photo.key)}
                  aria-label="Remove photo"
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        hidden
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-full border border-black/10 text-dark hover:bg-black/[0.03] disabled:opacity-50 transition"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
        {busy ? progress || 'Uploading…' : 'Add photos'}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-label">JPEG, PNG, WebP or AVIF. Up to 15 MB each.</p>
    </div>
  );
}
