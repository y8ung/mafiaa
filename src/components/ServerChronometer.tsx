import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface ServerChronometerProps {
  lang: Language;
  createdAtIso: string;
  isGlobalMuted: boolean;
  memberCount?: number;
  onlineCount?: number;
  voiceCount?: number;
}

interface ElapsedBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

function getElapsed(createdMs: number, nowMs: number): ElapsedBreakdown {
  const diffSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds, totalSeconds: diffSec };
}

function getNextAnniversary(createdMs: number, nowMs: number): ElapsedBreakdown {
  const origin = new Date(createdMs);
  const now = new Date(nowMs);
  let targetYear = now.getFullYear();
  let nextDate = new Date(
    targetYear,
    origin.getMonth(),
    origin.getDate(),
    origin.getHours(),
    origin.getMinutes(),
    origin.getSeconds(),
  );
  if (nextDate.getTime() <= nowMs) {
    targetYear += 1;
    nextDate = new Date(
      targetYear,
      origin.getMonth(),
      origin.getDate(),
      origin.getHours(),
      origin.getMinutes(),
      origin.getSeconds(),
    );
  }
  const diffSec = Math.max(0, Math.floor((nextDate.getTime() - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds, totalSeconds: diffSec };
}

function RollingChar({ char }: { char: string }) {
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const simpleTransition = Boolean(prefersReducedMotion) || features.tier === 'low';
  const useBlur = !prefersReducedMotion && features.blurAndDeepShadows;

  return (
    <span className="odometer-mask relative inline-flex h-[1.35em] w-[0.65em] items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={char}
          initial={
            simpleTransition
              ? { opacity: 1 }
              : { y: '70%', opacity: 0, ...(useBlur ? { filter: 'blur(1.5px)' } : {}) }
          }
          animate={{ y: '0%', opacity: 1, ...(useBlur ? { filter: 'blur(0px)' } : {}) }}
          exit={
            simpleTransition
              ? { opacity: 0 }
              : { y: '-70%', opacity: 0, ...(useBlur ? { filter: 'blur(1.5px)' } : {}) }
          }
          transition={{ duration: simpleTransition ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block font-mono tabular-nums"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function OdometerUnit({
  value,
  suffix,
  padLength = 2,
}: {
  value: number;
  suffix: string;
  padLength?: number;
}) {
  const chars = String(value).padStart(padLength, '0').split('');
  return (
    <span className="inline-flex items-baseline gap-0.5">
      <span className="inline-flex items-center text-[15px] font-medium tracking-tight text-neutral-950 dark:text-white sm:text-base">
        {chars.map((ch, idx) => (
          <RollingChar key={`${idx}-${chars.length}`} char={ch} />
        ))}
      </span>
      <span className="font-mono text-[9px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
        {suffix}
      </span>
    </span>
  );
}

function SwissSecondsDial({
  seconds,
  windCount,
  windHint,
  onWind,
}: {
  seconds: number;
  windCount: number;
  windHint: string;
  onWind: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const disable3D = Boolean(prefersReducedMotion) || !features.tiltAndSensors;
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  const activeSecond = seconds % 60;
  const progress = activeSecond / 60;
  const dashOffset = circumference * (1 - progress);
  const angleDeg = seconds * 6;

  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 320, damping: 22 });
  const tiltY = useSpring(rawTiltY, { stiffness: 320, damping: 22 });
  const sheenOffset = useTransform(tiltY, [-12, 12], [-25, 25]);

  const handleDialPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disable3D) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawTiltY.set(nx * 20);
    rawTiltX.set(-ny * 20);
  };

  const handleDialPointerLeave = () => {
    rawTiltX.set(0);
    rawTiltY.set(0);
  };

  return (
    <motion.button
      type="button"
      onClick={onWind}
      onPointerMove={handleDialPointerMove}
      onPointerLeave={handleDialPointerLeave}
      onPointerCancel={handleDialPointerLeave}
      style={
        disable3D
          ? undefined
          : {
              rotateX: tiltX,
              rotateY: tiltY,
              transformPerspective: 600,
            }
      }
      whileHover={disable3D ? undefined : { scale: 1.09 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.91 }}
      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
      aria-label={windHint}
      title={windHint}
      className="group relative flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-400/90 bg-white/95 p-1 shadow-[0_12px_28px_rgba(12,12,10,0.12),inset_0_1px_0_rgba(255,255,255,1)] ring-1 ring-inset ring-black/[0.06] backdrop-blur-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-700/90 dark:bg-neutral-950/90 dark:shadow-[0_10px_28px_rgba(0,0,0,0.7)] dark:ring-white/[0.08] dark:focus-visible:outline-white"
    >
      {/* Expanding harmonic acoustic ring when dial is wound */}
      {windCount > 0 && !prefersReducedMotion && (
        <motion.span
          key={`watch-chime-ring-${windCount}`}
          aria-hidden="true"
          initial={{ scale: 0.85, opacity: 0.65 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 rounded-full border border-neutral-900/45 dark:border-white/50"
        />
      )}

      {/* Subtle watch crown at 12 o'clock depresses slightly on click */}
      <span className="pointer-events-none absolute -top-[3.5px] left-1/2 h-[3px] w-2 -translate-x-1/2 rounded-t-[1px] border-x border-t border-neutral-500/70 bg-neutral-300 transition-transform duration-150 group-active:translate-y-[1.5px] dark:border-neutral-600 dark:bg-neutral-700" />

      {/* Sapphire crystal sheen on hover & pointer tilt */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0.5 overflow-hidden rounded-full"
      >
        <motion.span
          style={{ x: sheenOffset }}
          className="absolute -inset-full rotate-45 bg-gradient-to-r from-transparent via-white/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 dark:via-white/22"
        />
      </span>

      <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
        {/* Outer dial hairline */}
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          className="text-black/10 dark:text-white/10"
        />
        {/* Inner chapter ring */}
        <circle
          cx="20"
          cy="20"
          r="11.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.5"
          className="text-black/[0.07] dark:text-white/[0.08]"
        />
        {/* 60 precision graduations (12 major, 48 minor + live active-second tick flare) */}
        {Array.from({ length: 60 }).map((_, i) => {
          const isHour = i % 5 === 0;
          const isCardinal = i % 15 === 0;
          const isActiveTick = i === activeSecond;
          const a = (i * 6 * Math.PI) / 180;
          const innerR = isActiveTick ? 11.1 : isCardinal ? 11.4 : isHour ? 12.2 : 13.5;
          const outerR = 14.8;
          const x1 = 20 + Math.cos(a) * innerR;
          const y1 = 20 + Math.sin(a) * innerR;
          const x2 = 20 + Math.cos(a) * outerR;
          const y2 = 20 + Math.sin(a) * outerR;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth={isActiveTick ? '1.35' : isCardinal ? '1.1' : isHour ? '0.75' : '0.4'}
              className={
                isActiveTick
                  ? 'text-neutral-950 dark:text-white'
                  : isHour
                    ? 'text-neutral-700/85 dark:text-neutral-300/70'
                    : 'text-neutral-500/45 dark:text-neutral-600/45'
              }
            />
          );
        })}
        {/* Active 60-second progress arc */}
        <motion.circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: dashOffset }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: seconds === 0 ? 0.25 : 0.45, ease: [0.22, 1, 0.36, 1] }
          }
          className="text-neutral-950 dark:text-white"
        />
      </svg>

      {/* Escapement second hand with balanced counterweight tail + extra 360 wind spin */}
      <motion.span
        animate={{ rotate: angleDeg + windCount * 360 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 280, damping: 20 }
        }
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <span className="relative h-7 w-[1.25px] -translate-y-[3px] rounded-full bg-neutral-950 dark:bg-white">
          <span className="absolute -bottom-[2px] left-1/2 h-2 w-[2px] -translate-x-1/2 rounded-full bg-neutral-700 dark:bg-neutral-300" />
        </span>
      </motion.span>
      <span className="pointer-events-none absolute h-1.5 w-1.5 rounded-full border border-white/80 bg-neutral-950 dark:border-neutral-950 dark:bg-white" />
    </motion.button>
  );
}

