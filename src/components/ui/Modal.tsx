import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
  xwide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** Wider still than `wide` — for the project form, which outgrew `max-w-2xl` once it grew to ~35 fields across ten sections. */
  xwide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className={`relative w-full ${xwide ? 'max-w-6xl' : wide ? 'max-w-2xl' : 'max-w-md'} max-h-[85vh] flex flex-col rounded-[28px] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.2)]`}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-black/[0.06] shrink-0">
          <h2 className="text-lg font-semibold text-dark">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-secondary hover:bg-black/[0.05] hover:text-dark"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-black/[0.06] flex items-center justify-end gap-3 shrink-0">{footer}</div>}
      </div>
    </div>
  );
}
