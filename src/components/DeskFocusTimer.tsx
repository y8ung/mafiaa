import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Hourglass, Pause, Play, RotateCcw } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskFocusTimerProps {
  lang: Language;
  isScrollOpen: boolean;
}

const PRESET_MINUTES = [25, 10, 5] as const;

export function DeskFocusTimer({ lang, isScrollOpen }: DeskFocusTimerProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);

  const [presetMins, setPresetMins] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);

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
    if (typeof window === 'undefined' || !containerRef.current) return -0.4;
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
      return { minX: -10, maxX: 600, minY: -600, maxY: 60 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    const isSmall = window.innerWidth < 640;
    const baseLeft = isSmall ? 12 : 24;
    const baseBottom = isSmall ? 80 : 96;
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
      if (active) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [applyTransform, getClampedBounds]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompleted(true);
          triggerHaptic(16);
          soundEngine.playTypewriterBell();
          window.setTimeout(() => soundEngine.playDeskBellStrike(getPanX(), 1), 160);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [getPanX, running]);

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

    const dxFromStart = e.clientX - drag.startClientX;
    const dyFromStart = e.clientY - drag.startClientY;
    drag.movedDist = Math.max(drag.movedDist, Math.hypot(dxFromStart, dyFromStart));

    const now = performance.now();
    const dt = Math.max(8, now - drag.lastTime);
    const instVx = ((e.clientX - drag.lastClientX) / dt) * 16.6;
    const instVy = ((e.clientY - drag.lastClientY) / dt) * 16.6;
    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;
    drag.lastTime = now;

    velRef.current.vx = velRef.current.vx * 0.45 + instVx * 0.55;
    velRef.current.vy = velRef.current.vy * 0.45 + instVy * 0.55;

    const bounds = getClampedBounds();
    posRef.current.x = Math.max(bounds.minX, Math.min(bounds.maxX, drag.startPosX + dxFromStart));
    posRef.current.y = Math.max(bounds.minY, Math.min(bounds.maxY, drag.startPosY + dyFromStart));

    if (drag.movedDist > 8) {
      setIsAwayFromHome(true);
    }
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

  const totalSec = presetMins * 60;
  const pct = totalSec > 0 ? Math.max(0, Math.min(100, ((totalSec - secondsLeft) / totalSec) * 100)) : 0;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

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
      aria-label={copy.deskFocusTimerLabel}
      title={copy.deskFocusTimerHint}
      style={{ touchAction: 'none' }}
      className={`fixed bottom-16 left-2 z-25 w-[162px] select-none overflow-hidden rounded-[3px] border border-neutral-400/90 bg-[#fbfaf6]/95 p-2 text-neutral-950 shadow-[0_12px_28px_rgba(12,12,10,0.22)] dark:border-neutral-700 dark:bg-[#111115]/95 dark:text-white dark:shadow-[0_14px_34px_rgba(0,0,0,0.85)] sm:bottom-24 sm:left-6 sm:w-[176px] sm:p-2.5 ${
        isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab'
      }`}
    >
      {/* Top progress hairline */}
      <div className="mb-2 h-[2px] w-full overflow-hidden bg-neutral-200 dark:bg-neutral-800">
        <div
          style={{ width: `${pct}%` }}
          className="h-full bg-neutral-950 transition-[width] duration-500 dark:bg-white"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[9px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
          <Hourglass className="h-2.5 w-2.5" aria-hidden="true" />
          <span>{completed ? copy.deskFocusDoneBadge : 'FOCUS'}</span>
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

      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
          {mm}:{ss}
        </span>

        <div
          className="flex items-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              triggerHaptic(7);
              if (secondsLeft === 0) {
                setSecondsLeft(presetMins * 60);
                setCompleted(false);
              }
              const next = !running;
              soundEngine.playChronometerToggle(next, getPanX());
              setRunning(next);
            }}
            aria-label={running ? copy.deskChronometerPauseLabel : copy.deskChronometerStartLabel}
            className="btn-keycap h-7 w-7 cursor-pointer"
          >
            {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              triggerHaptic(5);
              soundEngine.playChronometerToggle(false, getPanX());
              setRunning(false);
              setCompleted(false);
              setSecondsLeft(presetMins * 60);
            }}
            aria-label={copy.deskChronometerResetLabel}
            className="btn-keycap h-7 w-7 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div
        className="mt-2 grid grid-cols-3 gap-1"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {PRESET_MINUTES.map((mins) => {
          const active = presetMins === mins;
          return (
            <button
              key={mins}
              type="button"
              onClick={() => {
                soundEngine.unlock();
                triggerHaptic(5);
                soundEngine.playBrassDetent(mins === 25 ? 2 : mins === 10 ? 1 : 0);
                setPresetMins(mins);
                setRunning(false);
                setCompleted(false);
                setSecondsLeft(mins * 60);
              }}
              className={`cursor-pointer rounded-[2px] border py-0.5 font-mono text-[9.5px] tabular-nums transition-colors ${
                active
                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                  : 'border-neutral-300 text-neutral-600 hover:border-neutral-500 dark:border-neutral-800 dark:text-neutral-400'
              }`}
            >
              {mins}m
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}
