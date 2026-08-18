import {
  LabeledField, TextField, RangeField, SelectField,
} from '../ui/FormControls';
import { formatLakhsCrore, formatRupees, formatSqft } from '../../lib/format';
import { FACING_OPTIONS, FURNISHING_OPTIONS, type BhkConfigState } from './useProjectForm';
import { FloorPlanUploader } from './FloorPlanUploader';
import type { ProjectDocument } from '../../services/projectsApi';

/**
 * One card per BHK type selected in "Unit configurations" — a 2 BHK and a
 * 4 BHK are rarely the same size or price, so each gets its own pricing,
 * area, inventory and layout rather than one flat range for the whole
 * project. Mirrors the reference mockup's per-card internal grouping:
 * Pricing / Area / Inventory / Layout details / Floor plan image.
 */

const subheading = 'text-xs font-semibold text-label uppercase tracking-wide mb-2 mt-4 first:mt-0';

interface Props {
  label: string;
  value: BhkConfigState;
  onChange: (next: BhkConfigState) => void;
  /** Present once the project exists — the floor plan needs an id to attach to. */
  projectId?: string;
  /** See ProjectForm — creates the listing on demand so media can attach during creation. */
  resolveProjectId?: () => Promise<string>;
  floorPlanImage?: ProjectDocument | null;
  onFloorPlanImageChange?: (doc: ProjectDocument | null) => void;
}

const FACING_SELECT_OPTIONS = FACING_OPTIONS.map((o) => ({ value: o, label: o }));
const FURNISHING_SELECT_OPTIONS = FURNISHING_OPTIONS.map((o) => ({ value: o, label: o }));

export function BhkConfigCard({
  label, value, onChange, projectId, resolveProjectId, floorPlanImage = null, onFloorPlanImageChange,
}: Props) {
  function set<K extends keyof BhkConfigState>(key: K, v: BhkConfigState[K]) {
    onChange({ ...value, [key]: v });
  }

  // 'label' is a display string like '2 BHK'/'5+ BHK' — parseInt stops at the
  // first non-digit, same extraction useProjectForm.ts's toPayload already
  // relies on for this exact label shape.
  const bhk = parseInt(label, 10);
  const canAttachMedia = Boolean(projectId) || Boolean(resolveProjectId);
  const mediaHint = projectId
    ? 'Uploaded straight to storage'
    : 'Saved as a draft automatically, then uploaded straight to storage';

  return (
    <div className="relative mt-4 rounded-2xl border border-black/[0.08] bg-white p-5">
      <span className="absolute -top-3 left-4 rounded-full bg-dark px-3 py-1 text-xs font-bold text-white">
        {label}
      </span>

      <p className={subheading}>Pricing</p>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">
        <LabeledField label="Price range" required hint="Entered in lakhs, stored in rupees">
          <RangeField
            minValue={value.priceMin} onMinChange={(v) => set('priceMin', v)} minPlaceholder="72 (lakhs)"
            maxValue={value.priceMax} onMaxChange={(v) => set('priceMax', v)} maxPlaceholder="92 (lakhs)"
            preview={formatLakhsCrore}
          />
        </LabeledField>
        <LabeledField label="Price per sq.ft">
          <RangeField
            minValue={value.pricePerSqftMin} onMinChange={(v) => set('pricePerSqftMin', v)} minPlaceholder="5100"
            maxValue={value.pricePerSqftMax} onMaxChange={(v) => set('pricePerSqftMax', v)} maxPlaceholder="5800"
            preview={formatRupees}
          />
        </LabeledField>
      </div>

      <p className={subheading}>Area</p>
      <div className="grid grid-cols-3 gap-3">
        <LabeledField label="Carpet">
          <TextField value={value.carpetArea} onChange={(v) => set('carpetArea', v)} placeholder="1150" preview={formatSqft} />
        </LabeledField>
        <LabeledField label="Built-up">
          <TextField value={value.builtUpArea} onChange={(v) => set('builtUpArea', v)} placeholder="1260" preview={formatSqft} />
        </LabeledField>
        <LabeledField label="Super built-up">
          <TextField value={value.superBuiltUpArea} onChange={(v) => set('superBuiltUpArea', v)} placeholder="1380" preview={formatSqft} />
        </LabeledField>
      </div>

      <p className={subheading}>Inventory</p>
      <div className="grid grid-cols-3 gap-3">
        <LabeledField label="Total units">
          <TextField value={value.totalUnits} onChange={(v) => set('totalUnits', v)} placeholder="e.g. 40" />
        </LabeledField>
        <LabeledField label="Units sold">
          <TextField value={value.soldUnits} onChange={(v) => set('soldUnits', v)} placeholder="e.g. 18" />
        </LabeledField>
        <LabeledField label="Floors avail. on" hint="e.g. 2–15">
          <TextField value={value.floorsAvailable} onChange={(v) => set('floorsAvailable', v)} placeholder="e.g. 2–15" />
        </LabeledField>
      </div>

      <p className={subheading}>Layout details</p>
      <div className="grid grid-cols-3 gap-3">
        <LabeledField label="Bathrooms">
          <TextField value={value.baths} onChange={(v) => set('baths', v)} placeholder="e.g. 2" />
        </LabeledField>
        <LabeledField label="Facing">
          <SelectField value={value.facing} onChange={(v) => set('facing', v)} options={FACING_SELECT_OPTIONS} />
        </LabeledField>
        <LabeledField label="Furnishing">
          <SelectField value={value.furnishing} onChange={(v) => set('furnishing', v)} options={FURNISHING_SELECT_OPTIONS} />
        </LabeledField>
      </div>

      <LabeledField label="Floor plan image" hint={canAttachMedia ? mediaHint : undefined}>
        {canAttachMedia && onFloorPlanImageChange ? (
          <FloorPlanUploader
            projectId={projectId ?? null}
            resolveProjectId={resolveProjectId}
            bhk={bhk}
            document={floorPlanImage}
            onChange={onFloorPlanImageChange}
          />
        ) : (
          <p className="text-sm text-label">The floor plan can be uploaded once the project has been saved.</p>
        )}
      </LabeledField>
    </div>
  );
}
