/**
 * A generic phone-shaped viewport — device silhouette only, no report-specific
 * knowledge. Scrolls its children inside a fixed-size screen area so a preview
 * panel can show "how this looks on a phone" without needing crem-canvas
 * running.
 */

interface Props {
  children: React.ReactNode;
}

export function PhoneFrame({ children }: Props) {
  return (
    <div className="mx-auto w-[375px]">
      <div className="relative rounded-[2.75rem] border-[10px] border-dark bg-dark shadow-[0_20px_50px_rgba(0,0,0,0.25)] overflow-hidden" style={{ height: 780 }}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-36 h-6 bg-dark rounded-b-2xl z-20" />
        <div className="relative w-full h-full overflow-y-auto bg-[#f0f0f4]">
          {children}
        </div>
      </div>
    </div>
  );
}
