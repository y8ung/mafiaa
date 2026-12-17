import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Copy, FileText, Trash2 } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskScratchpadProps {
  lang: Language;
  isScrollOpen: boolean;
}

const NOTE_STORAGE_KEY = 'mafia-desk-note';

export function DeskScratchpad({ lang, isScrollOpen }: DeskScratchpadProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);
  const [note, setNote] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(NOTE_STORAGE_KEY) ?? '';
  });

  const posRef = useRef({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(NOTE_STORAGE_KEY, note);
      } catch {
      }
    }
  }, [note]);

  const applyTransform = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.style.transform = `translate3d(${posRef.current.x.toFixed(1)}px, ${posRef.current.y.toFixed(1)}px, 0)`;
    }
  }, []);

  const clampPos = useCallback((x: number, y: number) => {
    if (typeof window === 'undefined' || !containerRef.current) return { x, y };
    const rect = containerRef.current.getBoundingClientRect();
    const isSmall = window.innerWidth < 640;
    const baseRight = isSmall ? 12 : 24;
    const baseBottom = isSmall ? 80 : 96;
    const minX = -Math.max(0, window.innerWidth - baseRight - rect.width - 8);
    const maxX = Math.max(0, baseRight - 8);
    const minY = -Math.max(0, window.innerHeight - baseBottom - rect.height - 8);
    const maxY = Math.max(0, baseBottom - 8);
    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    };
  }, []);

  const handleHeaderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    soundEngine.unlock();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posRef.current.x,
      startPosY: posRef.current.y,
    };
    setIsDragging(true);
    soundEngine.playTapDetent();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handleHeaderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const clamped = clampPos(
      drag.startPosX + (e.clientX - drag.startClientX),
      drag.startPosY + (e.clientY - drag.startClientY),
    );
    posRef.current = clamped;
    applyTransform();
  };

  const handleHeaderPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStateRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
  };

  const handleResetHome = () => {
    posRef.current = { x: 0, y: 0 };
    applyTransform();
    triggerHaptic(7);
    soundEngine.playCompassLock(0.45);
  };

  const handleCopyNote = async () => {
    if (!note.trim()) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(note);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = note;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }
    if (ok) {
      triggerHaptic(7);
      soundEngine.playCopyChime();
      setCopiedNote(true);
      window.setTimeout(() => setCopiedNote(false), 1600);
    }
  };

  return (
    <motion.aside
      ref={containerRef}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: isScrollOpen ? 0.94 : 1, y: 0 }}
      transition={{ duration: 0.25 }}
      aria-label={copy.deskScratchpadLabel}
      className={`fixed bottom-16 right-2 z-25 overflow-hidden rounded-[3px] border border-neutral-400/90 bg-[#fbfaf6]/95 text-neutral-950 shadow-[0_12px_30px_rgba(12,12,10,0.24)] dark:border-neutral-700 dark:bg-[#111115]/95 dark:text-white dark:shadow-[0_16px_36px_rgba(0,0,0,0.88)] sm:bottom-24 sm:right-6 ${
        collapsed ? 'w-[162px] sm:w-[184px]' : 'w-[172px] sm:w-[264px]'
      }`}
    >
      {/* Draggable Brass Header Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
        onDoubleClick={handleResetHome}
        style={{ touchAction: 'none' }}
        className={`flex items-center justify-between gap-2 border-b border-neutral-200 px-2.5 py-2 dark:border-neutral-800 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 shrink-0 text-neutral-600 dark:text-neutral-400" aria-hidden="true" />
          <span className="truncate font-mono text-[10px] font-medium tracking-[0.12em] text-neutral-800 uppercase dark:text-neutral-200">
            {copy.deskScratchpadLabel}
          </span>
        </div>

        <div
          className="flex items-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {note.trim().length > 0 && !collapsed && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyNote()}
                aria-label={copy.copiedLabel}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[2px] text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
              >
                {copiedNote ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  soundEngine.playTapDetent();
                  setNote('');
                }}
                aria-label={copy.deskScratchpadClearLabel}
                title={copy.deskScratchpadClearLabel}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[2px] text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(5);
              soundEngine.playDossierFold(collapsed);
              setCollapsed((c) => !c);
            }}
            aria-expanded={!collapsed}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[2px] text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div
          className="p-2.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <textarea
            dir="auto"
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={copy.deskScratchpadPlaceholder}
            className="w-full resize-none bg-transparent text-xs leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
          <div className="mt-1 flex items-center justify-between border-t border-neutral-200/70 pt-1.5 font-mono text-[9px] text-neutral-500 tabular-nums dark:border-neutral-800/70 dark:text-neutral-500">
            <span>LOCAL</span>
            <span>{note.length}</span>
          </div>
        </div>
      )}
    </motion.aside>
  );
}
