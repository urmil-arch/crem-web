import { useState } from 'react';

import { formatRupeeRange } from '../../lib/format';
import { FACING_LABEL, FURNISHING_LABEL } from './useProjectForm';
import { isImageFile } from '../../lib/utils';
import { MediaPreviewModal, type PreviewItem } from './MediaPreviewModal';
import type { ApiProject } from '../../services/projectsApi';

/**
 * "Configurations" section for the "stone" project page — a tab-switcher
 * across `project.unitTypes` (real per-configuration data added to
 * `ApiProject` this session), not the mockup's hardcoded 2/3 BHK sample.
 *
 * Each tab shows: pricing (min/max + per-sqft), the area triple (carpet /
 * built-up / super built-up), inventory (total/sold/floors + a percent-booked
 * bar) and layout details (facing/furnishing/bathrooms), plus a floor-plan
 * panel on the right.
 *
 * Bathrooms is per-configuration (`cfg.baths`, `ApiProject.unitTypes[].baths`)
 * like everything else here, falling back to the project-level `project.baths`
 * only for listings saved before per-config bathrooms existed.
 *
 * The floor-plan panel renders the real uploaded file (`cfg.floorPlanImage`,
 * `MediaPurpose.FLOOR_PLAN`) when one exists — a real bug fix, 2026-08-11: a
 * builder-uploaded floor plan used to vanish, since the field was fake
 * client-only state that never persisted anywhere (see `BhkConfigCard.tsx`'s
 * old history). This was previously a deliberate, permanent placeholder;
 * it no longer is. Falls back to the same placeholder pattern for a
 * configuration with no floor plan uploaded yet.
 *
 * Both the floor plan and the brochure download open `MediaPreviewModal` in
 * place instead of a new tab (2026-08-11, per explicit request covering
 * every media link above the History section).
 */
