import { useRef, useState } from 'react';
import { Upload, FileText, Loader2, X } from 'lucide-react';
import {
  requestUploadUrl, uploadToStorage, attachMedia, removeProjectDocument,
  type MediaPurpose, type ProjectDocument,
} from '../../services/projectsApi';
import { ApiError } from '../../lib/api';

/**
 * Presigned upload for RERA certificates and approval documents — the same
 * ask-for-a-PUT / upload-straight-to-storage / attach-the-key flow as
 * ImageUploader, parameterized by `purpose` since the backend supports both
 * and buckets them under projects/rera and projects/approvals respectively.
 *
 * The remove button is real as of 2026-08-03. It could not exist before:
 * the server's only delete route pulled from the images array, so a control
 * here would have looked like it worked and silently left the document
 * attached to the listing an admin then reviewed.
 */

type Purpose = Exclude<MediaPurpose, 'PROJECT_IMAGE' | 'SITE_PLAN' | 'BROCHURE' | 'FLOOR_PLAN'>;

const ATTACH_FIELD: Record<Purpose, 'reraCertificates' | 'approvalDocuments' | 'titleDocuments'> = {
  RERA_CERTIFICATE: 'reraCertificates',
  APPROVAL_DOCUMENT: 'approvalDocuments',
  TITLE_DOCUMENT: 'titleDocuments',
};

interface Props {
  /** Null while the listing is unsaved; `resolveProjectId` then supplies one. */
  projectId: string | null;
  purpose: Purpose;
  documents: ProjectDocument[];
  onChange: (documents: ProjectDocument[]) => void;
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

export function DocumentUploader({
  projectId, purpose, documents, onChange, resolveProjectId, buttonLabel, disabled,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setBusy(true);

    try {
      // Same ordering rule as photos: get the id before any bytes move.
      let targetId = projectId;
      if (!targetId) {
        if (!resolveProjectId) throw new ApiError('Save the listing before adding documents', 400);
        setProgress('Saving the listing…');
        targetId = await resolveProjectId();
      }

      const uploaded: { key: string; name: string; mimeType: string; size: number }[] = [];

      // Sequential, same reasoning as photos: several large PDFs at once would
      // saturate a slow uplink and make every one of them slower.
      let i = 0;
      for (const file of Array.from(files)) {
        i += 1;
        setProgress(`Uploading ${i} of ${files.length}…`);

        const { uploadUrl, key } = await requestUploadUrl({
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          purpose,
        });

        await uploadToStorage(uploadUrl, file);
        uploaded.push({ key, name: file.name, mimeType: file.type, size: file.size });
      }

      setProgress('Saving…');
      const result = await attachMedia(targetId, { [ATTACH_FIELD[purpose]]: uploaded });
      onChange(result[ATTACH_FIELD[purpose]]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
      setProgress('');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove(key?: string) {
    // A document attached before this route existed may have no key, and the
    // server identifies the file by key alone — there is nothing to send.
    if (!key) {
      setError('This document was uploaded before removal was supported and cannot be deleted here.');
      return;
    }
    // Unreachable in practice — a document can only be listed if the project it
    // is attached to exists — but the id is nullable on the create path.
    if (!projectId) return;
    setError('');
    try {
      const result = await removeProjectDocument(projectId, purpose, key);
      onChange(result[ATTACH_FIELD[purpose]]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove the document');
    }
  }

  return (
    <div className="space-y-3">
      {documents.length > 0 && (
        <div className="space-y-1.5">
          {documents.map((doc) => (
            <div
              key={doc.key ?? doc.url}
              className="flex items-center gap-2 bg-white rounded-lg border border-black/[0.06] px-3 py-2"
            >
              <FileText size={14} className="text-label shrink-0" />
              <a
                href={doc.url}
                target="_blank"
                rel="noreferrer"
                className="flex-1 text-xs text-dark truncate hover:underline"
              >
                {doc.name ?? 'Document'}
              </a>
              {doc.size != null && <span className="text-xs text-label shrink-0">{formatSize(doc.size)}</span>}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => void handleRemove(doc.key)}
                  aria-label={`Remove ${doc.name ?? 'document'}`}
                  className="shrink-0 w-5 h-5 rounded-full text-label hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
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
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
        {busy ? progress || 'Uploading…' : buttonLabel}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-label">PDF, JPEG or PNG. Up to 15 MB each.</p>
    </div>
  );
}
