/**
 * A whisper of grain over the whole viewport.
 *
 * Large fields of near-black band visibly on 8-bit displays — you can see the
 * step edges in the fold's scrim as horizontal stripes. Noise at 4% dithers
 * them away, and gives the film's own grade a matching tooth so the footage and
 * the page around it read as one surface.
 *
 * `mix-blend-overlay` rather than `multiply`: on an ink page multiply has
 * nothing left to darken, while overlay lifts and drops the noise around the
 * mid-point, which is what reads as grain.
 *
 * Generated with `feTurbulence` in a data URI rather than fetched as a texture
 * image: it is under a kilobyte, costs no request, and cannot be the thing that
 * arrives late and flashes.
 */

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

export function Grain() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[100] opacity-[0.04] mix-blend-overlay"
      style={{ backgroundImage: NOISE, backgroundSize: '140px 140px' }}
    />
  );
}
