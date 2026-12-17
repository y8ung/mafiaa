import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Clock3, Pause, RotateCcw } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskChessClockProps {
  lang: Language;
  isScrollOpen: boolean;
}

const PRESET_SECONDS = [180, 300, 600] as const;

export function DeskChessClock({ lang, isScrollOpen }: DeskChessClockProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);

  const [baseSec, setBaseSec] = useState<number>(300);
  const [secA, setSecA] = useState<number>(300);
  const [secB, setSecB] = useState<number>(300);
  const [activeSide, setActiveSide] = useState<'a' | 'b' | null>(null);
  const [flaggedSide, setFlaggedSide] = useState<'a' | 'b' | null>(null);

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
    if (typeof window === 'undefined' || !containerRef.current) return -0.35;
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
      return { minX: -10, maxX: 600, minY: -500, maxY: 200 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    const isSmall = window.innerWidth < 640;
    const baseLeft = isSmall ? 12 : 24;
    const baseBottom = isSmall ? 208 : 224;
    const minX = -Math.max(0, baseLeft - 6);
    const maxX = Math.max(0, window.innerWidth - baseLeft - rect.width - 6);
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
    };
  }, []);

  useEffect(() => {
    if (!activeSide || flaggedSide) return;
    const id = window.setInterval(() => {
      if (activeSide === 'a') {
        setSecA((prev) => {
          if (prev <= 1) {
            setActiveSide(null);
            setFlaggedSide('a');
            soundEngine.playDeskBellStrike(getPanX(), 1);
            triggerHaptic(16);
            return 0;
          }
          return prev - 1;
        });
      } else {
        setSecB((prev) => {
          if (prev <= 1) {
            setActiveSide(null);
            setFlaggedSide('b');
            soundEngine.playDeskBellStrike(getPanX(), 1);
            triggerHaptic(16);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSide, flaggedSide, getPanX]);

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

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const resetAll = (secs = baseSec) => {
    soundEngine.unlock();
    triggerHaptic(6);
    soundEngine.playChronometerToggle(false, getPanX());
    setBaseSec(secs);
    setSecA(secs);
    setSecB(secs);
    setActiveSide(null);
    setFlaggedSide(null);
  };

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
      aria-label={copy.deskInstrumentChessClockName}
      style={{ touchAction: 'none' }}
      className={`fixed bottom-48 left-2 z-25 w-[168px] select-none overflow-hidden rounded-[3px] border border-neutral-400/90 bg-[#fbfaf6]/95 p-2 text-neutral-950 shadow-[0_12px_28px_rgba(12,12,10,0.22)] dark:border-neutral-700 dark:bg-[#111115]/95 dark:text-white dark:shadow-[0_14px_34px_rgba(0,0,0,0.85)] sm:bottom-56 sm:left-6 sm:w-[206px] sm:p-2.5 ${
        isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[9px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
          <Clock3 className="h-2.5 w-2.5" aria-hidden="true" />
          <span>{flaggedSide ? copy.deskChessClockFlagged : copy.deskChessClockTitle}</span>
        </span>
        <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
          {isAwayFromHome && !isDragging && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDoubleClick();
              }}
              className="cursor-pointer px-1 font-mono text-[9px] text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
            >
              ↺
            </button>
          )}
          <button
            type="button"
            disabled={!activeSide}
            onClick={() => {
              soundEngine.playChronometerToggle(false, getPanX());
              setActiveSide(null);
            }}
            aria-label={copy.deskChronometerPauseLabel}
            className="btn-keycap h-6 w-6 cursor-pointer disabled:opacity-40"
          >
            <Pause className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            onClick={() => resetAll(baseSec)}
            aria-label={copy.deskChronometerResetLabel}
            className="btn-keycap h-6 w-6 cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      {/* Dual Paddles */}
      <div className="mt-2 grid grid-cols-2 gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          disabled={Boolean(flaggedSide) || activeSide === 'b'}
          onClick={() => {
            soundEngine.unlock();
            triggerHaptic(8);
            soundEngine.playChessClockSwitch('a', getPanX());
            setActiveSide('b');
          }}
          className={`cursor-pointer rounded-[2px] border px-2 py-2 text-center transition-colors disabled:cursor-default ${
            activeSide === 'a'
              ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
              : 'border-neutral-300 bg-neutral-950/[0.02] hover:border-neutral-600 dark:border-neutral-700 dark:bg-white/[0.02]'
          }`}
        >
          <div className="font-mono text-[8.5px] tracking-widest uppercase opacity-75">
            {copy.deskChessClockSideA}
          </div>
          <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">
            {fmt(secA)}
          </div>
        </button>

        <button
          type="button"
          disabled={Boolean(flaggedSide) || activeSide === 'a'}
          onClick={() => {
            soundEngine.unlock();
            triggerHaptic(8);
            soundEngine.playChessClockSwitch('b', getPanX());
            setActiveSide('a');
          }}
          className={`cursor-pointer rounded-[2px] border px-2 py-2 text-center transition-colors disabled:cursor-default ${
            activeSide === 'b'
              ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
              : 'border-neutral-300 bg-neutral-950/[0.02] hover:border-neutral-600 dark:border-neutral-700 dark:bg-white/[0.02]'
          }`}
        >
          <div className="font-mono text-[8.5px] tracking-widest uppercase opacity-75">
            {copy.deskChessClockSideB}
          </div>
          <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">
            {fmt(secB)}
          </div>
        </button>
      </div>

      {/* Presets */}
      <div className="mt-2 grid grid-cols-3 gap-1" onPointerDown={(e) => e.stopPropagation()}>
        {PRESET_SECONDS.map((s) => {
          const active = baseSec === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => resetAll(s)}
              className={`cursor-pointer rounded-[2px] border py-0.5 font-mono text-[9.5px] tabular-nums ${
                active
                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                  : 'border-neutral-300 text-neutral-600 hover:border-neutral-500 dark:border-neutral-800 dark:text-neutral-400'
              }`}
            >
              {s / 60}m
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}
