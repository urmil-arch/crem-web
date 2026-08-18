import { useEffect, useRef } from 'react';

/**
 * The fold's ground: an apartment floor plan, drawn line by line as though a
 * draughtsman were putting it down, then measured.
 *
 * It replaces the film that used to sit here (still on the page, whole, at the
 * foot in `FilmShowcase`) and the abstract plot grid that briefly replaced it.
 * A graticule reads as texture; a floor plan reads as the thing CREM actually
 * checks — walls, door swings, a balcony, the room you would stand in on a site
 * visit.
 *
 * The plan is HAND-AUTHORED, not generated. A procedural floor plan puts doors
 * in cupboards and leaves rooms with no way in; the geometry below is a real
 * 3BHK layout — living, kitchen, two bedrooms, two baths, balcony — laid out in
 * a 1200x820 unit box and scaled to whatever viewport it is given. What
 * responds to size is how much of it you see: on a phone the plan is scaled to
 * its width and cropped vertically, on a desktop it sits whole in the right
 * two-thirds where the copy is not.
 *
 * Canvas rather than SVG: the plan draws itself in, is measured on a loop, and
 * parallaxes with the pointer — a few hundred strokes redrawn per frame is an
 * immediate-mode job, where the same thing in SVG is a few hundred DOM nodes.
 *
 * Motion, in order of how loud it is:
 *   draw     walls, then partitions, then fixtures, over ~2.6s on load
 *   checked  a room's corner ticks land every ~11s, on an unseen timer, and stay
 *   drift    the whole plan leans a few pixels toward the pointer
 *
 * Under `prefers-reduced-motion` none of it runs: the plan is drawn once, fully
 * checked, and left alone. Same when the tab is hidden — the loop stops rather
 * than burning battery in a background tab.
 */

const BONE = '236, 238, 241';

/** The plan's own coordinate box. Every number below is in these units. */
const PLAN_W = 1200;
const PLAN_H = 820;

type Seg = [number, number, number, number];

/** Outer envelope and the structural walls — the heaviest line on the sheet. */
const WALLS: Seg[] = [
  [40, 40, 1160, 40],
  [1160, 40, 1160, 780],
  [1160, 780, 40, 780],
  [40, 780, 40, 40],
];

/** Interior partitions. Gaps in these runs are doorways; the arcs below swing into them. */
const PARTITIONS: Seg[] = [
  // living / kitchen
  [520, 40, 520, 210],
  [520, 300, 520, 430],
  // kitchen / passage
  [520, 430, 880, 430],
  // bedroom 1 (top right)
  [880, 40, 880, 300],
  [880, 300, 1160, 300],
  // bath 1
  [880, 300, 880, 430],
  // passage / bedroom 2
  [520, 600, 1160, 600],
  [820, 600, 820, 780],
  // bath 2
  [820, 690, 1160, 690],
  // balcony
  [40, 600, 380, 600],
  [380, 600, 380, 780],
];

/** Door swings: centre, radius, start and end angle in radians. */
const DOORS: [number, number, number, number, number][] = [
  [520, 210, 90, -Math.PI / 2, 0],
  [880, 300, 84, Math.PI, (3 * Math.PI) / 2],
  [700, 600, 88, -Math.PI / 2, 0],
  [1000, 690, 76, Math.PI / 2, Math.PI],
  [380, 690, 80, 0, Math.PI / 2],
];

/** Windows: a run of outer wall drawn as a double line instead of a single. */
const WINDOWS: Seg[] = [
  [150, 40, 380, 40],
  [640, 40, 800, 40],
  [1160, 130, 1160, 250],
  [1160, 700, 1160, 760],
  [120, 780, 300, 780],
];

/** Fixtures, in the order a plan is usually dressed: beds, seating, counters, sanitary. */
const FIXTURES: Seg[] = [
  // bed, bedroom 1
  [960, 90, 1120, 240],
  [960, 90, 1120, 130],
  // bed, bedroom 2
  [880, 660, 1040, 780],
  // sofa + table, living
  [90, 180, 130, 400],
  [200, 240, 420, 340],
  // kitchen counter, an L
  [560, 80, 600, 400],
  [560, 80, 840, 120],
  // dining
  [640, 230, 800, 330],
];

