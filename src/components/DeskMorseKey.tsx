import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Radio } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskMorseKeyProps {
  lang: Language;
  isScrollOpen: boolean;
}

const MORSE_TO_CHAR: Record<string, string> = {
  '.-': 'A',
  '-...': 'B',
  '-.-.': 'C',
  '-..': 'D',
  '.': 'E',
  '..-.': 'F',
  '--.': 'G',
  '....': 'H',
  '..': 'I',
  '.---': 'J',
  '-.-': 'K',
  '.-..': 'L',
  '--': 'M',
  '-.': 'N',
  '---': 'O',
  '.--.': 'P',
  '--.-': 'Q',
  '.-.': 'R',
  '...': 'S',
  '-': 'T',
  '..-': 'U',
  '...-': 'V',
  '.--': 'W',
  '-..-': 'X',
  '-.--': 'Y',
  '--..': 'Z',
  '-----': '0',
  '.----': '1',
  '..---': '2',
  '...--': '3',
  '....-': '4',
  '.....': '5',
  '-....': '6',
  '--...': '7',
  '---..': '8',
  '----.': '9',
};

function decodeMorseSequence(raw: string): string {
  if (!raw.trim()) return '';
  return raw
    .trim()
    .split('/')
    .map((word) =>
      word
        .trim()
        .split(/\s+/)
        .map((code) => (code ? MORSE_TO_CHAR[code] ?? '?' : ''))
        .join(''),
    )
    .join(' ');
}

