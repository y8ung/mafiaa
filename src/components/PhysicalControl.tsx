import {
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { useGraphics } from '../context/GraphicsContext';
import { getLocalPointerCoords, getLocalPointerPercent, type LocalRipplePoint } from '../utils/pointerCoords';
import { soundEngine } from '../utils/soundEngine';

export function triggerHaptic(ms = 8) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore if blocked by browser policy
    }
  }
}

export type PhysicalSoundMode = 'tap' | 'toggle-bright' | 'toggle-dark' | 'link' | 'none';

interface SharedPhysicalProps {
  children: ReactNode;
  className?: string;
  magneticStrength?: number;
  tiltStrength?: number;
  sheenColor?: string;
  rippleClassName?: string;
  hapticMs?: number;
  soundMode?: PhysicalSoundMode;
  hoverSound?: boolean;
}

type PhysicalButtonProps = SharedPhysicalProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'>;

type PhysicalLinkProps = SharedPhysicalProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'>;

function playSoundForMode(mode: PhysicalSoundMode) {
  switch (mode) {
    case 'tap':
      soundEngine.playTapDetent();
      break;
    case 'toggle-bright':
      soundEngine.playToggleSwitch(true);
      break;
    case 'toggle-dark':
      soundEngine.playToggleSwitch(false);
      break;
    case 'link':
      soundEngine.playLinkDepart();
      break;
    case 'none':
      break;
  }
}

function usePhysicalPointer(magneticStrength: number, tiltStrength: number) {
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enable3D = !prefersReducedMotion && features.tiltAndSensors;
  const enableSheen = !prefersReducedMotion && features.pointerEffects === 'full';
  const enableRipples = !prefersReducedMotion && features.pointerEffects !== 'off';
  const [ripple, setRipple] = useState<LocalRipplePoint | null>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(50);

  const spring = { stiffness: 320, damping: 22, mass: 0.6 };
  const smoothX = useSpring(rawX, spring);
  const smoothY = useSpring(rawY, spring);

  const tx = useTransform(smoothX, (v) => (enable3D ? v * magneticStrength : 0));
  const ty = useTransform(smoothY, (v) => (enable3D ? v * magneticStrength : 0));
  const rotateY = useTransform(smoothX, (v) => (enable3D ? v * tiltStrength : 0));
  const rotateX = useTransform(smoothY, (v) => (enable3D ? -v * tiltStrength : 0));

  const onMove = <T extends HTMLElement>(e: ReactPointerEvent<T>, el: T | null) => {
    if ((!enable3D && !enableSheen) || !el) return;
    const { xPct, yPct } = getLocalPointerPercent(e, el);
    const px = xPct / 100;
    const py = yPct / 100;
    if (enable3D) {
      rawX.set(px * 2 - 1);
      rawY.set(py * 2 - 1);
    }
    if (enableSheen) {
      sheenX.set(xPct);
      sheenY.set(yPct);
    }
  };

  const onDown = <T extends HTMLElement>(
    e: ReactPointerEvent<T>,
    el: T | null,
    hapticMs: number,
    soundMode: PhysicalSoundMode,
  ) => {
    triggerHaptic(hapticMs);
    playSoundForMode(soundMode);
    if (!el || e.isPrimary === false) return;
    if (enableRipples || enable3D || enableSheen) {
      const coords = getLocalPointerCoords(e, el);
      if (enable3D) {
        const px = coords.xPct / 100;
        const py = coords.yPct / 100;
        rawX.set(px * 2 - 1);
        rawY.set(py * 2 - 1);
      }
      if (enableSheen) {
        sheenX.set(coords.xPct);
        sheenY.set(coords.yPct);
      }
      if (enableRipples) {
        setRipple({
          id: Date.now() + Math.random(),
          ...coords,
        });
      }
    }
  };

  const reset = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return {
    prefersReducedMotion,
    enable3D,
    enableSheen,
    ripple,
    setRipple,
    tx,
    ty,
    rotateX,
    rotateY,
    sheenX,
    sheenY,
    onMove,
    onDown,
    reset,
  };
}

