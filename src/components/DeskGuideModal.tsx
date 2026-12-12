import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';

interface DeskGuideModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export function DeskGuideModal({ open, lang, onClose }: DeskGuideModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        soundEngine.playDrawerShift(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="desk-guide-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => {
            soundEngine.playDrawerShift(false);
            onClose();
          }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={copy.deskGuideTitle}
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto border border-neutral-400/80 bg-[#fbfaf6] p-5 text-neutral-950 shadow-[0_28px_80px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-[#0d0d10] dark:text-white sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
                  {copy.deskGuideTitle}
                </h2>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                  {copy.deskGuideSubheading}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playDrawerShift(false);
                  onClose();
                }}
                aria-label={copy.closeModalLabel}
                title={copy.closeModalLabel}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-neutral-300 text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <section>
                <h3 className="border-b border-neutral-200 pb-2 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:border-neutral-800 dark:text-neutral-400">
                  {copy.deskGuideGesturesHeading}
                </h3>
                <dl className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                  {copy.deskGuideGestures.map((item) => (
                    <div key={item.label} className="py-2.5">
                      <dt className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                        {item.label}
                      </dt>
                      <dd className="mt-0.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {item.detail}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section>
                <h3 className="border-b border-neutral-200 pb-2 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:border-neutral-800 dark:text-neutral-400">
                  {copy.deskGuideShortcutsHeading}
                </h3>
                <dl className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                  {copy.deskGuideShortcuts.map((item) => (
                    <div key={item.keyLabel} className="flex items-baseline justify-between gap-3 py-2.5">
                      <dd className="text-xs text-neutral-700 dark:text-neutral-300">
                        {item.detail}
                      </dd>
                      <dt
                        dir="ltr"
                        className="shrink-0 border border-neutral-300 px-2 py-0.5 font-mono text-[10.5px] font-medium text-neutral-950 dark:border-neutral-700 dark:text-white"
                      >
                        {item.keyLabel}
                      </dt>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
