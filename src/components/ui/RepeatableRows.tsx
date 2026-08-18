import type { ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';

/**
 * A dumb, fully-controlled add/remove-row list. Six sections on the report
 * form need this exact shape (add a row, edit a field on it, remove it) with
 * only the per-row markup differing — one shared container here removes that
 * duplication instead of writing the same add/remove chrome six times.
 *
 * Rows have no server-assigned id (they are plain objects in an array on the
 * wire), so index is used as the React key and as the update/remove target.
 * There is no reordering feature, so this is a stable, accepted tradeoff.
 */
export function RepeatableRows<T>({
  items,
  onChange,
  makeEmptyRow,
  renderRow,
  addLabel,
  emptyHint = 'None added yet.',
}: {
  items: T[];
  onChange: (items: T[]) => void;
  /** Factory, not a static value — every "Add" click gets its own object. */
  makeEmptyRow: () => T;
  renderRow: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode;
  addLabel: string;
  emptyHint?: string;
}) {
  const add = () => onChange([...items, makeEmptyRow()]);
  const update = (index: number, patch: Partial<T>) =>
    onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-xs text-label">{emptyHint}</p>}
      {items.map((item, index) => (
        <div key={index} className="rounded-xl border border-black/[0.08] p-3.5 relative">
          <button
            type="button"
            onClick={() => remove(index)}
            aria-label="Remove row"
            className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full inline-flex items-center justify-center text-label hover:text-red-600 hover:bg-red-50"
          >
            <Trash2 size={13} />
          </button>
          <div className="pr-8">{renderRow(item, (patch) => update(index, patch), index)}</div>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
      >
        <Plus size={13} /> {addLabel}
      </button>
    </div>
  );
}