export function ServerChronometer({
  lang,
  createdAtIso,
  isGlobalMuted,
  memberCount = 0,
  onlineCount = 0,
  voiceCount = 0,
}: ServerChronometerProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enablePulseBars = !prefersReducedMotion && features.ambientLoops;
  const createdMs = useMemo(() => {
    const parsed = Date.parse(createdAtIso);
    return Number.isFinite(parsed) ? parsed : Date.parse('2026-12-09T20:41:23.758Z');
  }, [createdAtIso]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [windCount, setWindCount] = useState(0);
  const [mode, setMode] = useState<'age' | 'anniversary' | 'pulse'>('age');
  const [tickEnabled, setTickEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('mafia-timer-tick') !== 'off';
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const nextNow = Date.now();
      setNowMs(nextNow);
      const nextElapsed = getElapsed(createdMs, nextNow);
      if (tickEnabled && !isGlobalMuted) {
        soundEngine.playClockTick(nextElapsed.seconds === 0, nextElapsed.totalSeconds);
      }
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [createdMs, tickEnabled, isGlobalMuted]);

  const elapsed = useMemo(() => getElapsed(createdMs, nowMs), [createdMs, nowMs]);
  const anniversary = useMemo(() => getNextAnniversary(createdMs, nowMs), [createdMs, nowMs]);
  const displayed = mode === 'anniversary' ? anniversary : elapsed;

  const foundedFormatted = useMemo(() => {
    const d = new Date(createdMs);
    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, [createdMs, lang]);

  const handleToggleTick = () => {
    const next = !tickEnabled;
    setTickEnabled(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-timer-tick', next ? 'on' : 'off');
    }
    triggerHaptic(5);
    soundEngine.unlock();
    soundEngine.playToggleSwitch(next);
    if (next && !isGlobalMuted) {
      soundEngine.playClockTick(false, elapsed.totalSeconds);
    }
  };

  const handleWindWatch = () => {
    setWindCount((n) => n + 1);
    triggerHaptic(12);
    soundEngine.unlock();
    soundEngine.playChronometerChime();
  };

  const handleCycleMode = () => {
    const next = mode === 'age' ? 'anniversary' : mode === 'anniversary' ? 'pulse' : 'age';
    setMode(next);
    triggerHaptic(6);
    soundEngine.unlock();
    if (next === 'pulse') {
      soundEngine.playGuildPulsePing();
    } else {
      soundEngine.playBrassDetent(next === 'anniversary' ? 2 : 0);
      soundEngine.playOdometerCascade();
    }
  };

  return (
    <motion.aside
      aria-label={copy.serverTimerKicker}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex max-w-full items-center gap-2.5 px-1 sm:gap-3.5 sm:px-0"
    >
      <SwissSecondsDial
        seconds={displayed.seconds}
        windCount={windCount}
        windHint={copy.chronometerWindHint}
        onWind={handleWindWatch}
      />

      <div className="min-w-0 pb-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[9.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400 sm:tracking-[0.16em]">
            {mode === 'anniversary'
              ? copy.chronometerAnniversaryPrefix
              : mode === 'pulse'
                ? copy.chronometerPulsePrefix
                : `${copy.serverFoundedPrefix} ${foundedFormatted}`}
          </span>

          <PhysicalButton
            onClick={handleToggleTick}
            magneticStrength={1.5}
            tiltStrength={6}
            hapticMs={5}
            soundMode="none"
            aria-pressed={tickEnabled && !isGlobalMuted}
            aria-label={tickEnabled && !isGlobalMuted ? copy.timerSoundOn : copy.timerSoundOff}
            title={tickEnabled && !isGlobalMuted ? copy.timerSoundOn : copy.timerSoundOff}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black/6 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:outline-white sm:h-7 sm:w-7"
          >
            {tickEnabled && !isGlobalMuted ? (
              <Volume2 className="relative z-10 h-3.5 w-3.5 sm:h-3 sm:w-3" />
            ) : (
              <VolumeX className="relative z-10 h-3.5 w-3.5 opacity-50 sm:h-3 sm:w-3" />
            )}
          </PhysicalButton>
        </div>

        <button
          type="button"
          onClick={handleCycleMode}
          aria-label={copy.chronometerAgeToggleHint}
          title={copy.chronometerAgeToggleHint}
          dir={mode === 'pulse' ? undefined : 'ltr'}
          className="mt-0.5 flex cursor-pointer items-baseline gap-1.5 rounded-sm text-start transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:gap-2"
        >
          {mode === 'pulse' ? (
            <span className="inline-flex items-center gap-2 font-mono text-[11.5px] font-medium text-neutral-950 tabular-nums dark:text-white">
              <span>{copy.chronometerPulseSummary(memberCount, onlineCount, voiceCount)}</span>
              {voiceCount > 0 && enablePulseBars && (
                <span aria-hidden="true" className="inline-flex h-2.5 items-end gap-[2px]">
                  {[0, 1, 2].map((bar) => (
                    <motion.span
                      key={bar}
                      animate={{ scaleY: [0.35, 1, 0.45] }}
                      transition={{
                        duration: 0.72 + bar * 0.14,
                        repeat: Infinity,
                        ease: 'easeInOut',
                        delay: bar * 0.12,
                      }}
                      className="h-2.5 w-[1.5px] origin-bottom bg-neutral-950 dark:bg-white"
                    />
                  ))}
                </span>
              )}
            </span>
          ) : (
            <>
              <OdometerUnit
                value={displayed.days}
                suffix="d"
                padLength={Math.max(2, String(displayed.days).length)}
              />
              <span aria-hidden="true" className="font-mono text-[10px] text-neutral-500 dark:text-neutral-600">
                ·
              </span>
              <OdometerUnit value={displayed.hours} suffix="h" />
              <span aria-hidden="true" className="font-mono text-[10px] text-neutral-500 dark:text-neutral-600">
                ·
              </span>
              <OdometerUnit value={displayed.minutes} suffix="m" />
              <span aria-hidden="true" className="font-mono text-[10px] text-neutral-500 dark:text-neutral-600">
                ·
              </span>
              <OdometerUnit value={displayed.seconds} suffix="s" />
            </>
          )}
        </button>

        <div
          aria-hidden="true"
          className="mt-1.5 h-px w-full bg-gradient-to-r from-neutral-500/60 via-neutral-400/25 to-transparent dark:from-neutral-600/65 dark:via-neutral-700/25 dark:to-transparent"
        />
      </div>
    </motion.aside>
  );
}
