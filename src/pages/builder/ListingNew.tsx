import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Clock, CheckCircle2, XCircle, FileEdit } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/Reveal';
import { ApiError } from '../../lib/api';
import { ProjectForm } from '../../components/project/ProjectForm';
import { useProjectForm, toPayload, floorPlanImagesFromProject } from '../../components/project/useProjectForm';
import {
  createMyProject, updateMyProject, getMyProject, type ApiProject, type ProjectDocument,
} from '../../services/projectsApi';

/**
 * Builder listing form — create and edit, same component.
 *
 * Uses the identical `ProjectForm` as the admin console, with
 * `variant="builder"`: a builder cannot attribute the listing to a different
 * company or write internal review notes, and the server rejects both fields
 * outright if they are sent.
 *
 * A builder owns two moderation states: DRAFT (private, not in the review
 * queue) and PENDING_REVIEW (handed over). Only an admin can publish. Editing
 * an already-approved listing sends it back for re-verification — otherwise
 * the review would be trivially bypassed by publishing something innocuous and
 * rewriting it afterwards.
 */

const STATUS_NOTE: Record<string, { icon: typeof Clock; tone: string; text: string }> = {
  DRAFT: {
    icon: FileEdit,
    tone: 'bg-black/[0.04] text-secondary',
    text: 'Draft — only you can see this. Submit it when you are ready for CREM to verify it.',
  },
  PENDING_REVIEW: {
    icon: Clock,
    tone: 'bg-amber-50 text-amber-800',
    text: 'Awaiting CREM verification. It is not visible to buyers yet.',
  },
  APPROVED: {
    icon: CheckCircle2,
    tone: 'bg-green/10 text-green',
    text: 'Verified and live. Any edit below will send it back for re-verification.',
  },
  REJECTED: {
    icon: XCircle,
    tone: 'bg-red-50 text-red-700',
    text: 'Not approved. Address the notes below and save to resubmit.',
  },
};