export function ConfigurationsSection({ project }: { project: ApiProject }) {
  const [active, setActive] = useState(0);
  const [previewItems, setPreviewItems] = useState<PreviewItem[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string | undefined>(undefined);

  function openPreview(item: PreviewItem, title: string) {
    setPreviewItems([item]);
    setPreviewIndex(0);
    setPreviewTitle(title);
  }

  const configs = project.unitTypes;
  const cfg = configs[active];
  if (!cfg) return null;

  const soldPercent = cfg.totalUnits > 0 ? Math.round((cfg.soldUnits / cfg.totalUnits) * 100) : null;
  const areaTriple: { label: string; value: number | undefined }[] = [
    { label: 'Carpet', value: cfg.carpetAreaSqft },
    { label: 'Built-up', value: cfg.builtUpAreaSqft },
    { label: 'Super built-up', value: cfg.superBuiltUpAreaSqft },
  ];

  return (
    <div>
      <div className="flex items-end justify-between gap-8 mb-5 flex-wrap">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-1.5">Configurations</h2>
          <div className="text-[15px] text-stone-muted">Each type has its own pricing, area and inventory</div>
        </div>
        <div className="flex gap-2">
          {configs.map((c, index) => {
            const on = index === active;
            return (
              <button
                key={`${c.bhk}-${index}`}
                type="button"
                onClick={() => setActive(index)}
                className={`px-5 py-2.5 text-sm border transition ${
                  on
                    ? 'font-semibold border-stone-ink bg-stone-ink text-white'
                    : 'font-normal border-stone-border bg-stone-card text-stone-ink-soft'
                }`}
              >
                {c.bhk} BHK
              </button>
            );
          })}
        </div>
      </div>

      <div className="border border-stone-border bg-stone-card grid grid-cols-1 lg:grid-cols-[1fr_360px]">
        <div className="p-8 flex flex-col gap-[30px]">
          <div>
            <SectionLabel>Pricing</SectionLabel>
            <div className="grid grid-cols-2 gap-7">
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Price range</div>
                <div className="font-mono text-2xl font-semibold tracking-tight text-stone-ink">
                  {formatRupeeRange({ min: cfg.priceMin, max: cfg.priceMax })}
                </div>
              </div>
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Price per sq.ft</div>
                <div className="font-mono text-2xl font-semibold tracking-tight text-stone-ink">
                  {formatRupeeRange({ min: cfg.pricePerSqftMin, max: cfg.pricePerSqftMax })}
                </div>
              </div>
            </div>
          </div>

          <div>
            <SectionLabel>Area</SectionLabel>
            <div className="grid grid-cols-3 gap-px bg-stone-hairline-soft border border-stone-hairline-soft">
              {areaTriple.map((entry) => (
                <div key={entry.label} className="bg-stone-card p-4">
                  <div className="text-[13px] text-stone-muted">{entry.label}</div>
                  <div className="font-mono text-lg text-stone-ink mt-1.5">
                    {entry.value != null ? `${entry.value.toLocaleString('en-IN')} sq.ft` : '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>Inventory</SectionLabel>
            <div className="grid grid-cols-3 gap-7">
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Total units</div>
                <div className="font-mono text-lg text-stone-ink">{cfg.totalUnits}</div>
              </div>
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Units sold</div>
                <div className="font-mono text-lg text-stone-ink">{cfg.soldUnits}</div>
              </div>
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Floors available on</div>
                <div className="font-mono text-lg text-stone-ink">{cfg.floorsAvailable ?? '—'}</div>
              </div>
            </div>
            {soldPercent != null && (
              <>
                <div className="mt-4 h-1.5 bg-stone-hairline-soft">
                  <div className="h-1.5 bg-accent-blue" style={{ width: `${soldPercent}%` }} />
                </div>
                <div className="mt-2 text-[13px] text-stone-faint">
                  {soldPercent}% of this configuration booked
                </div>
              </>
            )}
          </div>

          <div>
            <SectionLabel>Layout details</SectionLabel>
            <div className="grid grid-cols-3 gap-7">
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Facing</div>
                <div className="text-[17px] text-stone-ink">{cfg.facing ? FACING_LABEL[cfg.facing] : '—'}</div>
              </div>
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Furnishing</div>
                <div className="text-[17px] text-stone-ink">
                  {cfg.furnishing ? FURNISHING_LABEL[cfg.furnishing] : '—'}
                </div>
              </div>
              <div>
                <div className="text-[13px] text-stone-muted mb-1.5">Bathrooms</div>
                <div className="text-[17px] text-stone-ink">{cfg.baths ?? project.baths ?? '—'}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t lg:border-t-0 lg:border-l border-stone-hairline-soft bg-stone-plate p-8 flex flex-col">
          <SectionLabel>Floor plan — {cfg.bhk} BHK</SectionLabel>
          {cfg.floorPlanImage ? (
            isImageFile(cfg.floorPlanImage.mimeType, cfg.floorPlanImage.url) ? (
              <button
                type="button"
                onClick={() => openPreview(cfg.floorPlanImage!, `Floor plan — ${cfg.bhk} BHK`)}
                className="flex-1 min-h-[250px] block w-full"
              >
                <img
                  src={cfg.floorPlanImage.url}
                  alt={`Floor plan — ${cfg.bhk} BHK`}
                  className="w-full h-full object-cover"
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openPreview(cfg.floorPlanImage!, `Floor plan — ${cfg.bhk} BHK`)}
                className="flex-1 min-h-[250px] flex flex-col items-center justify-center text-center gap-2 hover:bg-stone-card/60 transition"
              >
                <span className="text-[26px] text-[#9A948B]">▤</span>
                <span className="text-xs font-mono text-stone-muted">Open floor plan (PDF)</span>
              </button>
            )
          ) : (
            <div
              className="flex-1 min-h-[250px] flex items-center justify-center text-center px-5 font-mono text-xs text-[#9A948B]"
              style={{ backgroundImage: 'repeating-linear-gradient(135deg, #E7E3DC 0 10px, #F1EEE8 10px 20px)' }}
            >
              Floor plan — {cfg.bhk} BHK
              {cfg.carpetAreaSqft != null && (
                <>
                  <br />
                  {cfg.carpetAreaSqft.toLocaleString('en-IN')} sq.ft carpet
                </>
              )}
            </div>
          )}
          <div className="mt-4 text-[13px] text-stone-faint">
            Compare all configurations side by side in the brochure.
          </div>
          {project.brochure && (
            <button
              type="button"
              onClick={() => openPreview(project.brochure!, 'Brochure')}
              className="mt-3.5 p-3 border border-stone-ink text-stone-ink text-sm font-semibold text-center block w-full"
            >
              Download brochure (PDF)
            </button>
          )}
        </div>
      </div>

      <MediaPreviewModal
        items={previewItems}
        index={previewIndex}
        title={previewTitle}
        onClose={() => setPreviewIndex(null)}
      />
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-widest text-stone-label mb-3.5">{children}</div>
  );
}
