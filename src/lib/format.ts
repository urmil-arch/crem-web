function trimDecimals(n: number): string {
  return Number(n.toFixed(2)).toString();
}

// "20" -> "₹20L", "150" -> "₹1.5Cr", "100" -> "₹1Cr"
export function formatLakhsCrore(raw: string): string | null {
  const n = Number(raw);
  if (!raw.trim() || Number.isNaN(n)) return null;
  if (n >= 100) return `₹${trimDecimals(n / 100)}Cr`;
  return `₹${trimDecimals(n)}L`;
}

// "5100" -> "₹5,100"
export function formatRupees(raw: string): string | null {
  const n = Number(raw);
  if (!raw.trim() || Number.isNaN(n)) return null;
  return `₹${n.toLocaleString('en-IN')}`;
}

// "1500" -> "1,500 sq.ft"
export function formatSqft(raw: string): string | null {
  const n = Number(raw);
  if (!raw.trim() || Number.isNaN(n)) return null;
  return `${n.toLocaleString('en-IN')} sq.ft`;
}

// "4.8" -> "4.8 acres"
export function formatAcres(raw: string): string | null {
  const n = Number(raw);
  if (!raw.trim() || Number.isNaN(n)) return null;
  return `${trimDecimals(n)} acres`;
}

// null -> "Ready to move", "2026-12-01T00:00:00.000Z" -> "Dec 2026"
export function formatPossessionDate(iso: string | null): string {
  if (!iso) return 'Ready to move';
  return new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

// "2026-05-01T10:00:00Z" -> "May 2026" — a history-chart axis label, unlike
// formatPossessionDate this has no null case: every history point is a real event.
export function formatMonthYear(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

/**
 * Money that arrives as a number, not a form string — the API returns whole
 * rupees, so the existing string-taking formatters above cannot be reused.
 * 6200000 -> "₹62L", 125000000 -> "₹12.5Cr"
 */
export function formatRupeesCompact(rupees: number | null | undefined): string {
  if (rupees == null || Number.isNaN(rupees)) return '—';
  if (rupees >= 10_000_000) return `₹${trimDecimals(rupees / 10_000_000)}Cr`;
  if (rupees >= 100_000) return `₹${trimDecimals(rupees / 100_000)}L`;
  return `₹${Math.round(rupees).toLocaleString('en-IN')}`;
}

/** A {min, max} range collapses to a single value when both ends agree. */
export function formatRupeeRange(range: { min?: number | null; max?: number | null } | null | undefined): string {
  if (!range || (range.min == null && range.max == null)) return '—';
  const { min, max } = range;
  if (min != null && max != null && min !== max) {
    return `${formatRupeesCompact(min)} - ${formatRupeesCompact(max)}`;
  }
  return formatRupeesCompact(min ?? max);
}

export function formatNumberRange(
  range: { min?: number | null; max?: number | null } | null | undefined,
  suffix = '',
): string {
  if (!range || (range.min == null && range.max == null)) return '—';
  const { min, max } = range;
  const unit = suffix ? ` ${suffix}` : '';
  if (min != null && max != null && min !== max) {
    return `${min.toLocaleString('en-IN')} - ${max.toLocaleString('en-IN')}${unit}`;
  }
  return `${(min ?? max)!.toLocaleString('en-IN')}${unit}`;
}

/**
 * "2m ago" for a conversation list. Falls back to an absolute date past a week,
 * where "9d ago" stops being more useful than the date itself.
 */
export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';

  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604_800) return `${Math.floor(seconds / 86_400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Message timestamps inside a thread — day plus clock time, never relative. */
export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