export function DeskMorseKey({ lang, isScrollOpen }: DeskMorseKeyProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);

  const [morseBuffer, setMorseBuffer] = useState('');
  const [isKeyDown, setIsKeyDown] = useState(false);
  const keyDownAtRef = useRef<number>(0);
  const letterPauseTimerRef = useRef<number | null>(null);

  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const returningHomeRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    lastClientX: number;
    lastClientY: number;
    lastTime: number;
    movedDist: number;
  } | null>(null);

  const getPanX = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return 0.35;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    return Math.max(-0.85, Math.min(0.85, (cx / Math.max(1, window.innerWidth)) * 2 - 1));
  }, []);

  const applyTransform = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.style.transform = `translate3d(${posRef.current.x.toFixed(2)}px, ${posRef.current.y.toFixed(2)}px, 0)`;
    }
  }, []);

  const getClampedBounds = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) {
      return { minX: -600, maxX: 20, minY: -500, maxY: 200 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    const isSmall = window.innerWidth < 640;
    const baseRight = isSmall ? 12 : 24;
    const baseBottom = isSmall ? 208 : 224;
    const minX = -Math.max(0, window.innerWidth - baseRight - rect.width - 6);
    const maxX = Math.max(0, baseRight - 6);
    const minY = -Math.max(0, window.innerHeight - baseBottom - rect.height - 6);
    const maxY = Math.max(0, baseBottom - 6);
    return { minX, maxX, minY, maxY };
  }, []);

  const ensurePhysicsLoop = useCallback(() => {
    if (rafRef.current !== null || typeof window === 'undefined') return;
    const step = () => {
      rafRef.current = null;
      const pos = posRef.current;
      const vel = velRef.current;
      const bounds = getClampedBounds();
      let active = false;

      if (returningHomeRef.current) {
        pos.x += (0 - pos.x) * 0.2;
        pos.y += (0 - pos.y) * 0.2;
        vel.vx = 0;
        vel.vy = 0;
        if (Math.hypot(pos.x, pos.y) < 0.45) {
          pos.x = 0;
          pos.y = 0;
          returningHomeRef.current = false;
          setIsAwayFromHome(false);
        } else {
          active = true;
        }
      } else if (!dragStateRef.current) {
        if (Math.abs(vel.vx) > 0.08 || Math.abs(vel.vy) > 0.08) {
          pos.x += vel.vx;
          pos.y += vel.vy;
          vel.vx *= 0.92;
          vel.vy *= 0.92;
          if (pos.x < bounds.minX) {
            pos.x = bounds.minX;
            vel.vx = Math.abs(vel.vx) * 0.48;
          } else if (pos.x > bounds.maxX) {
            pos.x = bounds.maxX;
            vel.vx = -Math.abs(vel.vx) * 0.48;
          }
          if (pos.y < bounds.minY) {
            pos.y = bounds.minY;
            vel.vy = Math.abs(vel.vy) * 0.48;
          } else if (pos.y > bounds.maxY) {
            pos.y = bounds.maxY;
            vel.vy = -Math.abs(vel.vy) * 0.48;
          }
          active = true;
        } else {
          vel.vx = 0;
          vel.vy = 0;
        }
      }
      applyTransform();
      if (active) rafRef.current = window.requestAnimationFrame(step);
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, [applyTransform, getClampedBounds]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (letterPauseTimerRef.current !== null) window.clearTimeout(letterPauseTimerRef.current);
    };
  }, []);

  const scheduleLetterBreak = useCallback(() => {
    if (letterPauseTimerRef.current !== null) {
      window.clearTimeout(letterPauseTimerRef.current);
    }
    letterPauseTimerRef.current = window.setTimeout(() => {
      setMorseBuffer((prev) => (prev && !prev.endsWith(' ') && !prev.endsWith('/ ') ? `${prev} ` : prev));
    }, 620);
  }, []);

  const pushSymbol = useCallback(
    (sym: '.' | '-') => {
      soundEngine.unlock();
      triggerHaptic(sym === '-' ? 10 : 5);
      soundEngine.playMorseBeep(sym === '-', getPanX());
      setMorseBuffer((prev) => `${prev}${sym}`.slice(-90));
      scheduleLetterBreak();
    },
    [getPanX, scheduleLetterBreak],
  );

  const playSos = () => {
    soundEngine.unlock();
    setMorseBuffer('... --- ...');
    const pattern: Array<{ dash: boolean; delay: number }> = [
      { dash: false, delay: 0 },
      { dash: false, delay: 130 },
      { dash: false, delay: 260 },
      { dash: true, delay: 440 },
      { dash: true, delay: 680 },
      { dash: true, delay: 920 },
      { dash: false, delay: 1200 },
      { dash: false, delay: 1330 },
      { dash: false, delay: 1460 },
    ];
    for (const beat of pattern) {
      window.setTimeout(() => {
        soundEngine.playMorseBeep(beat.dash, getPanX());
      }, beat.delay);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    soundEngine.unlock();
    returningHomeRef.current = false;
    velRef.current = { vx: 0, vy: 0 };
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posRef.current.x,
      startPosY: posRef.current.y,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      lastTime: performance.now(),
      movedDist: 0,
    };
    setIsDragging(true);
    soundEngine.playTapDetent();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    drag.movedDist = Math.max(drag.movedDist, Math.hypot(dx, dy));
    const now = performance.now();
    const dt = Math.max(8, now - drag.lastTime);
    velRef.current.vx = velRef.current.vx * 0.45 + (((e.clientX - drag.lastClientX) / dt) * 16.6) * 0.55;
    velRef.current.vy = velRef.current.vy * 0.45 + (((e.clientY - drag.lastClientY) / dt) * 16.6) * 0.55;
    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;
    drag.lastTime = now;
    const bounds = getClampedBounds();
    posRef.current.x = Math.max(bounds.minX, Math.min(bounds.maxX, drag.startPosX + dx));
    posRef.current.y = Math.max(bounds.minY, Math.min(bounds.maxY, drag.startPosY + dy));
    if (drag.movedDist > 8) setIsAwayFromHome(true);
    applyTransform();
    ensurePhysicsLoop();
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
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
    velRef.current.vx = Math.max(-28, Math.min(28, velRef.current.vx));
    velRef.current.vy = Math.max(-28, Math.min(28, velRef.current.vy));
    ensurePhysicsLoop();
  };

  const handleDoubleClick = () => {
    velRef.current = { vx: 0, vy: 0 };
    returningHomeRef.current = true;
    triggerHaptic(8);
    soundEngine.playCompassLock(getPanX());
    ensurePhysicsLoop();
  };

  const decoded = useMemo(() => decodeMorseSequence(morseBuffer), [morseBuffer]);

  return (
    <motion.div
      ref={containerRef}
      dir="ltr"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: isScrollOpen ? 0.92 : 1, y: 0 }}
      transition={{ duration: 0.25 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      aria-label={copy.deskInstrumentMorseKeyName}
      title={copy.deskMorseHoldHint}
      style={{ touchAction: 'none' }}
      className={`fixed bottom-48 right-2 z-25 w-[170px] select-none overflow-hidden rounded-[3px] border border-neutral-400/90 bg-[#fbfaf6]/95 p-2 text-neutral-950 shadow-[0_12px_28px_rgba(12,12,10,0.22)] dark:border-neutral-700 dark:bg-[#111115]/95 dark:text-white dark:shadow-[0_14px_34px_rgba(0,0,0,0.85)] sm:bottom-56 sm:right-6 sm:w-[212px] sm:p-2.5 ${
        isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[9px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
          <Radio className="h-2.5 w-2.5" aria-hidden="true" />
          <span>{copy.deskMorseKeyTitle}</span>
        </span>
        {isAwayFromHome && !isDragging && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleDoubleClick();
            }}
            className="cursor-pointer font-mono text-[9px] text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
          >
            ↺
          </button>
        )}
      </div>

      {/* Live Morse & Decoded Ticker */}
      <div className="mt-1.5 border border-neutral-300 bg-neutral-950/[0.03] px-2 py-1.5 dark:border-neutral-800 dark:bg-white/[0.03]">
        <div className="truncate font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
          {morseBuffer || '· —'}
        </div>
        <div className="mt-0.5 truncate font-mono text-xs font-semibold tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
          {decoded || '—'}
        </div>
      </div>

      {/* Brass Telegraph Tap Pad */}
      <div className="mt-2 space-y-1.5" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          onPointerDown={() => {
            keyDownAtRef.current = performance.now();
            setIsKeyDown(true);
            soundEngine.unlock();
          }}
          onPointerUp={() => {
            if (!isKeyDown) return;
            setIsKeyDown(false);
            const dur = performance.now() - keyDownAtRef.current;
            pushSymbol(dur >= 180 ? '-' : '.');
          }}
          onPointerLeave={() => setIsKeyDown(false)}
          className={`w-full cursor-pointer rounded-[2px] border py-2 font-mono text-[10px] font-semibold tracking-[0.16em] uppercase transition-colors ${
            isKeyDown
              ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
              : 'border-neutral-400 bg-neutral-950/[0.04] hover:border-neutral-700 dark:border-neutral-600 dark:bg-white/[0.04]'
          }`}
        >
          KEY · / —
        </button>

        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => pushSymbol('.')}
            className="btn-keycap h-6 cursor-pointer font-mono text-xs font-bold"
          >
            ·
          </button>
          <button
            type="button"
            onClick={() => pushSymbol('-')}
            className="btn-keycap h-6 cursor-pointer font-mono text-xs font-bold"
          >
            —
          </button>
          <button
            type="button"
            onClick={() => setMorseBuffer((p) => (p ? `${p.trimEnd()} / ` : p))}
            title={copy.deskMorseSpaceBtn}
            className="btn-keycap h-6 cursor-pointer font-mono text-[9px] uppercase"
          >
            /
          </button>
          <button
            type="button"
            onClick={playSos}
            className="btn-keycap h-6 cursor-pointer font-mono text-[9px] uppercase"
          >
            {copy.deskMorseSosBtn}
          </button>
          <button
            type="button"
            onClick={() => setMorseBuffer('')}
            className="btn-keycap h-6 cursor-pointer font-mono text-[9px] uppercase"
          >
            ×
          </button>
        </div>
      </div>
    </motion.div>
  );
}
