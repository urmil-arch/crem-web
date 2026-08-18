import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  LabeledField, TextField, TextAreaField, ChipGroup, MultiChipGroup, MonthYearField,
  SelectField, ToggleField,
} from '../ui/FormControls';
import { formatAcres } from '../../lib/format';
import { ImageUploader, type ProjectImage } from './ImageUploader';
import { DocumentUploader } from './DocumentUploader';
import { SingleDocumentUploader } from './SingleDocumentUploader';
import { CompanyAutocomplete } from './CompanyAutocomplete';
import { BuilderAutocomplete } from './BuilderAutocomplete';
import { LocationPicker } from './LocationPicker';
import { BhkConfigCard } from './BhkConfigCard';
import type { ProjectDocument } from '../../services/projectsApi';
import {
  PROPERTY_TYPE_OPTIONS, BHK_OPTIONS, CONSTRUCTION_OPTIONS, AMENITY_OPTIONS, OWNERSHIP_OPTIONS,
  EMPTY_BHK_CONFIG, type ProjectFormState,
} from './useProjectForm';

/**
 * The project form, shared by the admin console and the builder dashboard.
 *
 * Extracted rather than duplicated: two copies of a thirty-field form drift
 * within a week, and the two surfaces have to agree on units or the same
 * project means different things depending on who typed it in.
 *
 * `variant` controls the small number of genuine differences:
 *   admin   — can attribute the listing to a builder and leave review notes
 *   builder — cannot; the server rejects both fields outright
 *
 * Section order (2026-08-11 rebuild, against a supplied mockup): Project
 * basics -> Property type -> Unit configurations -> Location -> Project scale
 * -> Commercials -> Amenities -> Legal & verification -> Media -> Contact for
 * enquiries. The fields added in that rebuild were local-only at first; the
 * backend has since grown a matching field for every one of them (see
 * `useProjectForm.ts`'s `toPayload`/`formFromProject`), including the last
 * holdout — the per-BHK-card floor plan image in `BhkConfigCard.tsx` now
 * uploads for real via `MediaPurpose.FLOOR_PLAN`, targeted at one entry inside
 * `unitTypes` by its `bhk` business key.
 *
 * Fields are paired two-to-a-row (`.row` below) wherever two logically
 * separate values sit next to each other, rather than stacked full-width —
 * this form has grown to ~35 fields and the builder page gives it the full
 * page width (`ListingNew.tsx`'s card lost its `max-w-3xl` cap for exactly
 * this reason, 2026-08-11); stacking everything single-column made it several
 * screens long. Textareas, chip/multi-chip groups, the BHK cards, the map
 * picker and file uploaders stay full-width — halving those doesn't help
 * anyone.
 */

const row = 'grid grid-cols-1 sm:grid-cols-2 gap-x-4';

function SectionHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-bold text-dark mb-3 mt-1">{children}</h3>;
}

const ownershipSelectOptions = OWNERSHIP_OPTIONS.map((o) => ({ value: o, label: o }));

interface Props {
  form: ProjectFormState;
  set: <K extends keyof ProjectFormState>(key: K, value: ProjectFormState[K]) => void;
  variant: 'admin' | 'builder';
  /** Present once the project exists — media upload needs an id to attach to. */
  projectId?: string;
  /**
   * Creates the listing on demand so media can be attached during creation
   * rather than only after an explicit save.
   *
   * Supplied on the builder path only, and that asymmetry is deliberate: a
   * builder's implicit save produces a DRAFT, which is private and costs
   * nothing to abandon. An admin create is a *publish* — it lands APPROVED,
   * sets `publishedAt` and fires `project.approved` — so doing it silently
   * because someone clicked "Add photos" would push a half-filled listing to
   * buyers and notify on it. The admin form keeps its explicit save.
   */
  resolveProjectId?: () => Promise<string>;
  images?: ProjectImage[];
  onImagesChange?: (images: ProjectImage[]) => void;
  reraCertificates?: ProjectDocument[];
  onReraCertificatesChange?: (documents: ProjectDocument[]) => void;
  approvalDocuments?: ProjectDocument[];
  onApprovalDocumentsChange?: (documents: ProjectDocument[]) => void;
  titleDocuments?: ProjectDocument[];
  onTitleDocumentsChange?: (documents: ProjectDocument[]) => void;
  sitePlan?: ProjectDocument | null;
  onSitePlanChange?: (doc: ProjectDocument | null) => void;
  brochure?: ProjectDocument | null;
  onBrochureChange?: (doc: ProjectDocument | null) => void;
  /** Keyed by BHK display label ('2 BHK', '5+ BHK'), same as `form.bhkConfigs`. */
  floorPlanImages?: Record<string, ProjectDocument | null>;
  onFloorPlanImageChange?: (label: string, doc: ProjectDocument | null) => void;
}

