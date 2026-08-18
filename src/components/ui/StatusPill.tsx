const STYLES: Record<string, string> = {
  'Ready to Move': 'bg-green/10 text-green',
  'Under Construction': 'bg-primary/10 text-primary',
  'New Launch': 'bg-star/15 text-star',
  Upcoming: 'bg-black/[0.06] text-secondary',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`text-xs font-medium rounded-full px-3 py-1 ${STYLES[status] ?? 'bg-black/[0.06] text-secondary'}`}>
      {status}
    </span>
  );
}
