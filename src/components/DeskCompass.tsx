import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskCompassProps {
  lang: Language;
  isScrollOpen: boolean;
}

function normalizeDegDelta(target: number, current: number): number {
  let diff = ((target - current) % 360 + 540) % 360 - 180;
  if (diff < -180) diff += 360;
  return diff;
}

export function DeskCompass({ lang, isScrollOpen }: DeskCompassProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const lowTier = features.tier === 'low';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const needleRef = useRef<HTMLDivElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);
  const [bouncePulse, setBouncePulse] = useState(0);

  // Pure mutable refs for zero-rerender 60fps compositor physics
  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const needleAngleRef = useRef(0);
  const needleVelRef = useRef(0);
  const targetNorthRef = useRef(0);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const returningHomeRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastStepAngleRef = useRef(0);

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
    if (typeof window === 'undefined' || !containerRef.current) return -0.6;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    return Math.max(-0.85, Math.min(0.85, (cx / Math.max(1, window.innerWidth)) * 2 - 1));
  }, []);

  const applyTransforms = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.style.transform = `translate3d(${posRef.current.x.toFixed(2)}px, ${posRef.current.y.toFixed(2)}px, 0)`;
    }
    if (needleRef.current) {
      needleRef.current.style.transform = `rotate(${needleAngleRef.current.toFixed(2)}deg)`;
    }
  }, []);

  const getClampedBounds = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) {
      return { minX: 0, maxX: 600, minY: -600, maxY: 0 };
    }
    const size = containerRef.current.offsetWidth || 68;
    const margin = window.innerWidth < 640 ? 12 : 24;
    // Home anchor is bottom: margin, left: margin (x=0, y=0)
    const minX = -(margin - 6);
    const maxX = Math.max(0, window.innerWidth - margin - size - 6);
    const minY = -Math.max(0, window.innerHeight - margin - size - 6);
    const maxY = margin - 6;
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
            needleVelRef.current += (vel.vx - vel.vy) * 0.55;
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

      // Compute magnetic target angle toward cursor (or true North if no cursor)
      if (!lowTier && !prefersReducedMotion && pointerPosRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = pointerPosRef.current.x - cx;
        const dy = pointerPosRef.current.y - cy;
        if (Math.hypot(dx, dy) > 10) {
          targetNorthRef.current = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        }
      }

      // Update magnetic compass needle spring + flick-spin velocity
      const diff = normalizeDegDelta(targetNorthRef.current, needleAngleRef.current);
      if (Math.abs(needleVelRef.current) > 0.14 || Math.abs(diff) > 0.25) {
        const magneticPull = Math.abs(needleVelRef.current) > 4 ? 0.014 : 0.075;
        needleVelRef.current = needleVelRef.current * 0.948 + diff * magneticPull;
        needleAngleRef.current += needleVelRef.current;

        // Play jewel-bearing ratchet ticks when spinning quickly
        const stepBucket = Math.floor(needleAngleRef.current / 36);
        if (stepBucket !== lastStepAngleRef.current && Math.abs(needleVelRef.current) > 4.2) {
          lastStepAngleRef.current = stepBucket;
          soundEngine.playCompassSpinStep(Math.min(1, Math.abs(needleVelRef.current) / 30), getPanX());
        }
        active = true;
      } else {
        needleAngleRef.current = targetNorthRef.current;
        needleVelRef.current = 0;
      }

      applyTransforms();

      if (active) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [applyTransforms, getClampedBounds, getPanX, lowTier, prefersReducedMotion]);

  useEffect(() => {
    if (lowTier || prefersReducedMotion || typeof window === 'undefined') return;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      ensurePhysicsLoop();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [ensurePhysicsLoop, lowTier, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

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

    // Velocity in px per ~16ms frame
    const instVx = (stepDx / dt) * 16.6;
    const instVy = (stepDy / dt) * 16.6;
    velRef.current.vx = velRef.current.vx * 0.45 + instVx * 0.55;
    velRef.current.vy = velRef.current.vy * 0.45 + instVy * 0.55;

    const bounds = getClampedBounds();
    const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, drag.startPosX + dxFromStart));
    const nextY = Math.max(bounds.minY, Math.min(bounds.maxY, drag.startPosY + dyFromStart));
    posRef.current.x = nextX;
    posRef.current.y = nextY;

    // Torque needle based on swipe motion
    needleVelRef.current += (stepDx - stepDy) * 0.14;

    if (drag.movedDist > 8) {
      setIsAwayFromHome(true);
      const speedNorm = Math.min(1, Math.hypot(instVx, instVy) / 26);
      if (speedNorm > 0.08) {
        soundEngine.playPaperweightSlide(speedNorm, getPanX());
      }
    }

    applyTransforms();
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
      // Tap flick-spins the compass needle cleanly
      velRef.current = { vx: 0, vy: 0 };
      const spinDir = needleVelRef.current >= 0 ? 1 : -1;
      needleVelRef.current += spinDir * (24 + Math.random() * 14);
      triggerHaptic(8);
      soundEngine.playCompassSpinStep(0.9, getPanX());
    } else {
      // Clamp fling speed safely
      velRef.current.vx = Math.max(-34, Math.min(34, velRef.current.vx));
      velRef.current.vy = Math.max(-34, Math.min(34, velRef.current.vy));
      setIsAwayFromHome(Math.hypot(posRef.current.x, posRef.current.y) > 8 || Math.hypot(velRef.current.vx, velRef.current.vy) > 1);
    }

    ensurePhysicsLoop();
  };

  const handleDoubleClick = () => {
    velRef.current = { vx: 0, vy: 0 };
    returningHomeRef.current = true;
    targetNorthRef.current = 0;
    needleVelRef.current += 16;
    triggerHaptic(9);
    soundEngine.playCompassLock(getPanX());
    ensurePhysicsLoop();
  };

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
          needleVelRef.current += 28;
          soundEngine.playCompassSpinStep(0.95, getPanX());
          ensurePhysicsLoop();
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleDoubleClick();
        }
      }}
      aria-label={copy.deskCompassLabel}
      title={copy.deskCompassHint}
      style={{ touchAction: 'none' }}
      className={`group fixed bottom-3 left-2 z-20 flex h-[42px] w-[42px] select-none items-center justify-center rounded-full border transition-shadow sm:bottom-6 sm:left-6 sm:h-[68px] sm:w-[68px] ${
        isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.04]'
      } ${
        isScrollOpen ? 'opacity-90 hover:opacity-100' : 'opacity-100'
      } border-neutral-400/90 bg-gradient-to-b from-[#fbfaf6] via-[#f1eee6] to-[#ded8cb] text-neutral-950 shadow-[0_10px_28px_rgba(12,12,10,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-600/85 dark:from-[#232327] dark:via-[#141418] dark:to-[#08080a] dark:text-white dark:shadow-[0_12px_34px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] dark:focus-visible:outline-white`}
    >
      {/* Elastic collision ripple ring on desk bounce */}
      {bouncePulse > 0 && !prefersReducedMotion && (
        <motion.span
          key={`compass-bounce-${bouncePulse}`}
          aria-hidden="true"
          initial={{ scale: 0.9, opacity: 0.65 }}
          animate={{ scale: 1.75, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/45 dark:border-white/45"
        />
      )}

      {/* Inner beveled bezel */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-full border border-neutral-950/15 dark:border-white/12"
      />

      {/* Engraved compass rose & cardinal markings */}
      <svg viewBox="0 0 64 64" className="pointer-events-none h-full w-full p-1.5">
        <circle
          cx="32"
          cy="32"
          r="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          className="opacity-25"
        />
        {Array.from({ length: 24 }).map((_, i) => {
          const major = i % 6 === 0;
          const mid = i % 3 === 0;
          const a = (i * 15 * Math.PI) / 180;
          const r1 = major ? 21 : mid ? 23 : 24.2;
          const r2 = 26;
          return (
            <line
              key={i}
              x1={32 + Math.cos(a) * r1}
              y1={32 + Math.sin(a) * r1}
              x2={32 + Math.cos(a) * r2}
              y2={32 + Math.sin(a) * r2}
              stroke="currentColor"
              strokeWidth={major ? '1.3' : mid ? '0.8' : '0.45'}
              className={major ? 'opacity-85' : 'opacity-40'}
            />
          );
        })}
        <text
          x="32"
          y="16.5"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[6px] font-bold tracking-tighter opacity-85"
        >
          N
        </text>
        <text
          x="32"
          y="51"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[5.5px] opacity-55"
        >
          S
        </text>
        <text
          x="48.5"
          y="33.8"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[5.5px] opacity-55"
        >
          E
        </text>
        <text
          x="15.5"
          y="33.8"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[5.5px] opacity-55"
        >
          W
        </text>
      </svg>

      {/* Rotating magnetic needle */}
      <div
        ref={needleRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full p-1.5">
          {/* North pointer (solid high-contrast ink/ivory) */}
          <polygon
            points="32,12 35.2,32 28.8,32"
            fill="currentColor"
            className="text-neutral-950 dark:text-white"
          />
          {/* South counterweight (engraved outline) */}
          <polygon
            points="32,52 35.2,32 28.8,32"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.1"
            className="text-neutral-700 opacity-75 dark:text-neutral-400"
          />
        </svg>
      </div>

      {/* Jewel center pivot cap */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute h-2 w-2 rounded-full border border-white/80 bg-neutral-950 shadow-xs dark:border-neutral-950 dark:bg-white"
      />

      {/* Tiny subtle return-to-home indicator only when moved far away */}
      {isAwayFromHome && !isDragging && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-neutral-400 bg-[#fbfaf6] font-mono text-[8px] font-bold text-neutral-950 opacity-0 shadow-xs transition-opacity group-hover:opacity-100 dark:border-neutral-600 dark:bg-[#141418] dark:text-white"
        >
          ↺
        </span>
      )}
    </div>
  );
}