export function PhysicalButton({
  children,
  className = '',
  magneticStrength = 3.5,
  tiltStrength = 7,
  sheenColor = 'rgba(255,255,255,0.18)',
  rippleClassName = 'bg-neutral-950/15 dark:bg-white/20',
  hapticMs = 7,
  soundMode = 'tap',
  hoverSound = true,
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  type = 'button',
  ...rest
}: PhysicalButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const {
    enable3D,
    enableSheen,
    ripple,
    setRipple,
    tx,
    ty,
    rotateX,
    rotateY,
    sheenX,
    sheenY,
    onMove,
    onDown,
    reset,
  } = usePhysicalPointer(magneticStrength, tiltStrength);

  const sheenBg = useMotionTemplate`radial-gradient(120px circle at ${sheenX}% ${sheenY}%, ${sheenColor}, transparent 72%)`;

  return (
    <motion.button
      ref={ref}
      type={type}
      whileHover={enable3D ? { scale: 1.015 } : undefined}
      whileTap={{ scale: 0.975 }}
      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
      style={
        enable3D
          ? {
              x: tx,
              y: ty,
              rotateX,
              rotateY,
              transformPerspective: 600,
            }
          : undefined
      }
      onPointerEnter={(e) => {
        if (hoverSound && e.pointerType === 'mouse') {
          soundEngine.playHoverTick();
        }
        onPointerEnter?.(e);
      }}
      onPointerMove={(e) => {
        onMove(e, ref.current);
        onPointerMove?.(e);
      }}
      onPointerDown={(e) => {
        onDown(e, ref.current, hapticMs, soundMode);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') reset();
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        reset();
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        reset();
        onPointerCancel?.(e);
      }}
      onKeyDown={(e) => {
        if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
          triggerHaptic(hapticMs);
          playSoundForMode(soundMode);
        }
        onKeyDown?.(e);
      }}
      onClick={onClick}
      className={`group relative overflow-hidden ${className}`}
      {...rest}
    >
      {enableSheen && (
        <motion.span
          aria-hidden="true"
          style={{ backgroundImage: sheenBg }}
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-active:opacity-100"
        />
      )}
      {ripple && (
        <span
          key={ripple.id}
          aria-hidden="true"
          style={{ left: `${ripple.xPx}px`, top: `${ripple.yPx}px` }}
          className="pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2"
        >
          <motion.span
            initial={{ scale: 0, opacity: 0.35 }}
            animate={{ scale: 2.8, opacity: 0 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            onAnimationComplete={() => setRipple(null)}
            className={`block h-full w-full rounded-full ${rippleClassName}`}
          />
        </span>
      )}
      {children}
    </motion.button>
  );
}

export function PhysicalLink({
  children,
  className = '',
  magneticStrength = 4,
  tiltStrength = 7,
  sheenColor = 'rgba(255,255,255,0.2)',
  rippleClassName = 'bg-neutral-950/15 dark:bg-white/20',
  hapticMs = 8,
  soundMode = 'link',
  hoverSound = true,
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  ...rest
}: PhysicalLinkProps) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  const {
    enable3D,
    enableSheen,
    ripple,
    setRipple,
    tx,
    ty,
    rotateX,
    rotateY,
    sheenX,
    sheenY,
    onMove,
    onDown,
    reset,
  } = usePhysicalPointer(magneticStrength, tiltStrength);

  const sheenBg = useMotionTemplate`radial-gradient(140px circle at ${sheenX}% ${sheenY}%, ${sheenColor}, transparent 72%)`;

  return (
    <motion.a
      ref={ref}
      whileHover={enable3D ? { scale: 1.015 } : undefined}
      whileTap={{ scale: 0.975 }}
      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
      style={
        enable3D
          ? {
              x: tx,
              y: ty,
              rotateX,
              rotateY,
              transformPerspective: 700,
            }
          : undefined
      }
      onPointerEnter={(e) => {
        if (hoverSound && e.pointerType === 'mouse') {
          soundEngine.playHoverTick();
        }
        onPointerEnter?.(e);
      }}
      onPointerMove={(e) => {
        onMove(e, ref.current);
        onPointerMove?.(e);
      }}
      onPointerDown={(e) => {
        onDown(e, ref.current, hapticMs, soundMode);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') reset();
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        reset();
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        reset();
        onPointerCancel?.(e);
      }}
      onClick={onClick}
      className={`group relative overflow-hidden ${className}`}
      {...rest}
    >
      {enableSheen && (
        <motion.span
          aria-hidden="true"
          style={{ backgroundImage: sheenBg }}
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-active:opacity-100"
        />
      )}
      {ripple && (
        <span
          key={ripple.id}
          aria-hidden="true"
          style={{ left: `${ripple.xPx}px`, top: `${ripple.yPx}px` }}
          className="pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2"
        >
          <motion.span
            initial={{ scale: 0, opacity: 0.35 }}
            animate={{ scale: 3, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            onAnimationComplete={() => setRipple(null)}
            className={`block h-full w-full rounded-full ${rippleClassName}`}
          />
        </span>
      )}
      {children}
    </motion.a>
  );
}
