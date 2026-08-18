import { useCallback, useEffect, useId, useRef, useState } from 'react';

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

const RADIUS = 72;
const STROKE = 22;
const CENTER = 100;
const CIRC = 2 * Math.PI * RADIUS;
const SEG_GAP = 8;
const INNER_R = RADIUS - STROKE / 2 - 1;
const CALLOUT_W = 58;
const CALLOUT_H = 34;
const CALLOUT_R = RADIUS + STROKE / 2 + 26;

function buildSegs(data: DonutSegment[]) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  let cum = 0;
  return data.map((d, i) => {
    const pct = total > 0 ? (d.value / total) * 100 : 0;
    const degrees = total > 0 ? (d.value / total) * 360 : 0;
    const arcFull = CIRC * (degrees / 360);
    const arcTrimmed = Math.max(arcFull - SEG_GAP, 0);
    const gapDeg = (SEG_GAP / 2 / CIRC) * 360;
    const startAngle = -90 + cum + gapDeg;
    const arcDeg = (arcTrimmed / CIRC) * 360;
    const midAngle = startAngle + arcDeg / 2;
    cum += degrees;
    return { ...d, pct, arcTrimmed, startAngle, arcDeg, midAngle, idx: i };
  });
}

function arcPos(angleDeg: number, radius = RADIUS) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(rad), y: CENTER + radius * Math.sin(rad) };
}

export function DonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const segs = buildSegs(segments);
  const hSeg = hovered != null ? segs[hovered] : null;

  const displayNum = hSeg ? hSeg.value.toLocaleString() : centerValue;
  const displaySub = hSeg ? hSeg.label : centerLabel;
  const displayColor = hSeg ? hSeg.color : null;

  const onEnter = useCallback((i: number) => setHovered(i), []);
  const onLeave = useCallback(() => setHovered(null), []);

  const glossId = `dnGloss${uid}`;
  const sheenId = `dnSheen${uid}`;
  const calloutCenter = hSeg ? arcPos(hSeg.midAngle, CALLOUT_R) : null;
  const calloutPos = calloutCenter
    ? {
        x: Math.min(Math.max(calloutCenter.x - CALLOUT_W / 2, 4), 200 - CALLOUT_W - 4),
        y: Math.min(Math.max(calloutCenter.y - CALLOUT_H / 2, 4), 200 - CALLOUT_H - 4),
      }
    : null;

  return (
    <div ref={containerRef} className="flex flex-col items-center w-full">
      <svg viewBox="0 0 200 200" className="w-40 h-40 shrink-0" style={{ overflow: 'visible' }} onMouseLeave={onLeave}>
        <defs>
          <radialGradient id={glossId} cx="38%" cy="28%" r="65%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="currentColor" className="text-black/[0.05]" strokeWidth={STROKE} />

        {segs.map((seg, i) => {
          const isHov = hovered === i;
          const isDim = hovered !== null && !isHov;
          const arc = drawn ? seg.arcTrimmed : 0;
          return (
            <circle
              key={seg.label}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke={seg.color}
              strokeWidth={isHov ? STROKE + 3 : STROKE}
              strokeLinecap="round"
              strokeDasharray={`${arc} ${CIRC - arc}`}
              transform={`rotate(${seg.startAngle} ${CENTER} ${CENTER})`}
              style={{
                opacity: isDim ? 0.25 : 1,
                transition: `stroke-dasharray 0.9s cubic-bezier(0.2,0.8,0.2,1) ${i * 0.08}s, opacity 0.15s, stroke-width 0.15s`,
                cursor: 'pointer',
              }}
              onMouseEnter={() => onEnter(i)}
              onMouseLeave={onLeave}
            />
          );
        })}

        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke={`url(#${sheenId})`} strokeWidth={STROKE + 2} style={{ pointerEvents: 'none' }} />

        <circle cx={CENTER} cy={CENTER} r={INNER_R} className="fill-white" />
        <circle cx={CENTER} cy={CENTER} r={INNER_R} fill={`url(#${glossId})`} style={{ pointerEvents: 'none' }} />

        <text
          x={CENTER}
          y={92}
          textAnchor="middle"
          className="fill-secondary"
          fontSize={9}
          fontWeight={600}
          style={{ transition: 'opacity 0.15s' }}
        >
          {displaySub}
        </text>
        <text
          x={CENTER}
          y={112}
          textAnchor="middle"
          dominantBaseline="central"
          style={{ fill: displayColor ?? '#1d1d1f', transition: 'fill 0.15s' }}
          fontSize={hSeg ? 18 : 22}
          fontWeight={800}
          letterSpacing="-0.5"
        >
          {displayNum}
        </text>

        {drawn && hSeg && calloutPos && (
          <g style={{ pointerEvents: 'none' }}>
            <rect
              x={calloutPos.x}
              y={calloutPos.y}
              width={CALLOUT_W}
              height={CALLOUT_H}
              rx={9}
              className="fill-white"
              stroke="currentColor"
              strokeWidth={1}
              style={{ color: 'rgba(0,0,0,0.08)' }}
            />
            <text x={calloutPos.x + CALLOUT_W / 2} y={calloutPos.y + 14} textAnchor="middle" fontSize={11} fontWeight={800} fill={hSeg.color}>
              {hSeg.pct < 1 ? '<1%' : `${hSeg.pct.toFixed(0)}%`}
            </text>
            <text x={calloutPos.x + CALLOUT_W / 2} y={calloutPos.y + 27} textAnchor="middle" className="fill-secondary" fontSize={9} fontWeight={600}>
              {hSeg.value.toLocaleString()}
            </text>
          </g>
        )}
      </svg>

      {segs.length > 0 && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 mt-6">
          {segs.map((seg, i) => (
            <span
              key={seg.label}
              className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer transition-opacity"
              style={{ opacity: hovered !== null && hovered !== i ? 0.4 : 1 }}
              onMouseEnter={() => onEnter(i)}
              onMouseLeave={onLeave}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
