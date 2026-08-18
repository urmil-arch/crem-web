import { useRef, useState } from 'react';
import { Upload, FileText, Loader2, X } from 'lucide-react';
import {
  requestUploadUrl, uploadToStorage, attachMedia, removeProjectDocument,
  type ProjectDocument,
} from '../../services/projectsApi';
import { ApiError } from '../../lib/api';

/**
 * Single-file uploader scoped to one BHK configuration's floor plan —
 * `MediaPurpose.FLOOR_PLAN`, the real replacement for the fake
 * `useState<File[]>` that used to live in `BhkConfigCard.tsx`.
 *
 * Closely mirrors `SingleDocumentUploader.tsx`'s presigned-upload flow
 * (request URL -> upload to storage -> attach the key), but targets one
 * entry inside `unitTypes` by its `bhk` business key rather than a
 * whole-document field, so `attachMedia`/`removeProjectDocument` both need
 * that `bhk` alongside the usual purpose/key.
 */

interface Props {
  /** Null while the listing is unsaved; `resolveProjectId` then supplies one. */
  projectId: string | null;
  bhk: number;
  document: ProjectDocument | null;
  onChange: (doc: ProjectDocument | null) => void;
  /** See ImageUploader — saves the in-progress listing on demand and returns its id. */
  resolveProjectId?: () => Promise<string>;
  disabled?: boolean;
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FloorPlanUploader({
  projectId, bhk, document, onChange, resolveProjectId, disabled,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);

    try {
      let targetId = projectId;
      if (!targetId) {
        if (!resolveProjectId) throw new ApiError('Save the listing before adding a floor plan', 400);
        targetId = await resolveProjectId();
      }

      const { uploadUrl, key } = await requestUploadUrl({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        purpose: 'FLOOR_PLAN',
      });

      await uploadToStorage(uploadUrl, file);
      const uploaded = { key, name: file.name, mimeType: file.type, size: file.size };

      const result = await attachMedia(targetId, { floorPlanBhk: bhk, floorPlanImage: uploaded });
      onChange(result.unitTypes?.find((u) => u.bhk === bhk)?.floorPlanImage ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove() {
    if (!document?.key || !projectId) return;
    setError('');
    try {
      const result = await removeProjectDocument(projectId, 'FLOOR_PLAN', document.key, bhk);
      onChange(result.unitTypes?.find((u) => u.bhk === bhk)?.floorPlanImage ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove the floor plan');
    }
  }

  return (
    <div className="space-y-3">
      {document && (
        <div className="flex items-center gap-2 bg-white rounded-lg border border-black/[0.06] px-3 py-2">
          <FileText size={14} className="text-label shrink-0" />
          <a
            href={document.url}
            target="_blank"
            rel="noreferrer"
            className="flex-1 text-xs text-dark truncate hover:underline"
          >
            {document.name ?? 'Floor plan'}
          </a>
          {document.size != null && <span className="text-xs text-label shrink-0">{formatSize(document.size)}</span>}
          {!disabled && (
            <button
              type="button"
              onClick={() => void handleRemove()}
              aria-label={`Remove ${document.name ?? 'floor plan'}`}
              className="shrink-0 w-5 h-5 rounded-full text-label hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition"
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*,.pdf"
        hidden
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-full border border-black/10 text-dark hover:bg-black/[0.03] disabled:opacity-50 transition"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
        {busy ? 'Uploading…' : document ? `Replace floor plan for ${bhk} BHK` : `Add floor plan for ${bhk} BHK`}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
