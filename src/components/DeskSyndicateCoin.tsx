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

interface DeskSyndicateCoinProps {
  lang: Language;
  isScrollOpen: boolean;
}

type CoinSide = 'heads' | 'tails';

export function DeskSyndicateCoin({ lang, isScrollOpen }: DeskSyndicateCoinProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const lowTier = features.tier === 'low';
  const arcControls = useAnimationControls();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);
  const [bouncePulse, setBouncePulse] = useState(0);
  const [coinSide, setCoinSide] = useState<CoinSide>('heads');
  const [flipDeg, setFlipDeg] = useState(0);
  const [resultLabel, setResultLabel] = useState<string | null>(null);

  // Pure mutable refs for zero-rerender 60fps compositor physics
  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const returningHomeRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const flipDegRef = useRef(0);
  const isFlippingRef = useRef(false);
  const flipTimersRef = useRef<number[]>([]);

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

  const clearFlipTimers = useCallback(() => {
    flipTimersRef.current.forEach((id) => window.clearTimeout(id));
    flipTimersRef.current = [];
  }, []);

  const getPanX = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return 0.6;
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
      return { minX: -600, maxX: 70, minY: -600, maxY: 16 };
    }
    const isSmall = window.innerWidth < 640;
    const size = containerRef.current.offsetWidth || (isSmall ? 52 : 60);
    const marginBottom = isSmall ? 12 : 24;
    const rightOffset = isSmall ? 68 : 84;
    // Home anchor is bottom: marginBottom, right: rightOffset (x=0, y=0)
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
      clearFlipTimers();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [clearFlipTimers]);

  const triggerCoinFlip = useCallback(() => {
    if (isFlippingRef.current) return;
    isFlippingRef.current = true;
    clearFlipTimers();

    const nextSide: CoinSide = Math.random() < 0.5 ? 'heads' : 'tails';
    const currentTurns = Math.floor(flipDegRef.current / 360);
    let nextDeg = (currentTurns + (lowTier || prefersReducedMotion ? 1 : 3)) * 360 + (nextSide === 'tails' ? 180 : 0);
    if (nextDeg - flipDegRef.current < (lowTier || prefersReducedMotion ? 180 : 900)) {
      nextDeg += 360;
    }

    flipDegRef.current = nextDeg;
    setFlipDeg(nextDeg);
    setCoinSide(nextSide);
    setResultLabel(null);

    const pan = getPanX();
    triggerHaptic(9);
    soundEngine.playCoinFlip(pan);

    if (!lowTier && !prefersReducedMotion) {
      void arcControls.start({
        y: [0, -56, 2, -8, 0],
        scale: [1, 1.18, 0.96, 1.03, 1],
        transition: { duration: 0.72, times: [0, 0.42, 0.78, 0.9, 1], ease: 'easeOut' },
      });
    }

    const landDelay = prefersReducedMotion ? 180 : 610;
    const landTimer = window.setTimeout(() => {
      soundEngine.playCoinLand(getPanX());
      triggerHaptic(7);
      setResultLabel(nextSide === 'heads' ? copy.deskCoinHeads : copy.deskCoinTails);
      isFlippingRef.current = false;

      const hideTimer = window.setTimeout(() => {
        setResultLabel(null);
      }, 1700);
      flipTimersRef.current.push(hideTimer);
    }, landDelay);
    flipTimersRef.current.push(landTimer);
  }, [arcControls, clearFlipTimers, copy.deskCoinHeads, copy.deskCoinTails, getPanX, lowTier, prefersReducedMotion]);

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
      triggerCoinFlip();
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
          triggerCoinFlip();
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleDoubleClick();
        }
      }}
      aria-label={`${copy.deskCoinLabel} — ${coinSide === 'heads' ? copy.deskCoinHeads : copy.deskCoinTails}`}
      title={copy.deskCoinHint}
      style={{ touchAction: 'none', perspective: '760px' }}
      className={`group fixed bottom-3 right-[4.25rem] z-20 flex h-[52px] w-[52px] select-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:bottom-6 sm:right-[5.25rem] sm:h-[60px] sm:w-[60px] dark:focus-visible:outline-white ${
        isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.04]'
      } ${isScrollOpen ? 'opacity-90 hover:opacity-100' : 'opacity-100'}`}
    >
      {/* Elastic collision ripple ring on desk bounce */}
      {bouncePulse > 0 && !prefersReducedMotion && (
        <motion.span
          key={`coin-bounce-${bouncePulse}`}
          aria-hidden="true"
          initial={{ scale: 0.9, opacity: 0.65 }}
          animate={{ scale: 1.75, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/45 dark:border-white/45"
        />
      )}

      {/* Result callout above coin on landing */}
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

      {/* Parabolic vertical flip arc wrapper */}
      <motion.div
        animate={arcControls}
        className="pointer-events-none relative h-full w-full"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* 3D spinning medallion */}
        <motion.div
          animate={{ rotateX: flipDeg }}
          transition={{
            duration: prefersReducedMotion ? 0.16 : 0.72,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* OBVERSE: HEADS (Crest) */}
          <div
            style={{ backfaceVisibility: 'hidden' }}
            className="absolute inset-0 flex items-center justify-center rounded-full border border-neutral-500/90 bg-gradient-to-b from-[#fcfbf7] via-[#ede8dc] to-[#d6cfc0] text-neutral-950 shadow-[0_10px_24px_rgba(12,12,10,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-neutral-500/80 dark:from-[#26262b] dark:via-[#151519] dark:to-[#070709] dark:text-white dark:shadow-[0_12px_30px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.14)]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3px] rounded-full border border-neutral-950/20 dark:border-white/15"
            />
            <svg viewBox="0 0 64 64" className="h-full w-full p-1">
              <circle
                cx="32"
                cy="32"
                r="25.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.6"
                className="opacity-25"
              />
              {Array.from({ length: 24 }).map((_, i) => {
                const a = (i * 15 * Math.PI) / 180;
                const r1 = i % 2 === 0 ? 23.2 : 24;
                return (
                  <line
                    key={i}
                    x1={32 + Math.cos(a) * r1}
                    y1={32 + Math.sin(a) * r1}
                    x2={32 + Math.cos(a) * 25.5}
                    y2={32 + Math.sin(a) * 25.5}
                    stroke="currentColor"
                    strokeWidth={i % 2 === 0 ? '0.9' : '0.45'}
                    className="opacity-55"
                  />
                );
              })}
              {/* Engraved archival diamond frame & crest */}
              <polygon
                points="32,12 46,32 32,52 18,32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.05"
                className="opacity-70"
              />
              {/* Stylized fedora crown motif */}
              <path
                d="M23 30.5 L26.5 23.5 L32 25 L37.5 23.5 L41 30.5 Z"
                fill="currentColor"
                className="opacity-90"
              />
              <line
                x1="19.5"
                y1="30.8"
                x2="44.5"
                y2="30.8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <text
                x="32"
                y="40.5"
                textAnchor="middle"
                fill="currentColor"
                className="font-mono text-[6.5px] font-bold tracking-[0.18em]"
              >
                M·R
              </text>
            </svg>
          </div>

          {/* REVERSE: TAILS (Scales) */}
          <div
            style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
            className="absolute inset-0 flex items-center justify-center rounded-full border border-neutral-600/90 bg-gradient-to-b from-[#ece7da] via-[#dcd5c5] to-[#c7beb0] text-neutral-950 shadow-[0_10px_24px_rgba(12,12,10,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-neutral-500/80 dark:from-[#1f1f24] dark:via-[#111115] dark:to-[#050507] dark:text-white dark:shadow-[0_12px_30px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3px] rounded-full border border-neutral-950/20 dark:border-white/15"
            />
            <svg viewBox="0 0 64 64" className="h-full w-full p-1">
              <circle
                cx="32"
                cy="32"
                r="25.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.6"
                className="opacity-25"
              />
              {Array.from({ length: 24 }).map((_, i) => {
                const a = (i * 15 * Math.PI) / 180;
                const r1 = i % 2 === 0 ? 23.2 : 24;
                return (
                  <line
                    key={i}
                    x1={32 + Math.cos(a) * r1}
                    y1={32 + Math.sin(a) * r1}
                    x2={32 + Math.cos(a) * 25.5}
                    y2={32 + Math.sin(a) * 25.5}
                    stroke="currentColor"
                    strokeWidth={i % 2 === 0 ? '0.9' : '0.45'}
                    className="opacity-55"
                  />
                );
              })}
              {/* Archival Scales & Vertical Plumb */}
              <line x1="32" y1="15" x2="32" y2="46" stroke="currentColor" strokeWidth="1.2" />
              <line x1="25" y1="46" x2="39" y2="46" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              <line x1="20" y1="22.5" x2="44" y2="22.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              <path
                d="M20 22.5 L16.5 31.5 L23.5 31.5 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.95"
              />
              <path
                d="M44 22.5 L40.5 31.5 L47.5 31.5 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.95"
              />
              <circle cx="32" cy="15" r="1.7" fill="currentColor" />
            </svg>
          </div>
        </motion.div>
      </motion.div>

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