export function ProjectForm({
  form, set, variant, projectId, resolveProjectId,
  images = [], onImagesChange,
  reraCertificates = [], onReraCertificatesChange,
  approvalDocuments = [], onApprovalDocumentsChange,
  titleDocuments = [], onTitleDocumentsChange,
  sitePlan = null, onSitePlanChange,
  brochure = null, onBrochureChange,
  floorPlanImages, onFloorPlanImageChange,
}: Props) {
  const isAdmin = variant === 'admin';

  /**
   * Media can be attached either because the listing already exists or because
   * the parent can create it on demand. Only when neither holds does the form
   * fall back to telling the user to save first.
   */
  const canAttachMedia = Boolean(projectId) || Boolean(resolveProjectId);
  const mediaHint = projectId
    ? 'Uploaded straight to storage'
    : 'Saved as a draft automatically, then uploaded straight to storage';

  const [pincodeStatus, setPincodeStatus] = useState<'idle' | 'locating' | 'notfound' | 'error'>('idle');

  /**
   * Pressing Enter in the Pincode field geocodes it (Nominatim's free postal
   * code search, same service `LocationPicker` uses for address search) and
   * pans the map there. It only ever sets `lat`/`lng` — never `address` — so
   * it can't clobber a more specific address someone already searched for;
   * `LocationPicker` itself reacts to the `lat`/`lng` change and flies there.
   */
  async function locatePincode() {
    const pincode = form.pincode.trim();
    if (!pincode) return;
    setPincodeStatus('locating');
    try {
      const params = new URLSearchParams({
        format: 'jsonv2', postalcode: pincode, country: 'India', limit: '1',
      });
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
      const data: { lat: string; lon: string }[] = await res.json();
      if (data.length === 0) {
        setPincodeStatus('notfound');
        return;
      }
      set('lat', data[0].lat);
      set('lng', data[0].lon);
      setPincodeStatus('idle');
    } catch {
      setPincodeStatus('error');
    }
  }

  return (
    <>
      <SectionHeading>Project basics</SectionHeading>

      <div className={row}>
        <LabeledField label="Project name" required>
          <TextField value={form.name} onChange={(v) => set('name', v)} placeholder="e.g. Skyline Greens" />
        </LabeledField>
        <LabeledField label="Project tagline" hint="Optional">
          <TextField value={form.tagline} onChange={(v) => set('tagline', v)} placeholder="e.g. Elevated living, rooted in green space" />
        </LabeledField>
      </div>

      {isAdmin && (
        <div className={row}>
          <LabeledField label="Company" required hint="Search links the project to a real company. Picking a builder below fills this in for you.">
            <CompanyAutocomplete
              name={form.companyName}
              companyId={form.companyId}
              onNameChange={(v) => { set('companyName', v); set('companyId', ''); }}
              onSelect={(c) => {
                set('companyName', c.name);
                set('companyId', c._id);
                // A builder belongs to exactly one company — switching to a
                // different company invalidates whichever builder was picked
                // under the old one, rather than leaving a contradictory pair.
                if (form.builderId && c._id !== form.companyId) {
                  set('builderName', '');
                  set('builderId', '');
                }
              }}
            />
          </LabeledField>

          <LabeledField label="Builder name" required hint="Search links the project to a specific builder account. Selecting one also fills in their company.">
            <BuilderAutocomplete
              name={form.builderName}
              builderId={form.builderId}
              companyId={form.companyId || undefined}
              onNameChange={(v) => { set('builderName', v); set('builderId', ''); }}
              onSelect={(b) => {
                set('builderName', b.name || b.phone);
                set('builderId', b._id);
                set('companyName', b.company.name);
                set('companyId', b.company._id);
              }}
            />
          </LabeledField>
        </div>
      )}

      <LabeledField label="Project description" hint="Optional">
        <TextAreaField
          value={form.description}
          onChange={(v) => set('description', v)}
          placeholder="Describe the project — vision, design, and what makes it stand out"
        />
      </LabeledField>

      <SectionHeading>Property type</SectionHeading>

      <LabeledField label="Property type" required>
        <ChipGroup options={PROPERTY_TYPE_OPTIONS} value={form.propertyType} onChange={(v) => set('propertyType', v)} />
      </LabeledField>

      <SectionHeading>Unit configurations</SectionHeading>

      <LabeledField
        label="Configuration"
        required
        hint="Select every BHK type this project offers. Each one gets its own pricing, area and inventory — a 2 BHK and a 4 BHK are rarely the same size or price."
      >
        <MultiChipGroup
          options={BHK_OPTIONS}
          values={form.bhk}
          onChange={(next) => {
            set('bhk', next);
            // Entries persist even if a chip is briefly deselected — only
            // ever added to, never deleted here, so re-selecting a BHK
            // restores whatever was already typed into its card.
            const missing = next.filter((label) => !form.bhkConfigs[label]);
            if (missing.length > 0) {
              set('bhkConfigs', {
                ...form.bhkConfigs,
                ...Object.fromEntries(missing.map((label) => [label, EMPTY_BHK_CONFIG])),
              });
            }
          }}
        />
      </LabeledField>

      {form.bhk.length === 0 ? (
        <p className="text-sm text-label text-center py-4">Select a configuration above to add its details</p>
      ) : (
        BHK_OPTIONS.filter((label) => form.bhk.includes(label)).map((label) => (
          <BhkConfigCard
            key={label}
            label={label}
            value={form.bhkConfigs[label] ?? EMPTY_BHK_CONFIG}
            onChange={(next) => set('bhkConfigs', { ...form.bhkConfigs, [label]: next })}
            projectId={projectId}
            resolveProjectId={resolveProjectId}
            floorPlanImage={floorPlanImages?.[label] ?? null}
            onFloorPlanImageChange={(doc) => onFloorPlanImageChange?.(label, doc)}
          />
        ))
      )}

      <SectionHeading>Location</SectionHeading>

      <div className={row}>
        <LabeledField label="Locality" required hint="e.g. Bopal">
          <TextField value={form.locality} onChange={(v) => set('locality', v)} placeholder="e.g. Bopal" />
        </LabeledField>
        <LabeledField label="City" required>
          <TextField value={form.city} onChange={(v) => set('city', v)} placeholder="e.g. Ahmedabad" />
        </LabeledField>
      </div>

      <div className={row}>
        <LabeledField label="State" required>
          <TextField value={form.state} onChange={(v) => set('state', v)} placeholder="e.g. Gujarat" />
        </LabeledField>
        <LabeledField
          label="Pincode"
          required
          hint={
            pincodeStatus === 'locating'
              ? 'Locating…'
              : pincodeStatus === 'notfound'
                ? 'Pincode not found — try the map search below instead'
                : pincodeStatus === 'error'
                  ? 'Could not locate this pincode'
                  : 'Press Enter to focus the map below'
          }
        >
          <TextField
            value={form.pincode}
            onChange={(v) => { set('pincode', v); setPincodeStatus('idle'); }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              void locatePincode();
            }}
            placeholder="e.g. 380058"
          />
        </LabeledField>
      </div>

      <LabeledField label="Landmark" hint="Optional">
        <TextField value={form.landmark} onChange={(v) => set('landmark', v)} placeholder="e.g. Near SP Ring Road" />
      </LabeledField>

      <LabeledField
        label="Exact location"
        required={isAdmin}
        hint={
          isAdmin
            ? 'Search the address and fine-tune the pin — buyers see this exact point on a map'
            : 'Optional — search the address and fine-tune the pin so buyers see the exact point on a map'
        }
      >
        <LocationPicker
          value={{ address: form.address, lat: form.lat, lng: form.lng }}
          onChange={({ address, lat, lng }) => {
            set('address', address);
            set('lat', lat);
            set('lng', lng);
          }}
        />
      </LabeledField>

      <SectionHeading>Project scale</SectionHeading>

      <div className={row}>
        <LabeledField label="Total land area">
          <TextField value={form.landArea} onChange={(v) => set('landArea', v)} placeholder="e.g. 4.8" preview={formatAcres} />
        </LabeledField>
        <LabeledField label="Total number of towers">
          <TextField value={form.totalTowers} onChange={(v) => set('totalTowers', v)} placeholder="e.g. 3" />
        </LabeledField>
      </div>

      <div className={row}>
        <LabeledField label="Total number of floors">
          <TextField value={form.totalFloors} onChange={(v) => set('totalFloors', v)} placeholder="e.g. 15" />
        </LabeledField>
        <LabeledField label="Ownership type">
          <SelectField value={form.ownershipType} onChange={(v) => set('ownershipType', v)} options={ownershipSelectOptions} />
        </LabeledField>
      </div>

      <div className={row}>
        <LabeledField label="Construction status">
          <ChipGroup options={CONSTRUCTION_OPTIONS} value={form.constructionStatus} onChange={(v) => set('constructionStatus', v)} />
        </LabeledField>
        <LabeledField label="Possession date" hint="Leave empty for ready-to-move">
          <MonthYearField
            value={form.possessionDate ? form.possessionDate.slice(0, 7) : ''}
            onChange={(v) => set('possessionDate', v ? `${v}-01` : '')}
          />
        </LabeledField>
      </div>

      <SectionHeading>Commercials</SectionHeading>

      <div className={row}>
        <LabeledField label="Booking / token amount (₹)">
          <TextField value={form.bookingAmount} onChange={(v) => set('bookingAmount', v)} placeholder="e.g. 100000" />
        </LabeledField>
        <LabeledField label="Maintenance charges">
          <TextField value={form.maintenanceCharges} onChange={(v) => set('maintenanceCharges', v)} placeholder="e.g. ₹3.5 / sq.ft / month" />
        </LabeledField>
      </div>

      <LabeledField label="Payment plan" hint="Optional — e.g. Construction-linked, 20:80, subvention">
        <TextField value={form.paymentPlan} onChange={(v) => set('paymentPlan', v)} placeholder="e.g. 20:80 construction-linked plan" />
      </LabeledField>

      <div className="max-w-md">
        <ToggleField
          label="Price negotiable"
          hint="Shown as a badge to buyers"
          checked={form.priceNegotiable}
          onChange={(v) => set('priceNegotiable', v)}
        />
        <ToggleField
          label="Brokerage applicable"
          checked={form.brokerageApplicable}
          onChange={(v) => set('brokerageApplicable', v)}
        />
      </div>

      <SectionHeading>Amenities</SectionHeading>

      <LabeledField label="Amenities">
        <MultiChipGroup options={AMENITY_OPTIONS} values={form.amenities} onChange={(v) => set('amenities', v)} />
      </LabeledField>

      <SectionHeading>Legal & verification</SectionHeading>

      <LabeledField
        label="RERA number"
        hint={variant === 'builder' ? 'CREM verifies this against the state portal before the listing goes live' : undefined}
      >
        <TextField
          value={form.reraNumber}
          onChange={(v) => set('reraNumber', v)}
          placeholder="e.g. PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA12345/070124"
        />
      </LabeledField>

      <LabeledField label="RERA certificate" hint={canAttachMedia ? mediaHint : undefined}>
        {canAttachMedia && onReraCertificatesChange ? (
          <DocumentUploader
            projectId={projectId ?? null}
            resolveProjectId={resolveProjectId}
            purpose="RERA_CERTIFICATE"
            documents={reraCertificates}
            onChange={onReraCertificatesChange}
            buttonLabel="Add RERA certificate"
          />
        ) : (
          <p className="text-sm text-label">The RERA certificate can be uploaded once the project has been saved.</p>
        )}
      </LabeledField>

      <LabeledField label="Approval documents" hint={canAttachMedia ? mediaHint : undefined}>
        {canAttachMedia && onApprovalDocumentsChange ? (
          <DocumentUploader
            projectId={projectId ?? null}
            resolveProjectId={resolveProjectId}
            purpose="APPROVAL_DOCUMENT"
            documents={approvalDocuments}
            onChange={onApprovalDocumentsChange}
            buttonLabel="Add approval document"
          />
        ) : (
          <p className="text-sm text-label">Approval documents can be uploaded once the project has been saved.</p>
        )}
      </LabeledField>

      <LabeledField label="Land title / ownership documents" hint={canAttachMedia ? mediaHint : undefined}>
        {canAttachMedia && onTitleDocumentsChange ? (
          <DocumentUploader
            projectId={projectId ?? null}
            resolveProjectId={resolveProjectId}
            purpose="TITLE_DOCUMENT"
            documents={titleDocuments}
            onChange={onTitleDocumentsChange}
            buttonLabel="Add title document"
          />
        ) : (
          <p className="text-sm text-label">Title documents can be uploaded once the project has been saved.</p>
        )}
      </LabeledField>

      <p className="text-xs text-label bg-black/[0.03] rounded-xl px-3.5 py-3 leading-relaxed">
        A &ldquo;Verified&rdquo; badge appears on your listing once RERA and title documents are checked — this is
        usually the single biggest driver of buyer trust.
      </p>

      <SectionHeading>Media</SectionHeading>

      <LabeledField label="Photos" hint={canAttachMedia ? mediaHint : undefined}>
        {canAttachMedia && onImagesChange ? (
          <ImageUploader
            projectId={projectId ?? null}
            resolveProjectId={resolveProjectId}
            images={images}
            onChange={onImagesChange}
          />
        ) : (
          <p className="text-sm text-label">
            Photos can be added once the project has been saved.
          </p>
        )}
      </LabeledField>

      <div className={row}>
        <LabeledField label="Site / master plan" hint={canAttachMedia ? mediaHint : undefined}>
          {canAttachMedia && onSitePlanChange ? (
            <SingleDocumentUploader
              projectId={projectId ?? null}
              resolveProjectId={resolveProjectId}
              purpose="SITE_PLAN"
              document={sitePlan}
              onChange={onSitePlanChange}
              buttonLabel="Add site plan"
            />
          ) : (
            <p className="text-sm text-label">The site plan can be uploaded once the project has been saved.</p>
          )}
        </LabeledField>
        <LabeledField label="Brochure (PDF)" hint={canAttachMedia ? mediaHint : undefined}>
          {canAttachMedia && onBrochureChange ? (
            <SingleDocumentUploader
              projectId={projectId ?? null}
              resolveProjectId={resolveProjectId}
              purpose="BROCHURE"
              document={brochure}
              onChange={onBrochureChange}
              buttonLabel="Add brochure"
            />
          ) : (
            <p className="text-sm text-label">The brochure can be uploaded once the project has been saved.</p>
          )}
        </LabeledField>
      </div>

      <LabeledField label="Video walkthrough" hint="Optional — paste a link">
        <TextField
          value={form.videoWalkthroughUrl}
          onChange={(v) => set('videoWalkthroughUrl', v)}
          placeholder="e.g. https://youtube.com/watch?v=..."
        />
      </LabeledField>

      <SectionHeading>Contact for enquiries</SectionHeading>

      <div className={row}>
        <LabeledField label="Contact person" required>
          {/* Visually required to match the mockup, but not part of `isValid` —
              see useProjectForm.ts. */}
          <TextField value={form.contactPerson} onChange={(v) => set('contactPerson', v)} placeholder="e.g. Priya Shah" />
        </LabeledField>
        <LabeledField label="Phone" required>
          <TextField value={form.contactPhone} onChange={(v) => set('contactPhone', v)} placeholder="e.g. 98765 43210" />
        </LabeledField>
      </div>

      <div className={row}>
        <LabeledField label="Email" hint="Optional">
          <TextField value={form.contactEmail} onChange={(v) => set('contactEmail', v)} placeholder="e.g. sales@project.com" />
        </LabeledField>
        <LabeledField label="Site visit availability" hint="Optional — e.g. Daily 10am–6pm">
          <TextField
            value={form.siteVisitAvailability}
            onChange={(v) => set('siteVisitAvailability', v)}
            placeholder="e.g. Daily, 10am–6pm"
          />
        </LabeledField>
      </div>

      {isAdmin && (
        <LabeledField label="Internal review notes" hint="Optional — not shown to buyers">
          <TextAreaField
            value={form.reviewNotes}
            onChange={(v) => set('reviewNotes', v)}
            placeholder="Anything the review team should know about this listing"
          />
        </LabeledField>
      )}
    </>
  );
}
