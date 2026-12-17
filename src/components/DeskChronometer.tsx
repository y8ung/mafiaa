import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskChronometerProps {
  lang: Language;
  isScrollOpen: boolean;
}

export function DeskChronometer({ lang, isScrollOpen }: DeskChronometerProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const lowTier = features.tier === 'low';
  const crownControls = useAnimationControls();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const handRef = useRef<SVGLineElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);
  const [bouncePulse, setBouncePulse] = useState(0);

  const [running, setRunning] = useState(false);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const baseElapsedMsRef = useRef(0);
  const startedAtPerfRef = useRef<number | null>(null);
  const lastWholeSecRef = useRef(0);

  // Pure mutable refs for 60fps compositor physics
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
    if (typeof window === 'undefined' || !containerRef.current) return -0.18;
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
      return { minX: -120, maxX: 600, minY: -600, maxY: 16 };
    }
    const isSmall = window.innerWidth < 640;
    const size = containerRef.current.offsetWidth || (isSmall ? 54 : 62);
    const marginBottom = isSmall ? 12 : 24;
    const leftOffset = isSmall ? 138 : 174;
    const minX = -Math.max(0, leftOffset - 6);
    const maxX = Math.max(0, window.innerWidth - leftOffset - size - 6);
    const minY = -Math.max(0, window.innerHeight - marginBottom - size - 6);
    const maxY = Math.max(0, marginBottom - 6);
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
        pos.x += (0 - pos.x) * 0.19;
        pos.y += (0 - pos.y) * 0.19;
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
          vel.vx *= 0.942;
          vel.vy *= 0.942;

          let bounced = false;
          let impactStrength = 0;

          if (pos.x < bounds.minX) {
            pos.x = bounds.minX;
            impactStrength = Math.max(impactStrength, Math.abs(vel.vx) / 24);
            vel.vx = Math.abs(vel.vx) * 0.56;
            bounced = true;
          } else if (pos.x > bounds.maxX) {
            pos.x = bounds.maxX;
            impactStrength = Math.max(impactStrength, Math.abs(vel.vx) / 24);
            vel.vx = -Math.abs(vel.vx) * 0.56;
            bounced = true;
          }

          if (pos.y < bounds.minY) {
            pos.y = bounds.minY;
            impactStrength = Math.max(impactStrength, Math.abs(vel.vy) / 24);
            vel.vy = Math.abs(vel.vy) * 0.56;
            bounced = true;
          } else if (pos.y > bounds.maxY) {
            pos.y = bounds.maxY;
            impactStrength = Math.max(impactStrength, Math.abs(vel.vy) / 24);
            vel.vy = -Math.abs(vel.vy) * 0.56;
            bounced = true;
          }

          if (bounced && impactStrength > 0.12) {
            soundEngine.playPaperweightImpact(Math.min(1, impactStrength), getPanX());
            triggerHaptic(7);
            setBouncePulse((n) => n + 1);
          }

          if (Math.hypot(vel.vx, vel.vy) > 2.2) {
            soundEngine.playPaperweightSlide(Math.min(1, Math.hypot(vel.vx, vel.vy) / 28), getPanX());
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
  }, [applyTransform, getClampedBounds, getPanX]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // Sweep hand animation & mechanical escapement tick-tock while running
  useEffect(() => {
    if (!running || typeof window === 'undefined') return;
    let frameId = 0;

    const tickLoop = () => {
      const startedAt = startedAtPerfRef.current ?? performance.now();
      const totalMs = baseElapsedMsRef.current + (performance.now() - startedAt);
      const secFloat = totalMs / 1000;
      const wholeSec = Math.floor(secFloat);

      if (handRef.current) {
        const deg = (secFloat % 60) * 6;
        handRef.current.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      }

      if (wholeSec !== lastWholeSecRef.current) {
        lastWholeSecRef.current = wholeSec;
        setDisplaySeconds(wholeSec);
        soundEngine.playChronometerTick(wholeSec % 2 === 1, getPanX());
      }

      frameId = window.requestAnimationFrame(tickLoop);
    };

    frameId = window.requestAnimationFrame(tickLoop);
    return () => window.cancelAnimationFrame(frameId);
  }, [getPanX, running]);

  const toggleChronometer = useCallback(() => {
    const nextRunning = !running;
    if (nextRunning) {
      startedAtPerfRef.current = performance.now();
    } else if (startedAtPerfRef.current !== null) {
      baseElapsedMsRef.current += performance.now() - startedAtPerfRef.current;
      startedAtPerfRef.current = null;
      const totalSec = Math.floor(baseElapsedMsRef.current / 1000);
      lastWholeSecRef.current = totalSec;
      setDisplaySeconds(totalSec);
    }
    setRunning(nextRunning);
    triggerHaptic(9);
    soundEngine.playChronometerToggle(nextRunning, getPanX());

    if (!lowTier && !prefersReducedMotion) {
      void crownControls.start({
        y: [0, 3.2, -0.5, 0],
        transition: { duration: 0.24, ease: 'easeOut' },
      });
    }
  }, [crownControls, getPanX, lowTier, prefersReducedMotion, running]);

  const resetChronometer = useCallback(() => {
    baseElapsedMsRef.current = 0;
    startedAtPerfRef.current = running ? performance.now() : null;
    lastWholeSecRef.current = 0;
    setDisplaySeconds(0);
    if (handRef.current) {
      handRef.current.style.transform = 'rotate(0deg)';
    }
    triggerHaptic(7);
    soundEngine.playChronometerToggle(false, getPanX());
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
    triggerHaptic(5);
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
    const stepDx = e.clientX - drag.lastClientX;
    const stepDy = e.clientY - drag.lastClientY;

    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;
    drag.lastTime = now;

    const instVx = (stepDx / dt) * 16.6;
    const instVy = (stepDy / dt) * 16.6;
    velRef.current.vx = velRef.current.vx * 0.45 + instVx * 0.55;
    velRef.current.vy = velRef.current.vy * 0.45 + instVy * 0.55;

    const bounds = getClampedBounds();
    posRef.current.x = Math.max(bounds.minX, Math.min(bounds.maxX, drag.startPosX + dxFromStart));
    posRef.current.y = Math.max(bounds.minY, Math.min(bounds.maxY, drag.startPosY + dyFromStart));

    if (drag.movedDist > 8) {
      setIsAwayFromHome(true);
      const speedNorm = Math.min(1, Math.hypot(instVx, instVy) / 26);
      if (speedNorm > 0.08) {
        soundEngine.playPaperweightSlide(speedNorm, getPanX());
      }
    }

    applyTransform();
    ensurePhysicsLoop();
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const wasTap = drag.movedDist < 7;
    dragStateRef.current = null;
    setIsDragging(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }

    if (wasTap) {
      velRef.current = { vx: 0, vy: 0 };
      toggleChronometer();
    } else {
      velRef.current.vx = Math.max(-34, Math.min(34, velRef.current.vx));
      velRef.current.vy = Math.max(-34, Math.min(34, velRef.current.vy));
      setIsAwayFromHome(
        Math.hypot(posRef.current.x, posRef.current.y) > 8 ||
          Math.hypot(velRef.current.vx, velRef.current.vy) > 1,
      );
      ensurePhysicsLoop();
    }
  };

  const handleDoubleClick = () => {
    velRef.current = { vx: 0, vy: 0 };
    returningHomeRef.current = true;
    triggerHaptic(9);
    soundEngine.playCompassLock(getPanX());
    ensurePhysicsLoop();
  };

  const minsStr = String(Math.floor(displaySeconds / 60) % 100).padStart(2, '0');
  const secsStr = String(displaySeconds % 60).padStart(2, '0');

  return (
    <div
      ref={containerRef}
      dir="ltr"
      role="button"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundEngine.unlock();
          toggleChronometer();
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleDoubleClick();
        }
      }}
      aria-label={`${copy.deskChronometerLabel} (${minsStr}:${secsStr})`}
      title={copy.deskChronometerHint}
      style={{ touchAction: 'none' }}
      className={`group fixed bottom-3 left-[6.35rem] z-20 flex h-[40px] w-[40px] select-none items-center justify-center rounded-full border transition-shadow sm:bottom-6 sm:left-[10.85rem] sm:h-[62px] sm:w-[62px] ${
        isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.04]'
      } ${
        isScrollOpen ? 'opacity-90 hover:opacity-100' : 'opacity-100'
      } border-neutral-400/90 bg-gradient-to-b from-[#fbfaf6] via-[#eee9dd] to-[#dbd4c5] text-neutral-950 shadow-[0_10px_26px_rgba(12,12,10,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-600/85 dark:from-[#232328] dark:via-[#141418] dark:to-[#08080a] dark:text-white dark:shadow-[0_12px_32px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] dark:focus-visible:outline-white`}
    >
      {/* Elastic collision ripple ring on desk bounce */}
      {bouncePulse > 0 && !prefersReducedMotion && (
        <motion.span
          key={`chrono-bounce-${bouncePulse}`}
          aria-hidden="true"
          initial={{ scale: 0.9, opacity: 0.65 }}
          animate={{ scale: 1.75, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/45 dark:border-white/45"
        />
      )}

      {/* Top brass winding crown */}
      <motion.span
        animate={crownControls}
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-1/2 h-2.5 w-3.5 -translate-x-1/2 rounded-t-[2px] border border-neutral-500 bg-[#e6dfd1] dark:border-neutral-600 dark:bg-[#1e1e23]"
      />

      {/* Side reset pusher button (accessible standalone click to reset stopwatch to 00:00) */}
      {(displaySeconds > 0 || running) && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.unlock();
            resetChronometer();
          }}
          aria-label={copy.deskChronometerResetLabel}
          title={copy.deskChronometerResetLabel}
          className="absolute -top-0.5 -right-1 z-10 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-neutral-500 bg-[#fbfaf6] font-mono text-[8px] font-bold text-neutral-950 shadow-xs transition-transform hover:scale-110 dark:border-neutral-500 dark:bg-[#16161b] dark:text-white"
        >
          ↺
        </button>
      )}

      {/* Inner dial track */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full border border-neutral-950/18 dark:border-white/15"
      />

      {/* Watch dial & sweep second hand */}
      <svg viewBox="0 0 64 64" className="pointer-events-none h-full w-full p-1">
        {Array.from({ length: 12 }).map((_, i) => {
          const rad = (i * 30 * Math.PI) / 180;
          const major = i % 3 === 0;
          const r1 = major ? 21.5 : 23;
          const r2 = 26;
          return (
            <line
              key={i}
              x1={32 + r1 * Math.sin(rad)}
              y1={32 - r1 * Math.cos(rad)}
              x2={32 + r2 * Math.sin(rad)}
              y2={32 - r2 * Math.cos(rad)}
              stroke="currentColor"
              strokeWidth={major ? 1.5 : 0.85}
              className={major ? 'opacity-80' : 'opacity-40'}
            />
          );
        })}

        {/* Sweep second hand */}
        <line
          ref={handRef}
          x1="32"
          y1="36"
          x2="32"
          y2="12"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          style={{ transformOrigin: '32px 32px' }}
          className={running ? 'text-amber-700 dark:text-amber-400' : 'opacity-85'}
        />
        <circle cx="32" cy="32" r="2.1" fill="currentColor" />
      </svg>

      {/* Recessed digital MM:SS aperture at lower hemisphere */}
      <span className="pointer-events-none absolute bottom-1.5 rounded-[2px] border border-neutral-950/20 bg-[#f6f3ea]/95 px-1 py-px font-mono text-[8.5px] font-semibold leading-none tracking-tight text-neutral-950 tabular-nums dark:border-white/20 dark:bg-[#0d0d10]/95 dark:text-white">
        {minsStr}:{secsStr}
      </span>

      {/* Return-to-home indicator when moved across desk */}
      {isAwayFromHome && !isDragging && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 -left-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-neutral-400 bg-[#fbfaf6] font-mono text-[8px] font-bold text-neutral-950 opacity-0 shadow-xs transition-opacity group-hover:opacity-100 dark:border-neutral-600 dark:bg-[#141418] dark:text-white"
        >
          ↺
        </span>
      )}
    </div>
  );
}
