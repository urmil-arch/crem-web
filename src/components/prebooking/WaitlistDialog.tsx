import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { WaitlistForm } from './WaitlistForm';

/**
 * The wait-list form as a dialog, opened by the page's gradient CTA and by the
 * footer's button.
 *
 * The form used to stand in the fold beside the claim. It moved in here so the
 * film could have the whole band to itself — and because a dialog is the right
 * shape for this ask: it is one short form, it is the only thing the page wants
 * from you, and putting it behind a deliberate press means the fold reads as an
 * invitation rather than a data-entry screen.
 *
 * THE SCROLL LOCK is two mechanisms because there are two scrollers. Lenis
 * (`useSmoothScroll`) binds the wheel at the document level, so wheel events
 * never reach a container an overlay could own — the *page* pauses it, since
 * the instance belongs there. `overflow: hidden` here covers the other case:
 * under `prefers-reduced-motion` there is no Lenis instance at all and native
 * scrolling would still run. Global scrollbar hiding (`index.css`) is why
 * locking the overflow shifts nothing sideways.
 *
 * Focus moves to the panel rather than to the first field: the dialog opens
 * with a choice (builder or buyer) above the inputs, and dropping a caret into
 * "Full name" would skip past it.
 */
export function WaitlistDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);

    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const focus = requestAnimationFrame(() => panelRef.current?.focus());

    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = previousOverflow;
      cancelAnimationFrame(focus);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 font-editorial sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-[6px]"
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Join the CREM wait list"
            tabIndex={-1}
            initial={{ opacity: 0, y: 26, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.99 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative my-auto w-full max-w-[30rem] overflow-hidden rounded-3xl border border-[color:var(--pb-line-strong)] bg-[color:var(--pb-panel)] p-6 shadow-[0_50px_120px_rgba(0,0,0,0.7)] outline-none md:p-8"
          >
            {/* A single highlight along the top edge, so the panel catches light
                the way the CTA that opened it does. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)]"
            />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-[color:var(--pb-ash)] transition-colors hover:bg-white/10 hover:text-[color:var(--pb-bone)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--pb-bone)]"
            >
              <X size={18} />
            </button>

            <WaitlistForm />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
