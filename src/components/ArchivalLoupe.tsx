import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { useGraphics } from '../context/GraphicsContext';

interface ArchivalLoupeProps {
  active: boolean;
  targetRef?: RefObject<HTMLElement | null>;
}

const LOUPE_SIZE = 180;
const LOUPE_RADIUS = LOUPE_SIZE / 2;
const LOUPE_ZOOM = 1.65;

const BEZEL_TICKS = Array.from({ length: 36 }, (_, i) => {
  const angle = i * 10;
  const isCardinal = i % 9 === 0;
  const isMajor = i % 3 === 0;
  return { angle, isCardinal, isMajor };
});

export function ArchivalLoupe({ active, targetRef }: ArchivalLoupeProps) {
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const skip3D = Boolean(prefersReducedMotion) || !features.tiltAndSensors;
  const skipGlareTemplate = Boolean(prefersReducedMotion) || features.pointerEffects !== 'full';
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const prevPosRef = useRef<{ x: number; y: number } | null>(null);
  const opticMountRef = useRef<HTMLDivElement | null>(null);
  const opticTransformRef = useRef<HTMLDivElement | null>(null);

  const rawX = useMotionValue(-400);
  const rawY = useMotionValue(-400);
  const rawBezelSpin = useMotionValue(0);

  const smoothX = useSpring(rawX, { stiffness: 460, damping: 34, mass: 0.34 });
  const smoothY = useSpring(rawY, { stiffness: 460, damping: 34, mass: 0.34 });
  const smoothBezelSpin = useSpring(rawBezelSpin, { stiffness: 210, damping: 24, mass: 0.65 });

  const velX = useVelocity(smoothX);
  const velY = useVelocity(smoothY);

  const tiltY = useTransform(velX, [-1800, 0, 1800], [-9, 0, 9]);
  const tiltX = useTransform(velY, [-1800, 0, 1800], [9, 0, -9]);
  const tiltZ = useTransform(velX, [-1600, 0, 1600], [-6, 0, 6]);

  const smoothTiltY = useSpring(tiltY, { stiffness: 250, damping: 24 });
  const smoothTiltX = useSpring(tiltX, { stiffness: 250, damping: 24 });
  const smoothTiltZ = useSpring(tiltZ, { stiffness: 250, damping: 24 });

  const glareX = useTransform(velX, [-1800, 0, 1800], [72, 34, 16]);
  const glareY = useTransform(velY, [-1800, 0, 1800], [70, 28, 12]);
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.11) 26%, transparent 62%)`;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Align the 1.65x magnified clone viewport directly with the spring-smoothed lens center
  const syncOptics = useCallback(() => {
    const transformEl = opticTransformRef.current;
    const targetEl = targetRef?.current ?? document.querySelector<HTMLElement>('.scroll-sheet');
    if (!transformEl || !targetEl) {
      if (transformEl) transformEl.style.opacity = '0';
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      transformEl.style.opacity = '0';
      return;
    }

    const centerX = smoothX.get() + LOUPE_RADIUS;
    const centerY = smoothY.get() + LOUPE_RADIUS;

    const isInsideBounds =
      centerX >= rect.left - LOUPE_RADIUS &&
      centerX <= rect.right + LOUPE_RADIUS &&
      centerY >= rect.top - LOUPE_RADIUS &&
      centerY <= rect.bottom + LOUPE_RADIUS;

    if (!isInsideBounds) {
      transformEl.style.opacity = '0';
      return;
    }

    const layoutWidth = targetEl.offsetWidth || rect.width;
    const baseScale = rect.width / layoutWidth;
    const totalScale = baseScale * LOUPE_ZOOM;

    const localX = (centerX - rect.left) / baseScale;
    const localY = (centerY - rect.top) / baseScale;

    const tx = LOUPE_RADIUS - localX * totalScale;
    const ty = LOUPE_RADIUS - localY * totalScale;

    transformEl.style.opacity = '1';
    transformEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${totalScale.toFixed(4)})`;
  }, [smoothX, smoothY, targetRef]);

  // Continuously record latest pointer coordinates so toggling the Loupe spawns it under the cursor
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const trackPointer = (e: PointerEvent) => {
      if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
      }
    };
    window.addEventListener('pointermove', trackPointer, { passive: true });
    window.addEventListener('pointerdown', trackPointer, { passive: true });
    return () => {
      window.removeEventListener('pointermove', trackPointer);
      window.removeEventListener('pointerdown', trackPointer);
    };
  }, []);

  // Track pointer + wheel bezel spin while Loupe is active
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    if (!active) {
      delete document.body.dataset.loupeActive;
      prevPosRef.current = null;
      setVisible(false);
      return;
    }

    document.body.dataset.loupeActive = 'true';

    const initialPos = lastPointerRef.current ?? {
      x: Math.round(window.innerWidth / 2),
      y: Math.round(window.innerHeight * 0.44),
    };
    rawX.jump(initialPos.x - LOUPE_RADIUS);
    rawY.jump(initialPos.y - LOUPE_RADIUS);
    smoothX.jump(initialPos.x - LOUPE_RADIUS);
    smoothY.jump(initialPos.y - LOUPE_RADIUS);
    prevPosRef.current = initialPos;
    setVisible(true);

    const updateFromClient = (clientX: number, clientY: number) => {
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
      rawX.set(clientX - LOUPE_RADIUS);
      rawY.set(clientY - LOUPE_RADIUS);
      lastPointerRef.current = { x: clientX, y: clientY };

      if (prevPosRef.current) {
        const dx = clientX - prevPosRef.current.x;
        const dy = clientY - prevPosRef.current.y;
        const travel = (dx - dy * 0.65) * 0.32;
        if (Math.abs(travel) > 0.05) {
          rawBezelSpin.set(rawBezelSpin.get() + travel);
        }
      }
      prevPosRef.current = { x: clientX, y: clientY };
      setVisible(true);
    };

    const handleMove = (e: PointerEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };

    const handleDown = (e: PointerEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 0.5) {
        rawBezelSpin.set(rawBezelSpin.get() + Math.max(-24, Math.min(24, e.deltaY * 0.18)));
      }
    };

    const handleMouseOut = (e: MouseEvent) => {
      if (
        !e.relatedTarget &&
        (e.clientY <= 0 ||
          e.clientX <= 0 ||
          e.clientX >= window.innerWidth ||
          e.clientY >= window.innerHeight)
      ) {
        setVisible(false);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerdown', handleDown, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: true });
    document.addEventListener('mouseout', handleMouseOut, { passive: true });

    return () => {
      delete document.body.dataset.loupeActive;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('wheel', handleWheel);
      document.removeEventListener('mouseout', handleMouseOut);
    };
  }, [active, rawX, rawY, smoothX, smoothY, rawBezelSpin]);

  // Keep cloned optical DOM sheet live and 1.65x pixel-locked to spring & scroll changes
  useEffect(() => {
    if (!active || !visible || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let rafCloneId: number | null = null;
    let rafOpticId: number | null = null;
    let settleTimerId: number | null = null;

    const rebuildClone = () => {
      rafCloneId = null;
      const mountEl = opticMountRef.current;
      const targetEl = targetRef?.current ?? document.querySelector<HTMLElement>('.scroll-sheet');
      if (!mountEl || !targetEl) return;

      const clone = targetEl.cloneNode(true) as HTMLElement;
      clone.dataset.loupeClone = 'true';
      clone.removeAttribute('id');

      // Sync input values & remove duplicate IDs / lazy flags inside the optical mirror
      const origInputs = targetEl.querySelectorAll('input, textarea');
      const cloneInputs = clone.querySelectorAll('input, textarea');
      for (let i = 0; i < origInputs.length && i < cloneInputs.length; i += 1) {
        const orig = origInputs[i] as HTMLInputElement | HTMLTextAreaElement;
        const copy = cloneInputs[i] as HTMLInputElement | HTMLTextAreaElement;
        copy.value = orig.value;
        copy.setAttribute('value', orig.value);
      }

      clone.querySelectorAll('[id]').forEach((el) => {
        el.removeAttribute('id');
      });
      clone.querySelectorAll('img[loading="lazy"]').forEach((img) => {
        img.removeAttribute('loading');
      });

      clone.style.margin = '0';
      clone.style.transform = 'none';
      clone.style.transition = 'none';
      clone.style.animation = 'none';
      clone.style.width = `${targetEl.offsetWidth}px`;
      clone.style.minHeight = `${targetEl.offsetHeight}px`;
      clone.style.boxShadow = 'none';
      clone.style.pointerEvents = 'none';

      mountEl.replaceChildren(clone);
      syncOptics();
    };

    const scheduleRebuild = () => {
      if (rafCloneId === null) {
        rafCloneId = window.requestAnimationFrame(rebuildClone);
      }
    };

    const handleDomMutation = (records: MutationRecord[]) => {
      scheduleRebuild();
      if (records.some((r) => r.type === 'childList')) {
        if (settleTimerId !== null) window.clearTimeout(settleTimerId);
        settleTimerId = window.setTimeout(() => {
          settleTimerId = null;
          scheduleRebuild();
        }, 420);
      }
    };

    const scheduleOptics = () => {
      if (rafOpticId === null) {
        rafOpticId = window.requestAnimationFrame(() => {
          rafOpticId = null;
          syncOptics();
        });
      }
    };

    // Wait one frame for AnimatePresence to attach opticMountRef & opticTransformRef
    const initialTimer = window.requestAnimationFrame(() => {
      rebuildClone();
    });

    const targetEl = targetRef?.current ?? document.querySelector<HTMLElement>('.scroll-sheet');
    const mutationObserver = targetEl
      ? new MutationObserver(handleDomMutation)
      : null;

    if (targetEl && mutationObserver) {
      mutationObserver.observe(targetEl, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['aria-selected', 'aria-expanded', 'aria-pressed', 'data-state'],
      });
    }

    const resizeObserver =
      targetEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleRebuild)
        : null;
    if (targetEl && resizeObserver) {
      resizeObserver.observe(targetEl);
    }

    const unsubX = smoothX.on('change', syncOptics);
    const unsubY = smoothY.on('change', syncOptics);
    window.addEventListener('scroll', scheduleOptics, { passive: true });
    window.addEventListener('resize', scheduleRebuild, { passive: true });

    return () => {
      window.cancelAnimationFrame(initialTimer);
      if (rafCloneId !== null) window.cancelAnimationFrame(rafCloneId);
      if (rafOpticId !== null) window.cancelAnimationFrame(rafOpticId);
      if (settleTimerId !== null) window.clearTimeout(settleTimerId);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      unsubX();
      unsubY();
      window.removeEventListener('scroll', scheduleOptics);
      window.removeEventListener('resize', scheduleRebuild);
    };
  }, [active, visible, targetRef, smoothX, smoothY, syncOptics]);

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {active && visible && (
        <motion.div
          key="curator-loupe-portal"
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.74 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.14 }
              : { type: 'spring', stiffness: 390, damping: 26 }
          }
          style={{
            x: smoothX,
            y: smoothY,
            rotateX: skip3D ? 0 : smoothTiltX,
            rotateY: skip3D ? 0 : smoothTiltY,
            rotateZ: skip3D ? 0 : smoothTiltZ,
            transformPerspective: skip3D ? undefined : 900,
          }}
          className="pointer-events-none fixed top-0 left-0 z-[90] h-[180px] w-[180px] overflow-hidden rounded-full border-2 border-neutral-800/95 bg-[#f0efe9]/85 shadow-[0_24px_56px_rgba(10,10,12,0.34),0_4px_14px_rgba(10,10,12,0.18)] ring-1 ring-neutral-950/30 will-change-transform dark:border-neutral-200/85 dark:bg-[#0b0b0e]/90 dark:shadow-[0_26px_62px_rgba(0,0,0,0.85),0_4px_14px_rgba(0,0,0,0.6)] dark:ring-white/30"
        >
          {/* Real 1.65x optically magnified live parchment DOM layer */}
          <div
            ref={opticTransformRef}
            style={{ transformOrigin: '0 0' }}
            className="pointer-events-none absolute top-0 left-0 will-change-transform"
          >
            <div ref={opticMountRef} className="pointer-events-none" />
          </div>

          {/* Convex glass inner refraction vignette & optical edge curvature shadow */}
          <span
            className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_24px_rgba(0,0,0,0.22),inset_0_2px_7px_rgba(255,255,255,0.7)] dark:shadow-[inset_0_0_26px_rgba(0,0,0,0.72),inset_0_2px_6px_rgba(255,255,255,0.3)]"
          />

          {/* Dynamic velocity-linked sapphire caustic reflection */}
          <motion.span
            style={{
              backgroundImage: skipGlareTemplate
                ? 'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.32) 0%, transparent 58%)'
                : glareBackground,
            }}
            className="pointer-events-none absolute inset-1.5 rounded-full"
          />

          {/* Rotating engraved watchmaker micrometer tick bezel */}
          <motion.svg
            viewBox="0 0 180 180"
            style={{ rotate: prefersReducedMotion ? 0 : smoothBezelSpin }}
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {BEZEL_TICKS.map((tick) => {
              const len = tick.isCardinal ? 8.5 : tick.isMajor ? 5.5 : 3;
              return (
                <line
                  key={tick.angle}
                  x1="90"
                  y1="3.5"
                  x2="90"
                  y2={3.5 + len}
                  transform={`rotate(${tick.angle} 90 90)`}
                  stroke="currentColor"
                  strokeWidth={tick.isCardinal ? 1.4 : 0.85}
                  className={
                    tick.isCardinal
                      ? 'text-neutral-900/75 dark:text-white/80'
                      : 'text-neutral-800/35 dark:text-white/35'
                  }
                />
              );
            })}
          </motion.svg>

          {/* Machined inner lens rim */}
          <span className="pointer-events-none absolute inset-2.5 rounded-full border border-neutral-900/25 dark:border-white/25" />

          {/* Cardinal inspection hairlines */}
          <span className="pointer-events-none absolute top-3.5 left-1/2 h-2.5 w-px -translate-x-1/2 bg-neutral-900/40 dark:bg-white/45" />
          <span className="pointer-events-none absolute bottom-3.5 left-1/2 h-2.5 w-px -translate-x-1/2 bg-neutral-900/40 dark:bg-white/45" />
          <span className="pointer-events-none absolute top-1/2 left-3.5 h-px w-2.5 -translate-y-1/2 bg-neutral-900/40 dark:bg-white/45" />
          <span className="pointer-events-none absolute top-1/2 right-3.5 h-px w-2.5 -translate-y-1/2 bg-neutral-900/40 dark:bg-white/45" />

          {/* Subtle center precision reticle */}
          <span className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-neutral-900/35 dark:border-white/40" />

          {/* Engraved optic spec mark */}
          <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xs bg-white/75 px-1.5 py-0.5 font-mono text-[8.5px] font-medium tracking-[0.16em] text-neutral-950 uppercase tabular-nums shadow-xs dark:bg-black/75 dark:text-white">
            1.65X
          </span>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