export function BuilderListingNew() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [existing, setExisting] = useState<ApiProject | null>(null);
  const [images, setImages] = useState<ApiProject['images']>([]);
  const [reraCertificates, setReraCertificates] = useState<ApiProject['rera']['certificates']>([]);
  const [approvalDocuments, setApprovalDocuments] = useState<ApiProject['approvalDocuments']>([]);
  const [titleDocuments, setTitleDocuments] = useState<ApiProject['titleDocuments']>([]);
  const [sitePlan, setSitePlan] = useState<ApiProject['sitePlan']>(null);
  const [brochure, setBrochure] = useState<ApiProject['brochure']>(null);
  const [floorPlanImages, setFloorPlanImages] = useState<Record<string, ProjectDocument | null>>({});
  const [loading, setLoading] = useState(isEdit);
  // Which button is mid-flight, not just whether something is — both need to
  // be disabled during a save, but only the one that was clicked should say so.
  const [saving, setSaving] = useState<'DRAFT' | 'PENDING_REVIEW' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const { form, set, reset, isValid } = useProjectForm();

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      try {
        const p = await getMyProject(id);
        if (cancelled) return;
        setExisting(p);
        setImages(p.images ?? []);
        setReraCertificates(p.rera?.certificates ?? []);
        setApprovalDocuments(p.approvalDocuments ?? []);
        setTitleDocuments(p.titleDocuments ?? []);
        setSitePlan(p.sitePlan ?? null);
        setBrochure(p.brochure ?? null);
        setFloorPlanImages(floorPlanImagesFromProject(p));
        reset(p);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load this listing');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [id, reset]);

  /**
   * The server's message is used verbatim rather than a local string: it is the
   * only thing that knows what the save actually did — a draft edit, a first
   * submission, or a live listing pushed back into re-verification.
   */
  /**
   * Creates the listing as a draft so media has something to attach to, and
   * returns its id. Called by the uploaders when a builder picks files on a
   * listing that has never been saved.
   *
   * A draft is private and absent from the review queue, so creating one
   * implicitly costs nothing — which is what makes "add photos while creating"
   * safe here and not on the admin form, where a create publishes.
   *
   * Throws rather than returning null on invalid input: the uploader surfaces a
   * thrown message in its own error slot, and silently doing nothing after the
   * file picker closed would look like the upload was simply lost.
   */
  async function resolveProjectId(): Promise<string> {
    if (existing) return existing._id;
    if (!isValid) {
      throw new ApiError('Add the project name, locality, city and at least one configuration first', 400);
    }
    const created = await createMyProject(toPayload(form, { asBuilder: true, moderationStatus: 'DRAFT' }));
    setExisting(created);
    setImages(created.images ?? []);
    setReraCertificates(created.rera?.certificates ?? []);
    setApprovalDocuments(created.approvalDocuments ?? []);
    setTitleDocuments(created.titleDocuments ?? []);
    setSitePlan(created.sitePlan ?? null);
    setBrochure(created.brochure ?? null);
    setFloorPlanImages(floorPlanImagesFromProject(created));
    setNotice('Draft saved so your files could be attached.');
    // Replace, not push: back should not land on an empty create form that
    // would submit a duplicate. Same reasoning as the explicit save below.
    // `/edit`, not the bare id — that is the read-only view now, and landing
    // there mid-edit would throw away the work still in the form.
    navigate(`/builder/listings/${created._id}/edit`, { replace: true });
    return created._id;
  }

  async function save(moderationStatus: 'DRAFT' | 'PENDING_REVIEW') {
    if (!isValid || saving) return;
    setError('');
    setNotice('');

    try {
      setSaving(moderationStatus);
      // asBuilder strips builderName and review notes — sending either is a
      // 400 from the strict schema, not a silent no-op.
      const payload = toPayload(form, { asBuilder: true, moderationStatus });

      if (existing) {
        const updated = await updateMyProject(existing._id, payload);
        setExisting(updated);
        setNotice(
          updated.moderationStatus === 'DRAFT'
            ? 'Draft saved.'
            : updated.moderationStatus === 'PENDING_REVIEW'
              ? 'Saved and sent for verification.'
              : 'Saved.',
        );
      } else {
        const created = await createMyProject(payload);
        setExisting(created);
        setImages(created.images ?? []);
        setReraCertificates(created.rera?.certificates ?? []);
        setApprovalDocuments(created.approvalDocuments ?? []);
        setTitleDocuments(created.titleDocuments ?? []);
        setSitePlan(created.sitePlan ?? null);
        setBrochure(created.brochure ?? null);
        setFloorPlanImages(floorPlanImagesFromProject(created));
        setNotice(
          created.moderationStatus === 'DRAFT'
            ? 'Draft saved. Photos and documents can be added below.'
            : 'Submitted. Our team will verify it before it goes live.',
        );
        // Replace rather than push: going back should not land on an empty
        // create form that would submit a duplicate. Stays on `/edit` so the
        // builder can keep working; the read-only view is one click away.
        navigate(`/builder/listings/${created._id}/edit`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save this listing');
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-secondary text-sm py-16">
        <Loader2 size={16} className="animate-spin" /> Loading listing…
      </div>
    );
  }

  const note = existing ? STATUS_NOTE[existing.moderationStatus] : null;
  const NoteIcon = note?.icon;
  const isLive = existing?.moderationStatus === 'APPROVED';
  /** Editing returns to that listing's own view; creating has none to return to. */
  const backTo = existing ? `/builder/listings/${existing._id}` : '/builder/listings';

  return (
    <div className="pt-6 pb-12">
      <Reveal className="mb-6">
        <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-dark mb-4">
          <ArrowLeft size={15} /> {existing ? 'Back to listing' : 'Back to listings'}
        </Link>
        <h1 className="text-4xl font-bold tracking-tight text-dark">
          {existing ? existing.name : 'New listing'}
        </h1>
        <p className="text-sm text-secondary mt-2">
          {existing
            ? 'Update the details buyers see for this project.'
            : 'Save it as a draft to finish later, or submit it for CREM verification. Once approved it appears in the public catalogue.'}
        </p>
      </Reveal>

      {note && NoteIcon && (
        <Reveal delay={0.05} className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 mb-6 text-sm ${note.tone}`}>
          <NoteIcon size={16} className="shrink-0 mt-0.5" />
          <div>
            <p>{note.text}</p>
            {existing?.moderationStatus === 'REJECTED' && existing.adminReviewNotes && (
              <p className="mt-1 font-medium">{existing.adminReviewNotes}</p>
            )}
          </div>
        </Reveal>
      )}

      <Reveal delay={0.1}>
        <Card className="p-6 md:p-8 max-w-6xl space-y-5">
          <ProjectForm
            form={form}
            set={set}
            variant="builder"
            projectId={existing?._id}
            resolveProjectId={resolveProjectId}
            images={images}
            onImagesChange={setImages}
            reraCertificates={reraCertificates}
            onReraCertificatesChange={setReraCertificates}
            approvalDocuments={approvalDocuments}
            onApprovalDocumentsChange={setApprovalDocuments}
            titleDocuments={titleDocuments}
            onTitleDocumentsChange={setTitleDocuments}
            sitePlan={sitePlan}
            onSitePlanChange={setSitePlan}
            brochure={brochure}
            onBrochureChange={setBrochure}
            floorPlanImages={floorPlanImages}
            onFloorPlanImageChange={(label, doc) => setFloorPlanImages((prev) => ({ ...prev, [label]: doc }))}
          />

          {error && <p className="text-sm text-red-600">{error}</p>}
          {notice && <p className="text-sm text-green">{notice}</p>}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-black/[0.06]">
            <Link to={backTo} className="text-sm font-medium px-4 py-2 text-secondary hover:text-dark">
              Cancel
            </Link>
            {/* Hidden once the listing is live: a published listing cannot go
                back to draft (the server refuses it and points at archive), so
                offering the button would only produce an error. */}
            {!isLive && (
              <Button variant="ghost" onClick={() => void save('DRAFT')} disabled={!isValid || Boolean(saving)}>
                {saving === 'DRAFT' ? 'Saving…' : 'Save as draft'}
              </Button>
            )}
            <Button
              variant="dark"
              onClick={() => void save('PENDING_REVIEW')}
              disabled={!isValid || Boolean(saving)}
            >
              {saving === 'PENDING_REVIEW'
                ? 'Saving…'
                : isLive
                  ? 'Save changes'
                  : existing?.moderationStatus === 'PENDING_REVIEW'
                    ? 'Save changes'
                    : 'Submit for review'}
            </Button>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
