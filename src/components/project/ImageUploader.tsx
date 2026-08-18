import { useRef, useState } from 'react';
import { ImagePlus, Star, X, Loader2 } from 'lucide-react';
import {
  requestUploadUrl, uploadToStorage, attachMedia, removeProjectImage, setProjectThumbnail,
} from '../../services/projectsApi';
import { ApiError } from '../../lib/api';

/**
 * Presigned image upload.
 *
 * The bytes go straight from the browser to object storage — never through the
 * gateway or the catalog service. A 200 MB drone video streamed through three
 * Node processes would time out and pin memory in all of them.
 *
 *   1. ask the API for a presigned PUT
 *   2. PUT the file directly to storage
 *   3. tell the API the key, which it verifies actually landed
 *
 * Attaching needs a project id, which a listing being created does not have
 * yet. Rather than hide this until the builder has saved once, `resolveProjectId`
 * lets the parent create the listing on demand at the moment photos are picked
 * — one interaction instead of two. Inventing a client-side id instead would
 * leave orphaned objects in storage every time the save failed.
 */

export interface ProjectImage {
  url: string;
  key?: string;
  order?: number;
}

interface Props {
  /** Null while the listing is unsaved; `resolveProjectId` then supplies one. */
  projectId: string | null;
  images: ProjectImage[];
  onChange: (images: ProjectImage[]) => void;
  /**
   * Saves the in-progress listing and returns its new id. Only supplied where
   * an implicit save is harmless — a builder draft is private, so creating one
   * to hold a photo costs nothing.
   */
  resolveProjectId?: () => Promise<string>;
  disabled?: boolean;
}

export function ImageUploader({ projectId, images, onChange, resolveProjectId, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [settingThumbnail, setSettingThumbnail] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setBusy(true);

    try {
      // Resolved before the first presign, not after: uploading bytes we then
      // cannot attach because the save failed would strand every one of them.
      let targetId = projectId;
      if (!targetId) {
        if (!resolveProjectId) throw new ApiError('Save the listing before adding photos', 400);
        setProgress('Saving the listing…');
        targetId = await resolveProjectId();
      }

      const uploaded: { key: string; name: string; mimeType: string; size: number }[] = [];

      // Sequential rather than parallel: a builder on a phone uploading eight
      // photos at once would saturate their uplink and make every one slower.
      let i = 0;
      for (const file of Array.from(files)) {
        i += 1;
        setProgress(`Uploading ${i} of ${files.length}…`);

        const { uploadUrl, key } = await requestUploadUrl({
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          purpose: 'PROJECT_IMAGE',
        });

        await uploadToStorage(uploadUrl, file);
        uploaded.push({ key, name: file.name, mimeType: file.type, size: file.size });
      }

      setProgress('Saving…');
      const result = await attachMedia(targetId, { images: uploaded });
      onChange(result.images);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      setProgress('');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove(key?: string) {
    // Unreachable in practice — an image can only be listed if the project it is
    // attached to exists — but the id is nullable on the create path.
    if (!key || !projectId) return;
    setError('');
    try {
      const result = await removeProjectImage(projectId, key);
      onChange(result.images);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove the image');
    }
  }

  async function handleSetThumbnail(key?: string) {
    if (!key || !projectId) return;
    setError('');
    setSettingThumbnail(key);
    try {
      const result = await setProjectThumbnail(projectId, key);
      onChange(result.images);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not set thumbnail');
    } finally {
      setSettingThumbnail(null);
    }
  }

  return (
    <div className="space-y-3">
      {images.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {images.map((img, index) => {
            const isThumbnail = index === 0;
            return (
              <div key={img.key ?? img.url} className="relative group aspect-[4/3] rounded-xl overflow-hidden bg-black/[0.04]">
                <img src={img.url} alt="" className="w-full h-full object-cover" loading="lazy" />

                {isThumbnail && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-dark/80 text-white text-[10px] font-medium px-2 py-0.5">
                    Thumbnail
                  </span>
                )}

                {!disabled && (
                  <div className="absolute top-1.5 inset-x-1.5 flex items-center opacity-0 group-hover:opacity-100 transition">
                    {!isThumbnail && (
                      <button
                        type="button"
                        onClick={() => void handleSetThumbnail(img.key)}
                        disabled={settingThumbnail === img.key}
                        aria-label="Set as thumbnail"
                        title="Set as thumbnail"
                        className="w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center disabled:opacity-50"
                      >
                        {settingThumbnail === img.key ? <Loader2 size={12} className="animate-spin" /> : <Star size={12} />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleRemove(img.key)}
                      aria-label="Remove image"
                      className="w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center ml-auto"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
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
