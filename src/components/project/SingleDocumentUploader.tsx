import { useRef, useState } from 'react';
import { Upload, FileText, Loader2, X } from 'lucide-react';
import {
  requestUploadUrl, uploadToStorage, attachMedia, removeProjectDocument,
  type ProjectDocument,
} from '../../services/projectsApi';
import { ApiError } from '../../lib/api';

/**
 * Single-file variant of `DocumentUploader`, for the two media purposes that
 * are a singular slot rather than a growing list — `SITE_PLAN` and
 * `BROCHURE`. Attaching a new file replaces whatever was there (`$set`
 * server-side), so this shows the current file (if any) plus an affordance to
 * upload a replacement, rather than an append-only list.
 *
 * Same presigned-upload flow as `DocumentUploader`: request a PUT url, upload
 * straight to storage, then attach the key.
 */

const ATTACH_FIELD = { SITE_PLAN: 'sitePlan', BROCHURE: 'brochure' } as const;

interface Props {
  /** Null while the listing is unsaved; `resolveProjectId` then supplies one. */
  projectId: string | null;
  purpose: 'SITE_PLAN' | 'BROCHURE';
  document: ProjectDocument | null;
  onChange: (doc: ProjectDocument | null) => void;
  /** See ImageUploader — saves the in-progress listing on demand and returns its id. */
  resolveProjectId?: () => Promise<string>;
  buttonLabel: string;
  disabled?: boolean;
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SingleDocumentUploader({
  projectId, purpose, document, onChange, resolveProjectId, buttonLabel, disabled,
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
        if (!resolveProjectId) throw new ApiError('Save the listing before adding documents', 400);
        targetId = await resolveProjectId();
      }

      const { uploadUrl, key } = await requestUploadUrl({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        purpose,
      });

      await uploadToStorage(uploadUrl, file);
      const uploaded = { key, name: file.name, mimeType: file.type, size: file.size };

      const field = ATTACH_FIELD[purpose];
      const result = await attachMedia(targetId, { [field]: uploaded });
      onChange(purpose === 'SITE_PLAN' ? result.sitePlan : result.brochure);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove() {
    // Attached only ever via this new flow, so there is no legacy keyless
    // document to guard against — but the null/id checks are kept anyway,
    // consistent with `DocumentUploader`'s defensive style.
    if (!document?.key || !projectId) return;
    setError('');
    try {
      const result = await removeProjectDocument(projectId, purpose, document.key);
      onChange(purpose === 'SITE_PLAN' ? result.sitePlan : result.brochure);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove the document');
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
            {document.name ?? 'Document'}
          </a>
          {document.size != null && <span className="text-xs text-label shrink-0">{formatSize(document.size)}</span>}
          {!disabled && (
            <button
              type="button"
              onClick={() => void handleRemove()}
              aria-label={`Remove ${document.name ?? 'document'}`}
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
        accept="application/pdf,image/jpeg,image/png"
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
        {busy ? 'Uploading…' : document ? `Replace — ${buttonLabel}` : buttonLabel}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-label">PDF, JPEG or PNG. Up to 15 MB.</p>
    </div>
  );
}