/** Sanitary and round furniture. */
const CIRCLES: [number, number, number][] = [
  [930, 360, 26],
  [1000, 360, 20],
  [900, 740, 24],
  [960, 740, 18],
];

/** Room labels, positioned by hand so none sits on a wall. */
const LABELS: [number, number, string, string][] = [
  [150, 470, 'LIVING', '4.6 × 5.2'],
  [600, 250, 'KITCHEN', '3.0 × 3.8'],
  [960, 170, 'BEDROOM 1', '3.6 × 4.2'],
  [920, 370, 'BATH', '1.8 × 2.4'],
  [890, 650, 'BEDROOM 2', '3.4 × 3.9'],
  [1010, 745, 'BATH', '1.6 × 2.0'],
  [130, 700, 'BALCONY', '1.5 × 4.0'],
  [600, 520, 'PASSAGE', ''],
];

export function SitePlanBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const context2d = canvasEl.getContext('2d');
    if (!context2d) return;

    // Narrowed once, then used by every closure below: TypeScript re-widens a
    // ref inside nested functions and threading the check through each of them
    // would be noise.
    const cv: HTMLCanvasElement = canvasEl;
    const ctx: CanvasRenderingContext2D = context2d;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let frame = 0;
    let start = 0;
    /** Rooms the measure line has already cleared. Latches — checked stays checked. */
    const checked = new Set<string>();
    const pointer = { targetX: 0, targetY: 0, currentX: 0, currentY: 0 };

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = cv.clientWidth;
      height = cv.clientHeight;
      cv.width = Math.floor(width * ratio);
      cv.height = Math.floor(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      // Fit, not cover — a cropped floor plan reads as fragments of walls
      // rather than as a plan. It sits against the right edge with a small
      // bleed, because the copy owns the left of the fold.
      const fit = Math.min(width / PLAN_W, height / PLAN_H);
      // Narrow screens are the exception: at fit scale the whole plan on a
      // phone is a 360px thumbnail, so there it is enlarged and allowed to
      // crop, which at least reads as architecture up close.
      scale = width < 900 ? fit * 1.55 : fit * 0.94;
      offsetX = width - PLAN_W * scale + (width < 900 ? PLAN_W * scale * 0.22 : 40);
      offsetY = (height - PLAN_H * scale) / 2 + (width < 900 ? -30 : 10);
    }

    const px = (x: number) => offsetX + x * scale;
    const py = (y: number) => offsetY + y * scale;

    function strokeSegments(segments: Seg[], alpha: number, lineWidth: number, reveal: number) {
      if (reveal <= 0) return;
      const count = Math.ceil(segments.length * reveal);
      ctx.strokeStyle = `rgba(${BONE},${alpha})`;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      for (let index = 0; index < count; index += 1) {
        const [x1, y1, x2, y2] = segments[index];
        // The last segment of the reveal draws partially, so the pen is always
        // mid-stroke rather than snapping whole lines into place.
        const partial = index === count - 1 ? Math.min(1, (reveal * segments.length) % 1 || 1) : 1;
        ctx.moveTo(px(x1), py(y1));
        ctx.lineTo(px(x1 + (x2 - x1) * partial), py(y1 + (y2 - y1) * partial));
      }
      ctx.stroke();
    }

    function strokeRects(rects: Seg[], alpha: number, reveal: number) {
      if (reveal <= 0) return;
      const count = Math.ceil(rects.length * reveal);
      ctx.strokeStyle = `rgba(${BONE},${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let index = 0; index < count; index += 1) {
        const [x1, y1, x2, y2] = rects[index];
        ctx.rect(px(x1), py(y1), (x2 - x1) * scale, (y2 - y1) * scale);
      }
      ctx.stroke();
    }

    function render(time: number) {
      if (!start) start = time;
      const elapsed = (time - start) / 1000;
      const progress = reduced ? 1 : Math.min(1, elapsed / 2.6);

      // Structure first, then partitions, then the dressing — the order a plan
      // is actually drawn in.
      const wallReveal = Math.min(1, progress / 0.25);
      const partitionReveal = Math.min(1, Math.max(0, (progress - 0.2) / 0.4));
      const detailReveal = Math.min(1, Math.max(0, (progress - 0.55) / 0.45));

      const cycle = 11;
      const measureY = reduced
        ? PLAN_H + 1
        : (((elapsed - 2.2) % cycle) / cycle) * (PLAN_H + 200) - 100;

      pointer.currentX += (pointer.targetX - pointer.currentX) * 0.045;
      pointer.currentY += (pointer.targetY - pointer.currentY) * 0.045;

      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(pointer.currentX, pointer.currentY);
      ctx.lineJoin = 'miter';

      strokeSegments(WALLS, 0.34, 3, wallReveal);
      strokeSegments(WINDOWS, 0.5, 1, wallReveal);
      strokeSegments(PARTITIONS, 0.26, 2, partitionReveal);

      // Door swings.
      if (detailReveal > 0) {
        ctx.strokeStyle = `rgba(${BONE},0.22)`;
        ctx.lineWidth = 1;
        const doorCount = Math.ceil(DOORS.length * detailReveal);
        for (let index = 0; index < doorCount; index += 1) {
          const [cx, cy, r, from, to] = DOORS[index];
          ctx.beginPath();
          ctx.arc(px(cx), py(cy), r * scale, from, to);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px(cx), py(cy));
          ctx.lineTo(px(cx + Math.cos(from) * r), py(cy + Math.sin(from) * r));
          ctx.stroke();
        }
      }

      strokeRects(FIXTURES, 0.16, detailReveal);

      if (detailReveal > 0) {
        ctx.strokeStyle = `rgba(${BONE},0.16)`;
        ctx.lineWidth = 1;
        for (const [cx, cy, r] of CIRCLES) {
          ctx.beginPath();
          ctx.arc(px(cx), py(cy), r * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Room labels, and the tick that marks a room the measure line has passed.
      if (detailReveal > 0.4) {
        const labelAlpha = Math.min(1, (detailReveal - 0.4) / 0.6);
        for (const [x, y, name, size] of LABELS) {
          if (measureY > y) checked.add(name);
          const isChecked = checked.has(name);

          ctx.globalAlpha = labelAlpha;
          ctx.fillStyle = `rgba(${BONE},${isChecked ? 0.5 : 0.3})`;
          ctx.font = `${Math.max(9, 11 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.letterSpacing = '1.5px';
          ctx.fillText(name, px(x), py(y));
          if (size) {
            ctx.fillStyle = `rgba(${BONE},0.22)`;
            ctx.fillText(size, px(x), py(y) + 16);
          }

          if (isChecked) {
            ctx.strokeStyle = `rgba(${BONE},0.55)`;
            ctx.lineWidth = 1.4;
            const tx = px(x) - 16;
            const ty = py(y) - 9;
            ctx.beginPath();
            ctx.moveTo(tx - 4, ty - 1);
            ctx.lineTo(tx - 1, ty + 3);
            ctx.lineTo(tx + 5, ty - 5);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        ctx.letterSpacing = '0px';
      }

      ctx.restore();

      if (!reduced) frame = requestAnimationFrame(render);
    }

    function onPointerMove(event: PointerEvent) {
      // A few pixels only. This is a background; anything you would call an
      // effect here competes with the headline standing on it.
      pointer.targetX = (event.clientX / window.innerWidth - 0.5) * -20;
      pointer.targetY = (event.clientY / window.innerHeight - 0.5) * -14;
    }

    function onVisibility() {
      if (document.hidden) {
        cancelAnimationFrame(frame);
      } else if (!reduced) {
        frame = requestAnimationFrame(render);
      }
    }

    resize();
    frame = requestAnimationFrame(render);

    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) render(performance.now());
    });
    observer.observe(cv);

    if (!reduced) window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full" />

      {/* The dark wash the copy sits on. Without it the plan has to be held out
          of the middle of the fold, which is what leaves a hero looking empty;
          with it the drawing runs edge to edge and the type still has ground. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(64% 58% at 24% 60%, rgba(12,14,17,0.95) 0%, rgba(12,14,17,0.78) 40%, rgba(12,14,17,0.24) 74%, rgba(12,14,17,0) 100%)',
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[color:var(--pb-film)]" />
    </div>
  );
}
