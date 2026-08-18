import { useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react';
import { Upload, X, FileText, Calendar } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export function LabeledField({
  label,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-4">
      <label className="block text-xs font-semibold text-secondary mb-1.5">
        {label}
        {required && <span className="text-primary"> *</span>}
      </label>
      {hint && <p className="text-xs text-label -mt-1 mb-1.5">{hint}</p>}
      {children}
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}

export const inputClass =
  'w-full bg-white rounded-xl border border-black/[0.08] px-3.5 py-2.5 text-sm text-dark placeholder:text-label outline-none focus:border-primary/40 transition-colors';

function PreviewText({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="text-xs text-primary mt-1.5">{text}</p>;
}

export function TextField({
  value,
  onChange,
  placeholder,
  type = 'text',
  preview,
  disabled,
  onKeyDown,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  preview?: (v: string) => string | null;
  disabled?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  return (
    <div>
      <input
        type={type}
        className={disabled ? `${inputClass} bg-black/[0.03] text-secondary cursor-not-allowed` : inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        disabled={disabled}
      />
      {preview && <PreviewText text={preview(value)} />}
    </div>
  );
}

export function TextAreaField({
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      className={`${inputClass} resize-none`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
    />
  );
}

export function RangeField({
  minValue,
  onMinChange,
  minPlaceholder,
  maxValue,
  onMaxChange,
  maxPlaceholder,
  preview,
}: {
  minValue: string;
  onMinChange: (v: string) => void;
  minPlaceholder?: string;
  maxValue: string;
  onMaxChange: (v: string) => void;
  maxPlaceholder?: string;
  preview?: (v: string) => string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex-1">
        <input
          className={inputClass}
          value={minValue}
          onChange={(e) => onMinChange(e.target.value)}
          placeholder={`Min · ${minPlaceholder ?? ''}`}
        />
        {preview && <PreviewText text={preview(minValue)} />}
      </div>
      <div className="flex-1">
        <input
          className={inputClass}
          value={maxValue}
          onChange={(e) => onMaxChange(e.target.value)}
          placeholder={`Max · ${maxPlaceholder ?? ''}`}
        />
        {preview && <PreviewText text={preview(maxValue)} />}
      </div>
    </div>
  );
}

export function ChipGroup({
  options,
  value,
  onChange,
}: {
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={`text-sm font-medium px-3.5 py-1.5 rounded-full border transition ${
            value === opt ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export function MultiChipGroup({
  options,
  values,
  onChange,
}: {
  options: readonly string[];
  values: string[];
  onChange: (values: string[]) => void;
}) {
  function toggle(opt: string) {
    onChange(values.includes(opt) ? values.filter((v) => v !== opt) : [...values, opt]);
  }
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => toggle(opt)}
          className={`text-sm font-medium px-3.5 py-1.5 rounded-full border transition ${
            values.includes(opt) ? 'bg-dark text-white border-dark' : 'border-black/10 text-secondary hover:text-dark'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function fileKey(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

export function FileUploadField({
  buttonLabel,
  accept,
  files,
  onFilesChange,
  onRemove,
}: {
  buttonLabel: string;
  accept?: string;
  files: File[];
  onFilesChange: (files: File[]) => void;
  onRemove: (index: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [duplicateCount, setDuplicateCount] = useState(0);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    const existingKeys = new Set(files.map(fileKey));
    const seenKeys = new Set<string>();
    const unique: File[] = [];
    let duplicates = 0;

    for (const file of picked) {
      const key = fileKey(file);
      if (existingKeys.has(key) || seenKeys.has(key)) {
        duplicates += 1;
        continue;
      }
      seenKeys.add(key);
      unique.push(file);
    }

    if (unique.length > 0) onFilesChange([...files, ...unique]);
    setDuplicateCount(duplicates);
    e.target.value = '';
  }

  return (
    <div>
      <input ref={inputRef} type="file" accept={accept} multiple className="hidden" onChange={handleChange} />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-black/[0.12] bg-white py-3 text-sm font-medium text-dark hover:bg-black/[0.02] transition-colors"
      >
        <Upload size={16} />
        {buttonLabel}
      </button>
      {duplicateCount > 0 && (
        <p className="text-xs text-primary mt-1.5">
          {duplicateCount === 1 ? 'That file was' : `${duplicateCount} of those files were`} already added — skipped.
        </p>
      )}
      {files.length === 0 ? (
        <p className="text-xs text-label mt-2">No files uploaded yet.</p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {files.map((file, index) => (
            <div key={`${file.name}-${index}`} className="flex items-center gap-2 bg-white rounded-lg border border-black/[0.06] px-3 py-2">
              <FileText size={14} className="text-label shrink-0" />
              <span className="flex-1 text-xs text-secondary truncate">{file.name}</span>
              <button type="button" onClick={() => onRemove(index)} className="text-label hover:text-dark shrink-0">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Possession is only ever displayed as "Dec 2026" (`formatPossessionDate`), so
 * a day picker asks for precision nothing shows. Mirrors `crem-canvas`'s own
 * `MonthYearField` — same two-column month/year list, same "Clear —
 * ready to move" / "Done" footer — so the two clients read the same way.
 *
 * @param value 'YYYY-MM', or '' for ready-to-move
 */
export function MonthYearField({
  value,
  onChange,
  yearsAhead = 8,
}: {
  value: string;
  onChange: (v: string) => void;
  yearsAhead?: number;
}) {
  const [open, setOpen] = useState(false);
  const [year, month] = value ? value.split('-') : ['', ''];
  // Derived at render rather than module load: a session left open across New
  // Year would otherwise keep offering last year as the first option.
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: yearsAhead }, (_, i) => String(thisYear + i));

  const setMonth = (index: number) => {
    const y = year || years[0];
    onChange(`${y}-${String(index + 1).padStart(2, '0')}`);
  };
  const setYear = (y: string) => onChange(`${y}-${month || '12'}`);

  const label = value ? `${MONTHS[Number(month) - 1]} ${year}` : 'Ready to move';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${inputClass} flex items-center gap-2 text-left`}
      >
        <Calendar size={15} className={value ? 'text-dark' : 'text-label'} />
        <span className={value ? 'text-dark' : 'text-label'}>{label}</span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Possession date"
        footer={
          <>
            <button
              type="button"
              onClick={() => { onChange(''); setOpen(false); }}
              className="text-sm font-medium text-secondary hover:text-dark mr-auto"
            >
              Clear — ready to move
            </button>
            <Button variant="dark" onClick={() => setOpen(false)}>Done</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
            {MONTHS.map((m, i) => {
              const active = month === String(i + 1).padStart(2, '0');
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonth(i)}
                  className={`w-full text-sm text-left px-3 py-2 rounded-lg transition ${
                    active ? 'bg-dark text-white' : 'text-secondary hover:bg-black/[0.04]'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1 pl-1">
            {years.map((y) => {
              const active = year === y;
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYear(y)}
                  className={`w-full text-sm text-left px-3 py-2 rounded-lg transition ${
                    active ? 'bg-dark text-white' : 'text-secondary hover:bg-black/[0.04]'
                  }`}
                >
                  {y}
                </button>
              );
            })}
          </div>
        </div>
      </Modal>
    </>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-dark cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded border-black/20 accent-dark"
      />
      {label}
    </label>
  );
}

/**
 * Label + hint + an accessible on/off switch — built as a real
 * `<button role="switch" aria-checked>` (same approach as `ChipGroup`'s
 * buttons) rather than a `.switch`/`.dot` pair of styled divs.
 */
export function ToggleField({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-black/[0.06] last:border-0">
      <div>
        <p className="text-sm font-medium text-dark">{label}</p>
        {hint && <p className="text-xs text-label mt-0.5">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${checked ? 'bg-dark' : 'bg-black/10'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SelectField({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      className={`${inputClass} capitalize`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value} className="capitalize">
          {opt.label}
        </option>
      ))}
    </select>
  );
}
