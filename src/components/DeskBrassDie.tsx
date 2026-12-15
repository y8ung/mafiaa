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

interface DeskBrassDieProps {
  lang: Language;
  isScrollOpen: boolean;
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[32, 32]],
  2: [
    [21, 21],
    [43, 43],
  ],
  3: [
    [20, 20],
    [32, 32],
    [44, 44],
  ],
  4: [
    [21, 21],
    [43, 21],
    [21, 43],
    [43, 43],
  ],
  5: [
    [20, 20],
    [44, 20],
    [32, 32],
    [20, 44],
    [44, 44],
  ],
  6: [
    [21, 18.5],
    [43, 18.5],
    [21, 32],
    [43, 32],
    [21, 45.5],
    [43, 45.5],
  ],
};

export function DeskBrassDie({ lang, isScrollOpen }: DeskBrassDieProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const lowTier = features.tier === 'low';
  const arcControls = useAnimationControls();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);
  const [bouncePulse, setBouncePulse] = useState(0);
  const [faceValue, setFaceValue] = useState<number>(6);
  const [rollRot, setRollRot] = useState<{ rx: number; ry: number; rz: number }>({
    rx: 0,
    ry: 0,
    rz: 0,
  });
  const [resultLabel, setResultLabel] = useState<string | null>(null);

  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const returningHomeRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const isRollingRef = useRef(false);
  const rotAccumRef = useRef({ rx: 0, ry: 0, rz: 0 });
  const rollTimersRef = useRef<number[]>([]);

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

  const clearRollTimers = useCallback(() => {
    rollTimersRef.current.forEach((id) => window.clearTimeout(id));
    rollTimersRef.current = [];
  }, []);

  const getPanX = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return 0.45;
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
      return { minX: -600, maxX: 140, minY: -600, maxY: 16 };
    }
    const isSmall = window.innerWidth < 640;
    const size = containerRef.current.offsetWidth || (isSmall ? 52 : 60);
    const marginBottom = isSmall ? 12 : 24;
    const rightOffset = isSmall ? 130 : 156;
    const minX = -Math.max(0, window.innerWidth - rightOffset - size - 6);
    const maxX = Math.max(0, rightOffset - 6);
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
      clearRollTimers();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [clearRollTimers]);

  const triggerDieRoll = useCallback(() => {
    if (isRollingRef.current) return;
    isRollingRef.current = true;
    clearRollTimers();
    setResultLabel(null);

    const nextValue = Math.floor(Math.random() * 6) + 1;
    const midValue = ((nextValue + 1 + Math.floor(Math.random() * 4)) % 6) + 1;

    const pan = getPanX();
    triggerHaptic(8);
    soundEngine.playDiceRoll(pan);

    if (!lowTier && !prefersReducedMotion) {
      rotAccumRef.current = {
        rx: rotAccumRef.current.rx + 360 * 2,
        ry: rotAccumRef.current.ry + 360 * (Math.random() > 0.5 ? 1 : -1),
        rz: rotAccumRef.current.rz + 90 * (Math.floor(Math.random() * 3) + 1),
      };
      setRollRot({ ...rotAccumRef.current });

      void arcControls.start({
        y: [0, -34, 2, -10, 0],
        scale: [1, 1.12, 0.96, 1.03, 1],
        transition: { duration: 0.54, times: [0, 0.36, 0.7, 0.88, 1], ease: 'easeOut' },
      });

      const midTimer = window.setTimeout(() => {
        setFaceValue(midValue);
      }, 160);
      rollTimersRef.current.push(midTimer);
    }

    const settleDelay = prefersReducedMotion || lowTier ? 130 : 420;
    const settleTimer = window.setTimeout(() => {
      setFaceValue(nextValue);
      triggerHaptic(7);
      const numeral = ROMAN_NUMERALS[nextValue - 1] || 'I';
      setResultLabel(copy.deskDieResult(nextValue, numeral));
      isRollingRef.current = false;

      const hideTimer = window.setTimeout(() => {
        setResultLabel(null);
      }, 1750);
      rollTimersRef.current.push(hideTimer);
    }, settleDelay);
    rollTimersRef.current.push(settleTimer);
  }, [arcControls, clearRollTimers, copy, getPanX, lowTier, prefersReducedMotion]);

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
    const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, drag.startPosX + dxFromStart));
    const nextY = Math.max(bounds.minY, Math.min(bounds.maxY, drag.startPosY + dyFromStart));
    posRef.current.x = nextX;
    posRef.current.y = nextY;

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
      triggerDieRoll();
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

  const pips = PIP_COORDS[faceValue] || PIP_COORDS[6];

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
          triggerDieRoll();
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleDoubleClick();
        }
      }}
      aria-label={`${copy.deskDieLabel} — ${faceValue}`}
      title={copy.deskDieHint}
      style={{ touchAction: 'none', perspective: '760px' }}
      className={`group fixed bottom-3 right-[8.15rem] z-20 flex h-[52px] w-[52px] select-none items-center justify-center rounded-[9px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:bottom-6 sm:right-[9.75rem] sm:h-[60px] sm:w-[60px] dark:focus-visible:outline-white ${
        isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.04]'
      } ${isScrollOpen ? 'opacity-90 hover:opacity-100' : 'opacity-100'}`}
    >
      {bouncePulse > 0 && !prefersReducedMotion && (
        <motion.span
          key={`die-bounce-${bouncePulse}`}
          aria-hidden="true"
          initial={{ scale: 0.9, opacity: 0.6 }}
          animate={{ scale: 1.7, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 rounded-[9px] border border-neutral-950/45 dark:border-white/45"
        />
      )}

      {resultLabel && (
        <motion.span
          aria-live="polite"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: -6 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[2px] border border-neutral-900 bg-[#fbfaf6] px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] text-neutral-950 uppercase shadow-sm dark:border-neutral-400 dark:bg-[#0d0d10] dark:text-white"
        >
          {resultLabel}
        </motion.span>
      )}

      <motion.div
        animate={arcControls}
        className="pointer-events-none relative h-full w-full"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <motion.div
          animate={{ rotateX: rollRot.rx, rotateY: rollRot.ry, rotateZ: rollRot.rz }}
          transition={{
            duration: prefersReducedMotion || lowTier ? 0.14 : 0.52,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative flex h-full w-full items-center justify-center rounded-[9px] border border-neutral-500/85 bg-gradient-to-br from-[#fdfbf6] via-[#ede7d9] to-[#d6cebc] text-neutral-950 shadow-[0_10px_24px_rgba(12,12,10,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-neutral-500/80 dark:from-[#26262c] dark:via-[#15151a] dark:to-[#08080b] dark:text-amber-100 dark:shadow-[0_12px_30px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.14)]"
        >
          {/* Chamfered inner frame */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] rounded-[6px] border border-neutral-950/15 dark:border-amber-200/15"
          />

          <svg viewBox="0 0 64 64" className="h-full w-full p-1">
            {/* Subtle concave circular cup on the die face */}
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.65"
              className="opacity-20"
            />
            {pips.map(([cx, cy], idx) => (
              <g key={`${faceValue}-${idx}`}>
                <circle cx={cx} cy={cy} r={faceValue === 1 ? 6.4 : 4.35} fill="currentColor" className="opacity-90" />
                <circle
                  cx={cx - 0.8}
                  cy={cy - 0.8}
                  r={faceValue === 1 ? 2.1 : 1.35}
                  fill="currentColor"
                  className="opacity-25 text-white dark:text-amber-50"
                />
              </g>
            ))}
          </svg>
        </motion.div>
      </motion.div>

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
