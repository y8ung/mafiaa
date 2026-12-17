import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface DeskWaxStampProps {
  lang: Language;
  isScrollOpen: boolean;
}

type WaxInkStyle = 'obsidian' | 'crimson' | 'brass';

const WAX_STYLES: readonly WaxInkStyle[] = ['obsidian', 'crimson', 'brass'] as const;

interface StampImpression {
  id: number;
  x: number;
  y: number;
  rotate: number;
  style: WaxInkStyle;
  word: string;
}

export function DeskWaxStamp({ lang, isScrollOpen }: DeskWaxStampProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const lowTier = features.tier === 'low';
  const plungeControls = useAnimationControls();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAwayFromHome, setIsAwayFromHome] = useState(false);
  const [bouncePulse, setBouncePulse] = useState(0);
  const [styleIdx, setStyleIdx] = useState(0);
  const [impressions, setImpressions] = useState<StampImpression[]>([]);

  const posRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const returningHomeRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const impressionTimersRef = useRef<number[]>([]);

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
    if (typeof window === 'undefined' || !containerRef.current) return 0.1;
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
      return { minX: -600, maxX: 200, minY: -600, maxY: 16 };
    }
    const isSmall = window.innerWidth < 640;
    const size = containerRef.current.offsetWidth || (isSmall ? 52 : 60);
    const marginBottom = isSmall ? 12 : 24;
    const rightOffset = isSmall ? 194 : 228;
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
    const timers = impressionTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const triggerStampPress = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 260;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight - 60;
    const currentStyle = WAX_STYLES[styleIdx % WAX_STYLES.length];
    const words = copy.deskStampSealWords;
    const word = words[Math.floor(Math.random() * words.length)] || 'SEALED';
    const stampId = Date.now() + Math.floor(Math.random() * 1000);

    triggerHaptic(12);
    soundEngine.playDeskStampPress(getPanX(), styleIdx);

    if (!lowTier && !prefersReducedMotion) {
      void plungeControls.start({
        scale: [1, 0.86, 1.07, 0.98, 1],
        y: [0, 6, -4, 1, 0],
        transition: { duration: 0.36, times: [0, 0.28, 0.62, 0.84, 1], ease: 'easeOut' },
      });
    }

    setImpressions((prev) =>
      [
        ...prev,
        {
          id: stampId,
          x,
          y,
          rotate: (Math.random() - 0.5) * 22,
          style: currentStyle,
          word,
        },
      ].slice(-3),
    );

    const expireId = window.setTimeout(() => {
      setImpressions((prev) => prev.filter((item) => item.id !== stampId));
    }, 3900);
    impressionTimersRef.current.push(expireId);
  }, [copy.deskStampSealWords, getPanX, lowTier, plungeControls, prefersReducedMotion, styleIdx]);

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
      triggerStampPress();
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

  const activeStyle = WAX_STYLES[styleIdx % WAX_STYLES.length];
  const collarDotClass =
    activeStyle === 'crimson'
      ? 'bg-red-800 dark:bg-red-500'
      : activeStyle === 'brass'
        ? 'bg-amber-700 dark:bg-amber-400'
        : 'bg-neutral-900 dark:bg-neutral-200';

  return (
    <>
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-[15] overflow-hidden" aria-hidden="true">
            <AnimatePresence>
              {impressions.map((imp) => {
                const waxClasses =
                  imp.style === 'crimson'
                    ? 'border-red-950/75 bg-gradient-to-br from-red-800/85 via-red-900/80 to-red-950/85 text-red-100'
                    : imp.style === 'brass'
                      ? 'border-amber-900/75 bg-gradient-to-br from-amber-600/80 via-amber-700/75 to-amber-900/85 text-amber-50'
                      : 'border-neutral-900/80 bg-gradient-to-br from-neutral-800/80 via-neutral-900/85 to-black/85 text-neutral-100 dark:border-neutral-400/60';
                return (
                  <motion.div
                    key={imp.id}
                    initial={{ scale: 0.55, opacity: 0 }}
                    animate={{ scale: 1, opacity: [0.92, 0.85, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{
                      scale: { duration: 0.16, ease: 'easeOut' },
                      opacity: { duration: 3.9, times: [0, 0.72, 1], ease: 'easeInOut' },
                    }}
                    style={{
                      left: `${imp.x}px`,
                      top: `${imp.y}px`,
                      transform: `translate(-50%, -50%) rotate(${imp.rotate.toFixed(1)}deg)`,
                    }}
                    className={`fixed flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed shadow-[0_6px_18px_rgba(0,0,0,0.28),inset_0_1px_2px_rgba(255,255,255,0.22)] ${waxClasses}`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-current/45">
                      <span className="font-mono text-[8px] font-bold tracking-[0.16em] uppercase">
                        {imp.word}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>,
          document.body,
        )}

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
            triggerStampPress();
          } else if (e.key.toLowerCase() === 'r') {
            e.preventDefault();
            handleDoubleClick();
          }
        }}
        aria-label={copy.deskStampLabel}
        title={copy.deskStampHint}
        style={{ touchAction: 'none' }}
        className={`group fixed bottom-3 right-[9.55rem] z-20 flex h-[40px] w-[40px] select-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:bottom-6 sm:right-[14.25rem] sm:h-[60px] sm:w-[60px] dark:focus-visible:outline-white ${
          isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.04]'
        } ${isScrollOpen ? 'opacity-90 hover:opacity-100' : 'opacity-100'}`}
      >
        {bouncePulse > 0 && !prefersReducedMotion && (
          <motion.span
            key={`stamp-bounce-${bouncePulse}`}
            aria-hidden="true"
            initial={{ scale: 0.9, opacity: 0.6 }}
            animate={{ scale: 1.72, opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/45 dark:border-white/45"
          />
        )}

        <motion.div
          animate={plungeControls}
          className="pointer-events-none relative flex h-full w-full items-center justify-center rounded-full border border-neutral-500/85 bg-gradient-to-b from-[#f3ecdc] via-[#dfd4be] to-[#bfb094] text-neutral-950 shadow-[0_10px_24px_rgba(12,12,10,0.24),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-neutral-500/80 dark:from-[#292724] dark:via-[#181614] dark:to-[#080706] dark:text-amber-100 dark:shadow-[0_12px_30px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.14)]"
        >
          {/* Brass knurled outer ring */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[3px] rounded-full border border-neutral-950/25 dark:border-amber-200/20"
          />
          {/* Ebony turned grip center */}
          <div className="relative flex h-5 w-5 items-center justify-center rounded-full border border-neutral-700 bg-gradient-to-b from-neutral-800 to-neutral-950 text-white shadow-[0_3px_8px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.2)] sm:h-8 sm:w-8 dark:border-neutral-600 dark:from-[#1f1f24] dark:to-[#070709]">
            <span className="font-mono text-[8px] font-bold tracking-[0.16em]">M·R</span>
          </div>
        </motion.div>

        {/* Corner wax ink color cycle pin */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.unlock();
            const next = (styleIdx + 1) % WAX_STYLES.length;
            setStyleIdx(next);
            triggerHaptic(5);
            soundEngine.playBrassDetent(next);
          }}
          aria-label={copy.deskStampCycleInkLabel}
          title={copy.deskStampCycleInkLabel}
          className="absolute -bottom-0.5 -right-0.5 z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-neutral-400 bg-[#fbfaf6] shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-600 dark:bg-[#141418] dark:focus-visible:outline-white"
        >
          <span className={`h-2.5 w-2.5 rounded-full ${collarDotClass}`} />
        </button>

        {isAwayFromHome && !isDragging && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-neutral-400 bg-[#fbfaf6] font-mono text-[8px] font-bold text-neutral-950 opacity-0 shadow-xs transition-opacity group-hover:opacity-100 dark:border-neutral-600 dark:bg-[#141418] dark:text-white"
          >
            ↺
          </span>
        )}
      </div>
    </>
  );
}
