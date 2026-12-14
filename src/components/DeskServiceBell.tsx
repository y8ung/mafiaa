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

interface DeskServiceBellProps {
  lang: Language;
  isScrollOpen: boolean;
}

export function DeskServiceBell({ lang, isScrollOpen }: DeskServiceBellProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const lowTier = features.tier === 'low';
  const plungerControls = useAnimationControls();
  const domeControls = useAnimationControls();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);
  const [bouncePulse, setBouncePulse] = useState(0);
  const [strikePulse, setStrikePulse] = useState(0);

  // Pure mutable refs for 60fps compositor physics
  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const returningHomeRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastStrikeAtRef = useRef(0);
  const strikeComboRef = useRef(0);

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
      return { minX: -60, maxX: 600, minY: -600, maxY: 16 };
    }
    const isSmall = window.innerWidth < 640;
    const size = containerRef.current.offsetWidth || (isSmall ? 52 : 60);
    const marginBottom = isSmall ? 12 : 24;
    const leftOffset = isSmall ? 76 : 100;
    // Home anchor is bottom: marginBottom, left: leftOffset (x=0, y=0)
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

  const triggerBellStrike = useCallback(() => {
    const now = performance.now();
    if (now - lastStrikeAtRef.current < 750) {
      strikeComboRef.current = Math.min(5, strikeComboRef.current + 1);
    } else {
      strikeComboRef.current = 0;
    }
    lastStrikeAtRef.current = now;

    setStrikePulse((n) => n + 1);
    triggerHaptic(11);
    soundEngine.playDeskBellStrike(getPanX(), strikeComboRef.current);

    if (!lowTier && !prefersReducedMotion) {
      void plungerControls.start({
        y: [0, 4.5, -0.6, 0],
        transition: { duration: 0.28, times: [0, 0.28, 0.72, 1], ease: 'easeOut' },
      });
      void domeControls.start({
        rotate: [0, -2.5, 2.2, -1.2, 0.6, 0],
        scale: [1, 1.03, 0.985, 1.01, 1],
        transition: { duration: 0.45, ease: 'easeOut' },
      });
    }
  }, [domeControls, getPanX, lowTier, plungerControls, prefersReducedMotion]);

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
      triggerBellStrike();
    } else {
      velRef.current.vx = Math.max(-34, Math.min(34, velRef.current.vx));
      velRef.current.vy = Math.max(-34, Math.min(34, velRef.current.vy));
      setIsAwayFromHome(
        Math.hypot(posRef.current.x, posRef.current.y) > 8 ||
          Math.hypot(velRef.current.vx, velRef.current.vy) > 1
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
          triggerBellStrike();
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleDoubleClick();
        }
      }}
      aria-label={copy.deskBellLabel}
      title={copy.deskBellHint}
      style={{ touchAction: 'none' }}
      className={`group fixed bottom-3 left-[4.75rem] z-20 flex h-[52px] w-[52px] select-none items-center justify-center rounded-full border transition-shadow sm:bottom-6 sm:left-[6.25rem] sm:h-[60px] sm:w-[60px] ${
        isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.04]'
      } ${
        isScrollOpen ? 'opacity-90 hover:opacity-100' : 'opacity-100'
      } border-neutral-400/90 bg-gradient-to-b from-[#fbfaf6] via-[#eee9dd] to-[#dbd4c5] text-neutral-950 shadow-[0_10px_26px_rgba(12,12,10,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-600/85 dark:from-[#232328] dark:via-[#141418] dark:to-[#08080a] dark:text-white dark:shadow-[0_12px_32px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] dark:focus-visible:outline-white`}
    >
      {/* Acoustic ring waves when struck */}
      {strikePulse > 0 && !prefersReducedMotion && (
        <>
          <motion.span
            key={`bell-ring-a-${strikePulse}`}
            aria-hidden="true"
            initial={{ scale: 0.85, opacity: 0.85 }}
            animate={{ scale: 2.15, opacity: 0 }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/55 dark:border-white/60"
          />
          {!lowTier && (
            <motion.span
              key={`bell-ring-b-${strikePulse}`}
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.5 }}
              animate={{ scale: 2.65, opacity: 0 }}
              transition={{ duration: 0.95, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/30 dark:border-white/30"
            />
          )}
        </>
      )}

      {/* Elastic collision ripple ring on desk bounce */}
      {bouncePulse > 0 && !prefersReducedMotion && (
        <motion.span
          key={`bell-bounce-${bouncePulse}`}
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

      {/* Archival concierge service bell artwork */}
      <motion.svg
        viewBox="0 0 64 64"
        animate={domeControls}
        className="pointer-events-none h-full w-full p-1.5"
      >
        {/* Spring-loaded plunger stem & crown */}
        <motion.g animate={plungerControls}>
          <rect
            x="30.2"
            y="14"
            width="3.6"
            height="6.5"
            rx="1"
            fill="currentColor"
            className="opacity-75"
          />
          <rect
            x="25.5"
            y="11"
            width="13"
            height="3.8"
            rx="1.9"
            fill="currentColor"
          />
        </motion.g>

        {/* Bell dome */}
        <path
          d="M16 41 C16 25.5, 22.5 19.5, 32 19.5 C41.5 19.5, 48 25.5, 48 41 Z"
          fill="currentColor"
          className="opacity-90"
        />

        {/* Specular engraved rib highlight on dome */}
        <path
          d="M21 37.5 C21.8 27.5, 25.8 23.2, 30.8 22.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="text-[#fbfaf6] opacity-75 dark:text-[#0d0d10]"
        />

        {/* Sound rim flange */}
        <rect
          x="13"
          y="40.5"
          width="38"
          height="3.2"
          rx="1.6"
          fill="currentColor"
        />

        {/* Weighted ebony plinth base */}
        <path
          d="M15 44.5 L49 44.5 L51 49.5 C51 50.6, 50.1 51.4, 49 51.4 L15 51.4 C13.9 51.4, 13 50.6, 13 49.5 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="opacity-85"
        />
        <line
          x1="18"
          y1="47.8"
          x2="46"
          y2="47.8"
          stroke="currentColor"
          strokeWidth="1"
          className="opacity-45"
        />
      </motion.svg>

      {/* Tiny return-to-home indicator when moved away */}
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
