import { useState } from 'react';
import { Play } from 'lucide-react';
import type { ApiProject } from '../../services/projectsApi';
import { isImageFile } from '../../lib/utils';
import { track, projectContext, type ActivityType } from '../../services/activityApi';
import { MediaPreviewModal, type PreviewItem } from './MediaPreviewModal';

const PLACEHOLDER_PATTERN = 'repeating-linear-gradient(135deg, #E7E3DC 0 10px, #F1EEE8 10px 20px)';

/**
 * "Media" section for the "stone" project page — a 4-tile grid: photos, site
 * plan, brochure, video walkthrough. Every tile with a real file/link opens
 * `MediaPreviewModal` in place instead of a new tab — per explicit request,
 * 2026-08-11, for every media link above the History section (the mosaic
 * hero gallery keeps its own separate, pre-existing lightbox).
 *
 * The Photos tile previously didn't link anywhere at all — it now opens the
 * same preview, cycling through every uploaded photo, which the mosaic
 * gallery above already does too; this is a second, independent entry point
 * to the same pictures, not a replacement for that gallery.
 */
export function MediaSection({ project }: { project: ApiProject }) {
  const [previewItems, setPreviewItems] = useState<PreviewItem[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string | undefined>(undefined);

  /**
   * Opening a media tile is a deliberate act, not a page load — a buyer who studies the
   * floor-plan brochure or watches the walkthrough is telling the recommender considerably more
   * than one who scrolled past. These three carry weights of 2.0-3.0 in the ledger, against 1.0
   * for a view, and until now none of them was ever emitted by this app at all.
   *
   * `track` buffers and is a no-op for anyone who is not a signed-in buyer, so this costs no
   * request of its own and needs no auth check here.
   */
  function openPreview(items: PreviewItem[], index: number, title: string, signal: ActivityType) {
    track(signal, project._id, projectContext(project, 'project_media'));
    setPreviewItems(items);
    setPreviewIndex(index);
    setPreviewTitle(title);
  }

  const cover = project.images[0];
  const sitePlanIsImage = project.sitePlan && isImageFile(project.sitePlan.mimeType, project.sitePlan.url);

  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight text-stone-ink mb-1.5">Media</h2>
      <div className="text-[15px] text-stone-muted mb-5">Photos, plans and walkthrough</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <button
          type="button"
          disabled={!cover}
          onClick={() => cover && openPreview(project.images.map((i) => ({ url: i.url })), 0, 'Photos', 'GALLERY')}
          className="border border-stone-border bg-stone-card text-left disabled:cursor-default"
        >
          {cover ? (
            <img src={cover.url} alt="" loading="lazy" className="h-[150px] w-full object-cover" />
          ) : (
            <div className="h-[150px]" style={{ backgroundImage: PLACEHOLDER_PATTERN }} />
          )}
          <div className="p-[18px]">
            <div className="text-[15px] font-semibold text-stone-ink">Photos</div>
            <div className="text-[13px] text-stone-faint mt-1">
              {project.images.length > 0 ? `${project.images.length} image${project.images.length === 1 ? '' : 's'} uploaded` : 'No photos yet'}
            </div>
          </div>
        </button>

        {project.sitePlan ? (
          <button
            type="button"
            onClick={() => openPreview([project.sitePlan!], 0, 'Site / master plan', 'GALLERY')}
            className="border border-stone-border bg-stone-card text-left"
          >
            {sitePlanIsImage ? (
              <img src={project.sitePlan.url} alt="" loading="lazy" className="h-[150px] w-full object-cover" />
            ) : (
              <div className="h-[150px] bg-stone-plate flex items-center justify-center text-[26px] text-[#C3C0BA]">▤</div>
            )}
            <div className="p-[18px]">
              <div className="text-[15px] font-semibold text-stone-ink">Site / master plan</div>
              <div className="text-[13px] text-stone-faint mt-1">1 file · uploaded</div>
            </div>
          </button>
        ) : (
          <div className="border border-stone-border bg-stone-card">
            <div className="h-[150px]" style={{ backgroundImage: PLACEHOLDER_PATTERN }} />
            <div className="p-[18px]">
              <div className="text-[15px] font-semibold text-stone-ink">Site / master plan</div>
              <div className="text-[13px] text-stone-faint mt-1">Not added yet</div>
            </div>
          </div>
        )}

        {project.brochure ? (
          <button
            type="button"
            onClick={() => openPreview([project.brochure!], 0, 'Brochure', 'BROCHURE')}
            className="border border-stone-border bg-stone-card text-left"
          >
            <div className="h-[150px] bg-stone-plate flex items-center justify-center text-[26px] text-[#C3C0BA]">▤</div>
            <div className="p-[18px]">
              <div className="text-[15px] font-semibold text-stone-ink">Brochure</div>
              <div className="text-[13px] text-stone-faint mt-1">
                {`PDF${project.brochure.size ? ` · ${(project.brochure.size / (1024 * 1024)).toFixed(1)} MB` : ''}`}
              </div>
            </div>
          </button>
        ) : (
          <div className="border border-stone-border bg-stone-card">
            <div className="h-[150px] bg-stone-plate flex items-center justify-center text-[26px] text-[#C3C0BA]">▤</div>
            <div className="p-[18px]">
              <div className="text-[15px] font-semibold text-stone-ink">Brochure</div>
              <div className="text-[13px] text-stone-faint mt-1">Not added yet</div>
            </div>
          </div>
        )}

        {project.videoWalkthroughUrl ? (
          <button
            type="button"
            onClick={() => openPreview([{ url: project.videoWalkthroughUrl! }], 0, 'Video walkthrough', 'VIDEO')}
            className="border border-stone-border bg-stone-card text-left"
          >
            <div className="h-[150px] bg-stone-ink flex items-center justify-center text-white">
              <Play size={24} fill="currentColor" />
            </div>
            <div className="p-[18px]">
              <div className="text-[15px] font-semibold text-stone-ink">Video walkthrough</div>
              <div className="text-[13px] text-stone-faint mt-1">Watch video</div>
            </div>
          </button>
        ) : (
          <div className="border border-stone-border bg-stone-card">
            <div className="h-[150px] bg-stone-ink flex items-center justify-center text-white">
              <Play size={24} fill="currentColor" />
            </div>
            <div className="p-[18px]">
              <div className="text-[15px] font-semibold text-stone-ink">Video walkthrough</div>
              <div className="text-[13px] text-stone-faint mt-1">Not added yet</div>
            </div>
          </div>
        )}
      </div>

      <MediaPreviewModal
        items={previewItems}
        index={previewIndex}
        title={previewTitle}
        onClose={() => setPreviewIndex(null)}
        onIndexChange={setPreviewIndex}
      />
    </div>
  );
}
