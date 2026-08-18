import {
  LabeledField, TextField, TextAreaField, SelectField, CheckboxField,
} from '../ui/FormControls';
import { RepeatableRows } from '../ui/RepeatableRows';
import { SitePhotoUploader } from './SitePhotoUploader';
import { computeOverallScore } from './useReportForm';
import type { ConstructionStageRow, DeliveryRecordRow, FindingRow, ReportFormState } from './useReportForm';
import {
  CONFIDENCE_LABELS, STAGE_STATUS_LABELS, DELIVERY_STATUS_LABELS, FINDING_TYPE_LABELS,
  type ConfidenceLevel, type StageStatus, type DeliveryStatus, type FindingType,
} from '../../services/reportsApi';

/**
 * The checklist form's fields, one section per card on the buyer-facing
 * report screen it replaces: Overall Assessment, Trust Scores, Construction
 * Progress & Stages, Materials Checklist, RERA & Compliance, Delivery
 * Record, Complaints & Legal, Site Visit & Findings. The project picker and
 * status/publish controls are page-level (`ReportEditor`), not here — this
 * component only owns the sections above and below it.
 */

const CONFIDENCE_OPTIONS = Object.entries(CONFIDENCE_LABELS).map(([value, label]) => ({ value, label }));
const STAGE_STATUS_OPTIONS = Object.entries(STAGE_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const DELIVERY_STATUS_OPTIONS = Object.entries(DELIVERY_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const FINDING_TYPE_OPTIONS = Object.entries(FINDING_TYPE_LABELS).map(([value, label]) => ({ value, label }));

interface Props {
  form: ReportFormState;
  set: <K extends keyof ReportFormState>(key: K, value: ReportFormState[K]) => void;
}

export function ReportForm({ form, set }: Props) {
  return (
    <div>
      <p className="text-sm font-semibold text-dark mb-3">Overall assessment</p>
      <div className="grid grid-cols-3 gap-3">
        <LabeledField label="Overall score" hint="Auto-calculated from trust scores">
          <TextField type="number" value={String(computeOverallScore(form.trustScores))} onChange={() => {}} disabled />
        </LabeledField>
        <LabeledField label="Confidence" required>
          <SelectField
            value={form.confidenceLevel}
            onChange={(v) => set('confidenceLevel', v as ConfidenceLevel)}
            options={CONFIDENCE_OPTIONS}
          />
        </LabeledField>
        <LabeledField label="As of date" required>
          <TextField type="date" value={form.asOfDate} onChange={(v) => set('asOfDate', v)} />
        </LabeledField>
      </div>

      <p className="text-sm font-semibold text-dark mb-3 mt-6">Trust scores</p>
      <RepeatableRows
        items={form.trustScores}
        onChange={(items) => set('trustScores', items)}
        makeEmptyRow={() => ({ label: '', score: '' })}
        addLabel="Add trust score"
        emptyHint="e.g. Materials, RERA Compliance, Delivery Record, Legal Standing, Site Visit."
        renderRow={(row, update) => (
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <LabeledField label="Label">
                <TextField value={row.label} onChange={(v) => update({ label: v })} placeholder="e.g. Materials" />
              </LabeledField>
            </div>
            <LabeledField label="Score" hint="0–10">
              <TextField type="number" value={row.score} onChange={(v) => update({ score: v })} />
            </LabeledField>
          </div>
        )}
      />

      <p className="text-sm font-semibold text-dark mb-3 mt-6">Construction progress</p>
      <LabeledField label="Overall completion" required hint="0–100%">
        <TextField
          type="number"
          value={form.constructionProgressPercent}
          onChange={(v) => set('constructionProgressPercent', v)}
          placeholder="e.g. 58"
        />
      </LabeledField>
      <RepeatableRows
        items={form.constructionStages}
        onChange={(items) => set('constructionStages', items)}
        makeEmptyRow={(): ConstructionStageRow => ({ label: '', status: 'PENDING', dateLabel: '' })}
        addLabel="Add stage"
        renderRow={(row, update) => (
          <div className="grid grid-cols-3 gap-3">
            <LabeledField label="Stage">
              <TextField value={row.label} onChange={(v) => update({ label: v })} placeholder="e.g. Foundation & basement" />
            </LabeledField>
            <LabeledField label="Status">
              <SelectField value={row.status} onChange={(v) => update({ status: v as StageStatus })} options={STAGE_STATUS_OPTIONS} />
            </LabeledField>
            <LabeledField label="Date label" hint="Free text, e.g. 'Q3 2025'">
              <TextField value={row.dateLabel} onChange={(v) => update({ dateLabel: v })} />
            </LabeledField>
          </div>
        )}
      />

      <p className="text-sm font-semibold text-dark mb-3 mt-6">Materials checklist</p>
      <RepeatableRows
        items={form.materials}
        onChange={(items) => set('materials', items)}
        makeEmptyRow={() => ({ icon: '', name: '', spec: '', verified: true })}
        addLabel="Add material"
        renderRow={(row, update) => (
          <div className="grid grid-cols-2 gap-3">
            <LabeledField label="Icon" hint="Material icon name, e.g. 'handyman'">
              <TextField value={row.icon} onChange={(v) => update({ icon: v })} />
            </LabeledField>
            <LabeledField label="Name">
              <TextField value={row.name} onChange={(v) => update({ name: v })} placeholder="e.g. UltraTech OPC 53 Grade" />
            </LabeledField>
            <div className="col-span-2">
              <LabeledField label="Spec">
                <TextField value={row.spec} onChange={(v) => update({ spec: v })} placeholder="e.g. Cement · IS 12269" />
              </LabeledField>
            </div>
            <CheckboxField label="Verified" checked={row.verified} onChange={(v) => update({ verified: v })} />
          </div>
        )}
      />

      <p className="text-sm font-semibold text-dark mb-3 mt-6">RERA & compliance</p>
      <RepeatableRows
        items={form.reraCompliance}
        onChange={(items) => set('reraCompliance', items)}
        makeEmptyRow={() => ({ label: '', value: '', highlight: false })}
        addLabel="Add row"
        renderRow={(row, update) => (
          <div className="grid grid-cols-2 gap-3">
            <LabeledField label="Label">
              <TextField value={row.label} onChange={(v) => update({ label: v })} placeholder="e.g. Registration No." />
            </LabeledField>
            <LabeledField label="Value">
              <TextField value={row.value} onChange={(v) => update({ value: v })} placeholder="e.g. GJ/AHM/2021/00482" />
            </LabeledField>
            <CheckboxField label="Highlight (green)" checked={row.highlight} onChange={(v) => update({ highlight: v })} />
          </div>
        )}
      />

      <p className="text-sm font-semibold text-dark mb-3 mt-6">Builder&rsquo;s delivery record</p>
      <RepeatableRows
        items={form.deliveryRecords}
        onChange={(items) => set('deliveryRecords', items)}
        makeEmptyRow={(): DeliveryRecordRow => ({ projectLabel: '', detail: '', status: 'TRACKING', badgeText: '', isCurrentProject: false })}
        addLabel="Add project"
        emptyHint="Add the builder's track record on this and other projects."
        renderRow={(row, update) => (
          <div className="grid grid-cols-2 gap-3">
            <LabeledField label="Project">
              <TextField value={row.projectLabel} onChange={(v) => update({ projectLabel: v })} placeholder="e.g. Rivca Heights — Ahmedabad" />
            </LabeledField>
            <LabeledField label="Status">
              <SelectField value={row.status} onChange={(v) => update({ status: v as DeliveryStatus })} options={DELIVERY_STATUS_OPTIONS} />
            </LabeledField>
            <div className="col-span-2">
              <LabeledField label="Detail">
                <TextField
                  value={row.detail}
                  onChange={(v) => update({ detail: v })}
                  placeholder="e.g. Promised Dec 2020 · Delivered Dec 2020"
                />
              </LabeledField>
            </div>
            <LabeledField label="Badge text">
              <TextField value={row.badgeText} onChange={(v) => update({ badgeText: v })} placeholder="e.g. On time" />
            </LabeledField>
            <CheckboxField
              label="This is the current project"
              checked={row.isCurrentProject}
              onChange={(v) => update({ isCurrentProject: v })}
            />
          </div>
        )}
      />

      <p className="text-sm font-semibold text-dark mb-3 mt-6">Complaints & legal cases</p>
      <div className="grid grid-cols-2 gap-3">
        <LabeledField label="Active cases">
          <TextField type="number" value={form.complaintsActiveCases} onChange={(v) => set('complaintsActiveCases', v)} />
        </LabeledField>
        <LabeledField label="Resolved cases">
          <TextField type="number" value={form.complaintsResolvedCases} onChange={(v) => set('complaintsResolvedCases', v)} />
        </LabeledField>
      </div>
      <LabeledField label="Source note" hint="e.g. RERA Gujarat public records & consumer forum database">
        <TextAreaField value={form.complaintsSourceNote} onChange={(v) => set('complaintsSourceNote', v)} rows={2} />
      </LabeledField>

      <p className="text-sm font-semibold text-dark mb-3 mt-6">CREM site visit</p>
      <div className="grid grid-cols-2 gap-3">
        <LabeledField label="Inspector name">
          <TextField value={form.inspectorName} onChange={(v) => set('inspectorName', v)} placeholder="e.g. Ankit Patel" />
        </LabeledField>
        <LabeledField label="Inspector role">
          <TextField value={form.inspectorRole} onChange={(v) => set('inspectorRole', v)} placeholder="e.g. Sr. Field Engineer" />
        </LabeledField>
      </div>
      <LabeledField label="Visit date">
        <TextField type="date" value={form.visitDate} onChange={(v) => set('visitDate', v)} />
      </LabeledField>
      <RepeatableRows
        items={form.findings}
        onChange={(items) => set('findings', items)}
        makeEmptyRow={(): FindingRow => ({ type: 'OK', label: '', detail: '' })}
        addLabel="Add finding"
        renderRow={(row, update) => (
          <div className="grid grid-cols-3 gap-3">
            <LabeledField label="Type">
              <SelectField value={row.type} onChange={(v) => update({ type: v as FindingType })} options={FINDING_TYPE_OPTIONS} />
            </LabeledField>
            <div className="col-span-2">
              <LabeledField label="Label">
                <TextField value={row.label} onChange={(v) => update({ label: v })} placeholder="e.g. Floors complete" />
              </LabeledField>
            </div>
            <div className="col-span-3">
              <LabeledField label="Detail">
                <TextAreaField value={row.detail} onChange={(v) => update({ detail: v })} rows={2} placeholder="e.g. B+G + floors 1–7 of 12" />
              </LabeledField>
            </div>
          </div>
        )}
      />

      <LabeledField label="Site visit photos" hint="Shown in the CREM Site Visit card, below the findings">
        <SitePhotoUploader photos={form.sitePhotos} onChange={(photos) => set('sitePhotos', photos)} />
      </LabeledField>
    </div>
  );
}
