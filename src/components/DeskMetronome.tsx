import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Activity, Minus, Pause, Play, Plus } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskMetronomeProps {
  lang: Language;
  isScrollOpen: boolean;
}

export function DeskMetronome({ lang, isScrollOpen }: DeskMetronomeProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);

  const [bpm, setBpm] = useState(96);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(0);
  const tapTimesRef = useRef<number[]>([]);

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
      return { minX: -10, maxX: 600, minY: -500, maxY: 320 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    const isSmall = window.innerWidth < 640;
    const baseLeft = isSmall ? 12 : 24;
    const baseBottom = isSmall ? 356 : 380;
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
    if (!running) return;
    const ms = Math.max(250, Math.round(60_000 / bpm));
    let current = 0;
    soundEngine.playMetronomeTick(true, getPanX());
    setBeat(0);

    const id = window.setInterval(() => {
      current = (current + 1) % 4;
      setBeat(current);
      soundEngine.playMetronomeTick(current === 0, getPanX());
    }, ms);
    return () => window.clearInterval(id);
  }, [bpm, running, getPanX]);

  const handleTapTempo = () => {
    soundEngine.unlock();
    soundEngine.playTapDetent();
    triggerHaptic(6);
    const now = performance.now();
    const recent = [...tapTimesRef.current.filter((t) => now - t < 2400), now];
    tapTimesRef.current = recent;
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1];
      }
      const avg = sum / (recent.length - 1);
      const nextBpm = Math.max(40, Math.min(200, Math.round(60_000 / avg)));
      setBpm(nextBpm);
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
      aria-label={copy.deskInstrumentMetronomeName}
      style={{ touchAction: 'none' }}
      className={`fixed bottom-[21rem] left-2 z-25 w-[168px] select-none overflow-hidden rounded-[3px] border border-neutral-400/90 bg-[#fbfaf6]/95 p-2 text-neutral-950 shadow-[0_12px_28px_rgba(12,12,10,0.22)] dark:border-neutral-700 dark:bg-[#111115]/95 dark:text-white dark:shadow-[0_14px_34px_rgba(0,0,0,0.85)] sm:bottom-[23.75rem] sm:left-6 sm:w-[196px] sm:p-2.5 ${
        isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[9px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
          <Activity className="h-2.5 w-2.5" aria-hidden="true" />
          <span>{copy.deskMetronomeTitle}</span>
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

      <div className="mt-1.5 flex items-center justify-between gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <div className="font-mono text-xl font-semibold tracking-tight tabular-nums">
          {bpm} <span className="text-[9.5px] font-normal text-neutral-500">BPM</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleTapTempo}
            className="btn-keycap h-6 cursor-pointer px-2 font-mono text-[9px] font-semibold uppercase"
          >
            {copy.deskMetronomeTapBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              triggerHaptic(7);
              soundEngine.playChronometerToggle(!running, getPanX());
              setRunning((r) => !r);
            }}
            className="btn-keycap h-6 w-6 cursor-pointer"
          >
            {running ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
          </button>
        </div>
      </div>

      {/* 4/4 Beat Bars */}
      <div className="mt-2 grid grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((i) => {
          const lit = running && beat === i;
          return (
            <div
              key={i}
              className={`h-1.5 transition-colors ${
                lit
                  ? 'bg-neutral-950 dark:bg-white'
                  : 'bg-neutral-200 dark:bg-neutral-800'
              }`}
            />
          );
        })}
      </div>

      {/* Slider + +/- */}
      <div className="mt-2 flex items-center gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setBpm((b) => Math.max(40, b - 2))}
          className="btn-keycap h-5 w-5 cursor-pointer"
        >
          <Minus className="h-2.5 w-2.5" />
        </button>
        <input
          type="range"
          min={40}
          max={200}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          className="h-1 flex-1 cursor-pointer accent-neutral-950 dark:accent-white"
        />
        <button
          type="button"
          onClick={() => setBpm((b) => Math.min(200, b + 2))}
          className="btn-keycap h-5 w-5 cursor-pointer"
        >
          <Plus className="h-2.5 w-2.5" />
        </button>
      </div>
    </motion.div>
  );
}
