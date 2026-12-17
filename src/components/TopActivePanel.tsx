import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { Check, Copy, Mic, Scale } from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { ActivityStats, SyndicateMember } from '../types/roster';
import { formatVoiceDuration, formatVoiceHoursSummary } from '../utils/formatVoice';
import { getLocalPointerCoords, getLocalPointerPercent, type LocalRipplePoint } from '../utils/pointerCoords';
import { soundEngine } from '../utils/soundEngine';
import { AnimatedCounter } from './AnimatedCounter';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

type ActivityPeriod = 'today' | 'weekly' | 'monthly' | 'all';
type ActivityFilterMode = 'all' | 'voice' | 'messages';

interface TopActivePanelProps {
  lang: Language;
  members: SyndicateMember[];
  activityStats?: ActivityStats | null;
  syncedAt?: string | null;
  inviteOnlineCount?: number | null;
  copiedId: string | null;
  onCopyMember: (member: { id: string; username: string }) => void;
  onComparePair?: (leftId: string, rightId: string) => void;
}

interface UnifiedActivityRow {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  primaryRole: string;
  messagesToday: number;
  messagesWeek: number;
  messagesMonth: number;
  messagesTotal: number;
  voiceMinutesToday: number;
  voiceMinutesWeek: number;
  voiceMinutesMonth: number;
  voiceMinutesTotal: number;
  inVoice: boolean;
  voiceChannelName: string | null;
  voiceJoinedAt: string | null;
  lastActiveAt: string | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatRelativeActive(iso: string | null | undefined, lang: Language): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  const copy = getCopy(lang);
  const diffMins = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (diffMins < 2) return copy.activeJustNow;
  if (diffMins < 60) return copy.activeMinsAgo(diffMins);
  const diffHours = Math.floor(diffMins / 60);
  return copy.activeHoursAgo(diffHours);
}

function formatLiveSessionClock(joinedAtIso: string | null, nowMs: number, lang: Language): string | null {
  if (!joinedAtIso) return null;
  const start = Date.parse(joinedAtIso);
  if (!Number.isFinite(start)) return null;
  const mins = Math.max(0, (nowMs - start) / 60_000);
  return formatVoiceDuration(mins, lang);
}

interface ActiveLeaderRowProps {
  entry: UnifiedActivityRow;
  idx: number;
  period: ActivityPeriod;
  filterMode: ActivityFilterMode;
  periodMsgs: number;
  periodVoiceMins: number;
  sharePct: number;
  activeTime: string | null;
  isCopied: boolean;
  voiceFormatted: string;
  isLeader: boolean;
  podiumDistinction?: string;
  isRtl: boolean;
  lang: Language;
  inVoiceBadge: string;
  activitySplitLabel: (msgPct: number, voicePct: number) => string;
  msgsCount: (count: number) => string;
  voiceTotalCompact: (formatted: string) => string;
  onCopyMember: (member: { id: string; username: string }) => void;
}

function ActiveLeaderRow({
  entry,
  idx,
  period,
  filterMode,
  periodMsgs,
  periodVoiceMins,
  sharePct,
  activeTime,
  isCopied,
  voiceFormatted,
  isLeader,
  podiumDistinction,
  isRtl,
  lang,
  inVoiceBadge,
  activitySplitLabel,
  msgsCount,
  voiceTotalCompact,
  onCopyMember,
}: ActiveLeaderRowProps) {
  const rowRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enable3D = !prefersReducedMotion && features.tiltAndSensors;
  const enableSpotlight = !prefersReducedMotion && features.pointerEffects === 'full';
  const enableRipple = !prefersReducedMotion && features.pointerEffects !== 'off';
  const enableLoops = !prefersReducedMotion && features.ambientLoops;
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const rawCardTiltX = useMotionValue(0);
  const rawCardTiltY = useMotionValue(0);
  const cardTiltX = useSpring(rawCardTiltX, { stiffness: 320, damping: 24 });
  const cardTiltY = useSpring(rawCardTiltY, { stiffness: 320, damping: 24 });
  const [ripple, setRipple] = useState<LocalRipplePoint | null>(null);
  const spotlight = useMotionTemplate`radial-gradient(280px circle at ${pointerX}% ${pointerY}%, rgba(128,128,128,0.12), transparent 72%)`;

  const updatePointer = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!enable3D && !enableSpotlight) return;
    const { xPct, yPct } = getLocalPointerPercent(e, rowRef.current);
    if (enableSpotlight) {
      pointerX.set(xPct);
      pointerY.set(yPct);
    }
    if (enable3D) {
      const nx = xPct / 100;
      const ny = yPct / 100;
      rawCardTiltY.set((nx - 0.5) * 3.0);
      rawCardTiltX.set(-(ny - 0.5) * 2.6);
    }
  };

  const resetCardTilt = () => {
    rawCardTiltX.set(0);
    rawCardTiltY.set(0);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    soundEngine.playTapDetent();
    triggerHaptic(5);
    if (e.isPrimary === false || (!enableRipple && !enableSpotlight)) return;
    const coords = getLocalPointerCoords(e, rowRef.current);
    if (enableSpotlight) {
      pointerX.set(coords.xPct);
      pointerY.set(coords.yPct);
    }
    if (enableRipple) {
      setRipple({
        id: Date.now() + Math.random(),
        ...coords,
      });
    }
  };

  const msgScore = periodMsgs;
  const voiceScore = periodVoiceMins * 1.5;
  const totalEntryScore = Math.max(0.01, msgScore + voiceScore);
  const msgPct = Math.round((msgScore / totalEntryScore) * 100);
  const voicePct = 100 - msgPct;

  return (
    <motion.li
      key={`${period}-${filterMode}-${entry.id}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.34,
        delay: Math.min(idx * 0.035, 0.28),
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`relative ${
        isLeader
          ? 'border-b border-double border-neutral-300 dark:border-neutral-700'
          : podiumDistinction
            ? 'border-b border-neutral-300/80 dark:border-neutral-700/80'
            : ''
      }`}
    >
      {podiumDistinction && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 left-0 z-10 h-2 w-2 border-t border-l ${
              isLeader
                ? 'border-neutral-950/60 dark:border-white/60'
                : 'border-neutral-950/30 dark:border-white/30'
            }`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute right-0 bottom-1 z-10 h-2 w-2 border-r border-b ${
              isLeader
                ? 'border-neutral-950/60 dark:border-white/60'
                : 'border-neutral-950/30 dark:border-white/30'
            }`}
          />
        </>
      )}
      <motion.button
        ref={rowRef}
        type="button"
        onClick={() => onCopyMember({ id: entry.id, username: entry.username })}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') soundEngine.playHoverTick();
        }}
        onPointerMove={updatePointer}
        onPointerLeave={resetCardTilt}
        onPointerCancel={resetCardTilt}
        onPointerDown={handlePointerDown}
        style={
          enable3D
            ? {
                rotateX: cardTiltX,
                rotateY: cardTiltY,
                transformPerspective: 900,
              }
            : undefined
        }
        whileHover={enable3D ? { y: -1.5, x: isRtl ? -3 : 3 } : undefined}
        whileTap={{ scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="group relative -mx-1 flex w-[calc(100%+0.5rem)] cursor-pointer items-center justify-between gap-2.5 overflow-hidden rounded-sm px-1.5 py-3.5 text-start transition-colors hover:bg-neutral-950/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white sm:-mx-2 sm:w-[calc(100%+1rem)] sm:gap-4 sm:px-2.5 sm:py-4"
      >
        {enableSpotlight && (
          <motion.span
            aria-hidden="true"
            style={{ backgroundImage: spotlight }}
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-active:opacity-100"
          />
        )}

        {enableRipple && ripple && (
          <span
            key={ripple.id}
            aria-hidden="true"
            style={{ left: `${ripple.xPx}px`, top: `${ripple.yPx}px` }}
            className="pointer-events-none absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2"
          >
            <motion.span
              initial={{ scale: 0, opacity: 0.25 }}
              animate={{ scale: 3.2, opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              onAnimationComplete={() => setRipple(null)}
              className="block h-full w-full rounded-full bg-neutral-950/15 dark:bg-white/20"
            />
          </span>
        )}

        <div className="relative z-10 flex min-w-0 flex-1 items-center gap-2.5 sm:gap-4">
          <span
            className={`shrink-0 border-e border-neutral-200 pe-1.5 font-mono text-[11px] tabular-nums transition-colors dark:border-neutral-800 sm:pe-2 sm:text-xs ${
              podiumDistinction ? 'w-9 sm:w-12' : 'w-6 sm:w-7'
            } ${
              isLeader
                ? 'font-semibold text-neutral-950 dark:text-white'
                : podiumDistinction
                  ? 'font-medium text-neutral-800 dark:text-neutral-200'
                  : 'text-neutral-600 group-hover:text-neutral-950 dark:text-neutral-400 dark:group-hover:text-neutral-200'
            }`}
          >
            {String(idx + 1).padStart(2, '0')}
            {podiumDistinction && (
              <span className="ms-1 font-display text-[10px] font-semibold text-neutral-600 dark:text-neutral-400">
                · {podiumDistinction}
              </span>
            )}
          </span>

          {entry.avatarUrl ? (
            <div className="relative shrink-0 rounded-full border border-neutral-300 p-0.5 transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-950 dark:border-neutral-700 dark:group-hover:border-white">
              {entry.inVoice && enableLoops && (
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.32, 1], opacity: [0.45, 0, 0.45] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                  className="pointer-events-none absolute -inset-1 rounded-full border border-neutral-950/50 dark:border-white/50"
                />
              )}
              <img
                src={entry.avatarUrl}
                alt={entry.displayName}
                referrerPolicy="no-referrer"
                className={`rounded-full object-cover grayscale contrast-125 ${
                  isLeader ? 'h-10 w-10 sm:h-12 sm:w-12' : 'h-9 w-9 sm:h-11 sm:w-11'
                }`}
              />
              {entry.inVoice && (
                <span
                  aria-label={inVoiceBadge}
                  className="absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-neutral-950 text-white dark:border-neutral-950 dark:bg-white dark:text-neutral-950"
                >
                  <Mic className="h-2 w-2" />
                </span>
              )}
            </div>
          ) : (
            <div
              aria-hidden="true"
              className={`relative flex shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display font-semibold text-white transition-transform duration-200 group-hover:scale-105 dark:border-neutral-300 dark:bg-white dark:text-neutral-950 ${
                isLeader ? 'h-10 w-10 text-sm sm:h-12 sm:w-12 sm:text-base' : 'h-9 w-9 text-xs sm:h-11 sm:w-11 sm:text-sm'
              }`}
            >
              {entry.inVoice && enableLoops && (
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.32, 1], opacity: [0.45, 0, 0.45] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                  className="pointer-events-none absolute -inset-1 rounded-full border border-neutral-950/50 dark:border-white/50"
                />
              )}
              {getInitials(entry.displayName)}
              {entry.inVoice && (
                <span className="absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-neutral-950 text-white dark:border-neutral-950 dark:bg-white dark:text-neutral-950">
                  <Mic className="h-2 w-2" />
                </span>
              )}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span
                dir="auto"
                className={`truncate font-display font-semibold text-neutral-950 dark:text-white ${
                  isLeader ? 'text-[18.5px] sm:text-[26px]' : 'text-[16.5px] sm:text-[21px]'
                }`}
              >
                {entry.displayName}
              </span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-neutral-600 dark:text-neutral-400 sm:gap-x-2 sm:text-[11px]">
              <span dir="auto" className="font-medium uppercase">
                {entry.primaryRole}
              </span>
              {entry.inVoice && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono font-medium text-neutral-950 dark:text-white">
                    <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>{entry.voiceChannelName || inVoiceBadge}</span>
                    {enableLoops && (
                      <span aria-hidden="true" className="ms-1 inline-flex h-2.5 items-end gap-[2px]">
                        {[0, 1, 2].map((b) => (
                          <motion.span
                            key={b}
                            animate={{
                              scaleY: b === 1 ? [0.35, 1, 0.45, 0.85, 0.35] : [0.5, 0.9, 0.3, 1, 0.5],
                            }}
                            transition={{
                              duration: 0.72 + b * 0.14,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: b * 0.11,
                            }}
                            className="h-2.5 w-[1.5px] origin-bottom bg-current"
                          />
                        ))}
                      </span>
                    )}
                  </span>
                </>
              )}
              {!entry.inVoice && activeTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeTime}</span>
                </>
              )}
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-neutral-900 tabular-nums dark:text-neutral-200 sm:hidden">
                <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                  ·
                </span>
                <span>
                  {filterMode === 'voice'
                    ? voiceFormatted
                    : filterMode === 'messages'
                      ? msgsCount(periodMsgs)
                      : periodMsgs > 0
                        ? msgsCount(periodMsgs)
                        : `${voiceFormatted} ${lang === 'ar' ? 'فويس' : 'VC'}`}
                </span>
                {filterMode === 'voice' && periodMsgs > 0 && (
                  <>
                    <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                      ·
                    </span>
                    <span className="font-normal text-neutral-600 dark:text-neutral-400">
                      {msgsCount(periodMsgs)}
                    </span>
                  </>
                )}
                {filterMode !== 'voice' && periodVoiceMins > 0 && (
                  <>
                    <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                      ·
                    </span>
                    <span className="font-normal text-neutral-600 dark:text-neutral-400">
                      {voiceFormatted} {lang === 'ar' ? 'فويس' : 'VC'}
                    </span>
                  </>
                )}
              </span>
            </p>
            <div
              title={
                periodMsgs > 0 && periodVoiceMins > 0
                  ? activitySplitLabel(msgPct, voicePct)
                  : undefined
              }
              className="mt-2 flex h-[2.5px] w-full max-w-xs overflow-hidden bg-neutral-200/95 dark:bg-neutral-800 sm:mt-2.5"
            >
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: sharePct / 100 }}
                transition={{
                  duration: 0.68,
                  delay: 0.06 + idx * 0.035,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{ transformOrigin: isRtl ? 'right' : 'left' }}
                className="flex h-full w-full"
              >
                <span
                  style={{ width: `${filterMode === 'voice' ? 0 : msgPct}%` }}
                  className="h-full bg-neutral-950 dark:bg-white"
                />
                <span
                  style={{ width: `${filterMode === 'messages' ? 0 : voicePct}%` }}
                  className="h-full bg-neutral-500 dark:bg-neutral-400"
                />
              </motion.div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex shrink-0 items-center gap-2 text-end sm:gap-2.5">
          {filterMode === 'voice' ? (
            <div className="hidden sm:block">
              <p className="font-mono text-xs font-medium text-neutral-950 tabular-nums dark:text-white sm:text-sm">
                {voiceFormatted}
              </p>
              {periodMsgs > 0 && (
                <p className="font-mono text-[9.5px] text-neutral-600 tabular-nums dark:text-neutral-400 sm:text-[10px]">
                  {msgsCount(periodMsgs)}
                </p>
              )}
            </div>
          ) : filterMode === 'messages' ? (
            <div className="hidden sm:block">
              <p className="font-mono text-xs font-medium text-neutral-950 tabular-nums dark:text-white sm:text-sm">
                {msgsCount(periodMsgs)}
              </p>
              {periodVoiceMins > 0 && (
                <p className="font-mono text-[9.5px] text-neutral-600 tabular-nums dark:text-neutral-400 sm:text-[10px]">
                  {voiceFormatted} {lang === 'ar' ? 'فويس' : 'VC'}
                </p>
              )}
            </div>
          ) : (
            <div className="hidden sm:block">
              <p className="font-mono text-xs font-medium text-neutral-950 tabular-nums dark:text-white sm:text-sm">
                {periodMsgs > 0
                  ? msgsCount(periodMsgs)
                  : `${voiceFormatted} ${lang === 'ar' ? 'فويس' : 'VC'}`}
              </p>
              {periodMsgs > 0 && periodVoiceMins > 0 ? (
                <p className="font-mono text-[9.5px] text-neutral-600 tabular-nums dark:text-neutral-400 sm:text-[10px]">
                  {voiceFormatted} {lang === 'ar' ? 'فويس' : 'VC'}
                </p>
              ) : (
                period !== 'all' &&
                entry.voiceMinutesTotal > 0 && (
                  <p className="font-mono text-[9.5px] text-neutral-600 tabular-nums dark:text-neutral-400 sm:text-[10px]">
                    {voiceTotalCompact(formatVoiceDuration(entry.voiceMinutesTotal, lang))}
                  </p>
                )
              )}
            </div>
          )}
          {isCopied ? (
            <motion.span
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 450, damping: 22 }}
            >
              <Check className="h-3.5 w-3.5 text-neutral-950 dark:text-white" />
            </motion.span>
          ) : (
            <Copy
              aria-hidden="true"
              className="h-3.5 w-3.5 text-neutral-500 opacity-50 transition-opacity group-hover:opacity-100 dark:text-neutral-400 sm:opacity-0"
            />
          )}
        </div>
      </motion.button>
    </motion.li>
  );
}

export function TopActivePanel({
  lang,
  members,
  activityStats,
  syncedAt = null,
  inviteOnlineCount,
  copiedId,
  onCopyMember,
  onComparePair,
}: TopActivePanelProps) {
  const copy = getCopy(lang);
  const isRtl = lang === 'ar';
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enableMetricTilt = !prefersReducedMotion && features.tiltAndSensors;
  const enableLoops = !prefersReducedMotion && features.ambientLoops;
  const [period, setPeriod] = useState<ActivityPeriod>('today');
  const [filterMode, setFilterMode] = useState<ActivityFilterMode>('all');
  const [copiedBoard, setCopiedBoard] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Gentle 10-second live tick so active voice channel timers stay alive between API refreshes
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10_000);
    return () => window.clearInterval(id);
  }, []);

  const syncedMs = syncedAt ? Date.parse(syncedAt) : NaN;
  const extraLiveMinutes =
    Number.isFinite(syncedMs) && nowMs > syncedMs
      ? Math.min(2, (nowMs - syncedMs) / 60_000)
      : 0;

  // Unify full members roster and activityStats.topActive across all 4 timeframes
  const unifiedMap = new Map<string, UnifiedActivityRow>();

  for (const m of members) {
    const liveBoost = m.inVoice ? extraLiveMinutes : 0;
    const msgToday = m.messagesToday ?? 0;
    const msgWeek = Math.max(msgToday, m.messagesWeek ?? msgToday);
    const msgMonth = Math.max(msgWeek, m.messagesMonth ?? msgWeek);
    const msgTotal = Math.max(msgMonth, m.messagesTotal ?? msgMonth);

    const voiceToday = (m.voiceMinutesToday ?? 0) + liveBoost;
    const voiceWeek = Math.max(voiceToday, (m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0) + liveBoost);
    const voiceMonth = Math.max(voiceWeek, (m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? 0) + liveBoost);
    const voiceTotal = Math.max(voiceMonth, (m.voiceMinutesTotal ?? m.voiceMinutesMonth ?? 0) + liveBoost);

    unifiedMap.set(m.id, {
      id: m.id,
      username: m.username,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      primaryRole: m.primaryRole,
      messagesToday: msgToday,
      messagesWeek: msgWeek,
      messagesMonth: msgMonth,
      messagesTotal: msgTotal,
      voiceMinutesToday: voiceToday,
      voiceMinutesWeek: voiceWeek,
      voiceMinutesMonth: voiceMonth,
      voiceMinutesTotal: voiceTotal,
      inVoice: Boolean(m.inVoice),
      voiceChannelName: m.voiceChannelName ?? null,
      voiceJoinedAt: m.voiceJoinedAt ?? null,
      lastActiveAt: m.lastActiveAt ?? null,
    });
  }

  if (activityStats?.topActive) {
    for (const leader of activityStats.topActive) {
      const existing = unifiedMap.get(leader.id);
      const liveBoost = (existing?.inVoice || leader.inVoice) ? extraLiveMinutes : 0;
      const msgToday = Math.max(existing?.messagesToday ?? 0, leader.messagesToday ?? 0);
      const msgWeek = Math.max(existing?.messagesWeek ?? 0, leader.messagesWeek ?? msgToday, msgToday);
      const msgMonth = Math.max(existing?.messagesMonth ?? 0, leader.messagesMonth ?? msgWeek, msgWeek);
      const msgTotal = Math.max(existing?.messagesTotal ?? 0, leader.messagesTotal ?? msgMonth, msgMonth);

      const voiceToday = Math.max(existing?.voiceMinutesToday ?? 0, (leader.voiceMinutesToday ?? 0) + liveBoost);
      const voiceWeek = Math.max(
        existing?.voiceMinutesWeek ?? 0,
        (leader.voiceMinutesWeek ?? leader.voiceMinutesToday ?? 0) + liveBoost,
        voiceToday,
      );
      const voiceMonth = Math.max(
        existing?.voiceMinutesMonth ?? 0,
        (leader.voiceMinutesMonth ?? leader.voiceMinutesWeek ?? 0) + liveBoost,
        voiceWeek,
      );
      const voiceTotal = Math.max(
        existing?.voiceMinutesTotal ?? 0,
        (leader.voiceMinutesTotal ?? leader.voiceMinutesMonth ?? 0) + liveBoost,
        voiceMonth,
      );

      unifiedMap.set(leader.id, {
        id: leader.id,
        username: leader.username,
        displayName: leader.displayName,
        avatarUrl: leader.avatarUrl,
        primaryRole: leader.primaryRole,
        messagesToday: msgToday,
        messagesWeek: msgWeek,
        messagesMonth: msgMonth,
        messagesTotal: msgTotal,
        voiceMinutesToday: voiceToday,
        voiceMinutesWeek: voiceWeek,
        voiceMinutesMonth: voiceMonth,
        voiceMinutesTotal: voiceTotal,
        inVoice: Boolean(existing?.inVoice || leader.inVoice),
        voiceChannelName: existing?.voiceChannelName ?? leader.voiceChannelName ?? null,
        voiceJoinedAt: existing?.voiceJoinedAt ?? leader.voiceJoinedAt ?? null,
        lastActiveAt: existing?.lastActiveAt ?? leader.lastActiveAt ?? null,
      });
    }
  }

  const allEntries = Array.from(unifiedMap.values());

  const getMsgsForPeriod = (e: UnifiedActivityRow): number => {
    switch (period) {
      case 'today':
        return e.messagesToday;
      case 'weekly':
        return e.messagesWeek;
      case 'monthly':
        return e.messagesMonth;
      case 'all':
        return e.messagesTotal;
    }
  };

  const getVoiceForPeriod = (e: UnifiedActivityRow): number => {
    switch (period) {
      case 'today':
        return e.voiceMinutesToday;
      case 'weekly':
        return e.voiceMinutesWeek;
      case 'monthly':
        return e.voiceMinutesMonth;
      case 'all':
        return e.voiceMinutesTotal;
    }
  };

  const totalMessagesPeriod =
    period === 'today'
      ? (activityStats?.totalMessagesToday ?? allEntries.reduce((s, e) => s + e.messagesToday, 0))
      : period === 'weekly'
        ? (activityStats?.totalMessagesWeek ?? allEntries.reduce((s, e) => s + e.messagesWeek, 0))
        : period === 'monthly'
          ? (activityStats?.totalMessagesMonth ?? allEntries.reduce((s, e) => s + e.messagesMonth, 0))
          : (activityStats?.totalMessagesTotal ?? allEntries.reduce((s, e) => s + e.messagesTotal, 0));

  const totalVoicePeriod = allEntries.reduce((s, e) => s + getVoiceForPeriod(e), 0);

  const activeMembersPeriod = allEntries.filter(
    (e) =>
      getMsgsForPeriod(e) > 0 ||
      getVoiceForPeriod(e) > 0 ||
      (period === 'today' && e.inVoice),
  ).length;

  const liveVoiceMembers = allEntries.filter((e) => e.inVoice);
  const activeInVoiceNow = Math.max(
    activityStats?.activeInVoiceNow ?? 0,
    liveVoiceMembers.length,
  );

  // Group live voice members by channel name
  const voiceRooms = new Map<string, UnifiedActivityRow[]>();
  for (const m of liveVoiceMembers) {
    const channel = m.voiceChannelName || copy.inVoiceBadge;
    const list = voiceRooms.get(channel) ?? [];
    list.push(m);
    voiceRooms.set(channel, list);
  }

  const getScore = (e: UnifiedActivityRow): number => {
    const msgs = getMsgsForPeriod(e);
    const voiceMins = getVoiceForPeriod(e);
    if (filterMode === 'voice') return voiceMins + (e.inVoice ? 0.5 : 0);
    if (filterMode === 'messages') return msgs;
    return msgs + voiceMins * 1.5 + (e.inVoice ? 5 : 0);
  };

  const activeList = allEntries
    .filter((e) => {
      if (filterMode === 'voice') return getVoiceForPeriod(e) > 0 || e.inVoice;
      if (filterMode === 'messages') return getMsgsForPeriod(e) > 0;
      return getMsgsForPeriod(e) > 0 || getVoiceForPeriod(e) > 0 || e.inVoice;
    })
    .sort((a, b) => {
      if (filterMode === 'voice' && period === 'today' && a.inVoice !== b.inVoice) {
        return a.inVoice ? -1 : 1;
      }
      const diff = getScore(b) - getScore(a);
      if (diff !== 0) return diff;
      return getVoiceForPeriod(b) - getVoiceForPeriod(a);
    })
    .slice(0, 20);

  const maxMetric = Math.max(1, ...activeList.map(getScore));

  const periodSubheading =
    period === 'today'
      ? copy.periodSubheadingToday
      : period === 'weekly'
        ? copy.periodSubheadingWeekly
        : period === 'monthly'
          ? copy.periodSubheadingMonthly
          : copy.periodSubheadingAllTime;

  const fallbackRosterOrder = [...members]
    .sort((a, b) => {
      const aJoined = a.joinedAt ? Date.parse(a.joinedAt) : 0;
      const bJoined = b.joinedAt ? Date.parse(b.joinedAt) : 0;
      if (a.rankOrder !== b.rankOrder) return a.rankOrder - b.rankOrder;
      return bJoined - aJoined;
    })
    .slice(0, 8);

  const periodTabs = [
    { id: 'today', label: copy.periodToday },
    { id: 'weekly', label: copy.periodWeekly },
    { id: 'monthly', label: copy.periodMonthly },
    { id: 'all', label: copy.periodAllTime },
  ] as const;

  const filterTabs = [
    { id: 'all', label: copy.filterAllActivity },
    { id: 'voice', label: copy.filterVoiceHours },
    { id: 'messages', label: copy.filterMessages },
  ] as const;

  const handleCopyLeaderboard = async () => {
    if (activeList.length === 0) return;
    const periodLabel = periodTabs.find((t) => t.id === period)?.label ?? period;
    const lines = [
      `${copy.topActiveHeading} — ${periodLabel}`,
      ...activeList.slice(0, 10).map((entry, idx) => {
        const msgs = getMsgsForPeriod(entry);
        const voiceMins = getVoiceForPeriod(entry);
        const parts: string[] = [];
        if (msgs > 0) parts.push(copy.msgsCount(msgs));
        if (voiceMins > 0) parts.push(`${formatVoiceDuration(voiceMins, lang)} VC`);
        return `${String(idx + 1).padStart(2, '0')}. ${entry.displayName} (@${entry.username}) — ${parts.join(' · ')}`;
      }),
    ].join('\n');

    let ok = false;
    try {
      await navigator.clipboard.writeText(lines);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = lines;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (ok) {
      soundEngine.playCopyChime();
      triggerHaptic(8);
      setCopiedBoard(true);
      window.setTimeout(() => setCopiedBoard(false), 1800);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="py-6"
    >
      <div className="border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-neutral-950 text-balance dark:text-white sm:text-3xl">
              {copy.topActiveHeading}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {periodSubheading}
            </p>
          </div>

          {/* Timeframe Segmented Control: Today / Weekly / Monthly / All Time */}
          <div
            role="tablist"
            aria-label="Activity timeframe"
            className="dock-tray w-fit max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap"
            onKeyDown={(e) => {
              const idx = periodTabs.findIndex((t) => t.id === period);
              const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
              const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
              let targetIdx: number | null = null;
              if (e.key === nextKey) targetIdx = (idx + 1) % periodTabs.length;
              else if (e.key === prevKey) targetIdx = (idx - 1 + periodTabs.length) % periodTabs.length;
              if (targetIdx !== null) {
                e.preventDefault();
                const nextPeriod = periodTabs[targetIdx].id;
                triggerHaptic(6);
                soundEngine.playBrassDetent(targetIdx);
                soundEngine.playOdometerCascade();
                setPeriod(nextPeriod);
                const btns = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                btns[targetIdx]?.focus();
              }
            }}
          >
            {periodTabs.map((tab, tabIdx) => {
              const selected = period === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  onClick={() => {
                    if (period !== tab.id) {
                      triggerHaptic(6);
                      soundEngine.playBrassDetent(tabIdx);
                      soundEngine.playOdometerCascade();
                      setPeriod(tab.id);
                    }
                  }}
                  className={`dock-key cursor-pointer px-2.5 py-2 font-mono text-[10.5px] font-medium tracking-wider uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:px-3 ${
                    selected
                      ? 'text-white dark:text-neutral-950'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="top-active-period-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="dock-key-pill-active absolute inset-0"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unboxed 4-column summary metrics with hairline dividers & 3D mechanical flip cascade */}
        <dl className="mt-4 grid grid-cols-2 border-y border-neutral-200/95 py-3.5 dark:border-neutral-800 sm:mt-5 sm:grid-cols-4 sm:divide-x sm:divide-neutral-200/95 sm:py-4 sm:dark:divide-neutral-800">
          <motion.div
            key={`metric-msgs-${period}`}
            initial={enableMetricTilt ? { rotateX: -20, y: -4, opacity: 0.45 } : false}
            animate={{ rotateX: 0, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 25, delay: 0 }}
            style={enableMetricTilt ? { transformPerspective: 700, transformOrigin: 'top center' } : undefined}
            className="border-e border-b border-neutral-200/80 px-2 pb-3 text-center dark:border-neutral-800/80 sm:border-e-0 sm:border-b-0 sm:px-3 sm:pb-0"
          >
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.messagesMetricLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={Math.round(totalMessagesPeriod)} />
            </dd>
          </motion.div>

          <motion.div
            key={`metric-voice-${period}`}
            initial={enableMetricTilt ? { rotateX: -20, y: -4, opacity: 0.45 } : false}
            animate={{ rotateX: 0, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 25, delay: 0.045 }}
            style={enableMetricTilt ? { transformPerspective: 700, transformOrigin: 'top center' } : undefined}
            className="border-b border-neutral-200/80 px-2 pb-3 text-center dark:border-neutral-800/80 sm:border-b-0 sm:px-3 sm:pb-0"
          >
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.voiceTimeMetricLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              {totalVoicePeriod >= 60
                ? formatVoiceHoursSummary(totalVoicePeriod, lang)
                : formatVoiceDuration(totalVoicePeriod, lang)}
            </dd>
            {totalVoicePeriod >= 60 && (
              <dd className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                {formatVoiceDuration(totalVoicePeriod, lang)}
              </dd>
            )}
          </motion.div>

          <motion.div
            key={`metric-active-${period}`}
            initial={enableMetricTilt ? { rotateX: -20, y: -4, opacity: 0.45 } : false}
            animate={{ rotateX: 0, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 25, delay: 0.09 }}
            style={enableMetricTilt ? { transformPerspective: 700, transformOrigin: 'top center' } : undefined}
            className="border-e border-neutral-200/80 px-2 pt-3 text-center dark:border-neutral-800/80 sm:border-e-0 sm:px-3 sm:pt-0"
          >
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.activeSendersLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={activeMembersPeriod} />
            </dd>
          </motion.div>

          <motion.div
            key={`metric-online-${period}`}
            initial={enableMetricTilt ? { rotateX: -20, y: -4, opacity: 0.45 } : false}
            animate={{ rotateX: 0, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 25, delay: 0.135 }}
            style={enableMetricTilt ? { transformPerspective: 700, transformOrigin: 'top center' } : undefined}
            className="px-2 pt-3 text-center sm:px-3 sm:pt-0"
          >
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.onlineNowLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              {inviteOnlineCount != null ? <AnimatedCounter value={inviteOnlineCount} /> : '—'}
            </dd>
            {activeInVoiceNow > 0 && (
              <dd className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                {copy.inVoiceNowLabel(activeInVoiceNow)}
              </dd>
            )}
          </motion.div>
        </dl>

        {/* Sub-filter tabs + Copy Leaderboard action */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Activity ranking view"
            className="flex flex-wrap items-center gap-5"
          >
            {filterTabs.map((tab, tabIdx) => {
              const active = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (filterMode !== tab.id) {
                      triggerHaptic(5);
                      soundEngine.playBrassDetent(tabIdx);
                      setFilterMode(tab.id);
                    }
                  }}
                  className={`relative inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 px-0.5 font-mono text-[11px] tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                    active
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {tab.id === 'voice' && <Mic className="h-3 w-3" aria-hidden="true" />}
                  <span>{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="top-active-filter-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute right-0 bottom-1 left-0 h-px bg-neutral-950 dark:bg-white"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {activeList.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {onComparePair && activeList.length >= 2 && (
                <PhysicalButton
                  onClick={() => {
                    soundEngine.playCardShuffle();
                    onComparePair(activeList[0].id, activeList[1].id);
                  }}
                  magneticStrength={1.8}
                  tiltStrength={6}
                  hapticMs={7}
                  soundMode="none"
                  className="btn-keycap min-h-[36px] shrink-0 cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                >
                  <Scale className="relative z-10 h-3 w-3" />
                  <span className="relative z-10">{copy.compareTopTwoLabel}</span>
                </PhysicalButton>
              )}

              <PhysicalButton
                onClick={() => void handleCopyLeaderboard()}
                magneticStrength={1.8}
                tiltStrength={6}
                hapticMs={7}
                soundMode="none"
                className="btn-keycap min-h-[36px] shrink-0 cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
              >
                {copiedBoard ? (
                  <>
                    <Check className="relative z-10 h-3 w-3" />
                    <span className="relative z-10">{copy.copiedLabel}</span>
                  </>
                ) : (
                  <>
                    <Copy className="relative z-10 h-3 w-3" />
                    <span className="relative z-10">{copy.copyLeaderboardLabel}</span>
                  </>
                )}
              </PhysicalButton>
            </div>
          )}
        </div>
      </div>

      {/* Live Voice Channels Ledger (shown whenever members are currently connected to voice) */}
      {liveVoiceMembers.length > 0 && (
        <section
          aria-label={copy.liveVoiceHeading}
          className="border-b border-neutral-200 py-4 dark:border-neutral-800"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-300">
              <Mic className="h-3 w-3" aria-hidden="true" />
              <span>{copy.liveVoiceHeading}</span>
              {enableLoops && (
                <span aria-hidden="true" className="ms-1 inline-flex h-2.5 items-end gap-[2px]">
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
            </h3>
            <span className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
              {copy.inVoiceNowLabel(liveVoiceMembers.length)}
            </span>
          </div>

          <div className="mt-3 space-y-3">
            {Array.from(voiceRooms.entries()).map(([channelName, occupants]) => (
              <div key={channelName} className="space-y-2">
                <p dir="auto" className="font-mono text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
                  {channelName}
                </p>
                <div className="flex flex-wrap gap-2">
                  {occupants.map((occ) => {
                    const sessionDuration = formatLiveSessionClock(occ.voiceJoinedAt, nowMs, lang);
                    const isCopied = copiedId === occ.id;
                    return (
                      <motion.button
                        key={occ.id}
                        type="button"
                        whileHover={{ y: -1.5 }}
                        whileTap={{ scale: 0.96 }}
                        transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                        onPointerEnter={(e) => {
                          if (e.pointerType === 'mouse') soundEngine.playHoverTick();
                        }}
                        onClick={() => {
                          triggerHaptic(5);
                          soundEngine.playTapDetent();
                          onCopyMember({ id: occ.id, username: occ.username });
                        }}
                        className="btn-keycap min-h-[40px] cursor-pointer gap-2 px-2.5 py-1.5 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                      >
                        <span className="relative shrink-0">
                          {enableLoops && (
                            <motion.span
                              aria-hidden="true"
                              animate={{ scale: [1, 1.4, 1], opacity: [0.45, 0, 0.45] }}
                              transition={{ duration: 2.0, repeat: Infinity, ease: 'easeOut' }}
                              className="pointer-events-none absolute -inset-0.5 rounded-full border border-neutral-950/45 dark:border-white/50"
                            />
                          )}
                          {occ.avatarUrl ? (
                            <img
                              src={occ.avatarUrl}
                              alt={occ.displayName}
                              referrerPolicy="no-referrer"
                              className="h-5 w-5 shrink-0 rounded-full object-cover grayscale contrast-125"
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-950 font-display text-[9px] font-semibold text-white dark:bg-white dark:text-neutral-950"
                            >
                              {getInitials(occ.displayName)}
                            </span>
                          )}
                        </span>
                        <span dir="auto" className="max-w-[14ch] truncate text-xs font-medium text-neutral-950 dark:text-white">
                          {occ.displayName}
                        </span>
                        {sessionDuration && (
                          <span className="font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                            {sessionDuration}
                          </span>
                        )}
                        {isCopied && <Check className="h-3 w-3 shrink-0 text-neutral-950 dark:text-white" />}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeList.length > 0 ? (
        <ol className="divide-y divide-neutral-200 pt-2 dark:divide-neutral-800/90">
          {activeList.map((entry, idx) => {
            const periodMsgs = getMsgsForPeriod(entry);
            const periodVoiceMins = getVoiceForPeriod(entry);
            const score = getScore(entry);
            const sharePct = Math.max(
              entry.inVoice ? 10 : 6,
              Math.min(100, Math.round((score / maxMetric) * 100)),
            );
            return (
              <ActiveLeaderRow
                key={`${period}-${filterMode}-${entry.id}`}
                entry={entry}
                idx={idx}
                period={period}
                filterMode={filterMode}
                periodMsgs={periodMsgs}
                periodVoiceMins={periodVoiceMins}
                sharePct={sharePct}
                activeTime={formatRelativeActive(entry.lastActiveAt, lang)}
                isCopied={copiedId === entry.id}
                voiceFormatted={formatVoiceDuration(periodVoiceMins, lang)}
                isLeader={idx === 0}
                podiumDistinction={idx < 3 ? copy.podiumDistinctionLabel(idx + 1) : undefined}
                isRtl={isRtl}
                lang={lang}
                inVoiceBadge={copy.inVoiceBadge}
                activitySplitLabel={copy.activitySplitLabel}
                msgsCount={copy.msgsCount}
                voiceTotalCompact={copy.voiceTotalCompact}
                onCopyMember={onCopyMember}
              />
            );
          })}
        </ol>
      ) : (
        <div className="pt-6">
          <div className="rounded-xl border border-neutral-200 px-5 py-5 text-center dark:border-neutral-800">
            <p className="font-display text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              {filterMode === 'voice' ? copy.noVoiceStatsTitle : copy.noMessageStatsTitle}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {filterMode === 'voice' ? copy.noVoiceStatsHint : copy.noMessageStatsHint}
            </p>
          </div>

          {fallbackRosterOrder.length > 0 && (
            <div className="mt-6">
              <h3 className="border-b border-neutral-200 pb-2 font-mono text-[11px] tracking-[0.18em] text-neutral-500 uppercase dark:border-neutral-800 dark:text-neutral-400">
                {copy.inductedRosterHeading}
              </h3>
              <ol className="divide-y divide-neutral-200 dark:divide-neutral-800/80">
                {fallbackRosterOrder.map((member, idx) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 shrink-0 font-mono text-neutral-500 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        dir="auto"
                        className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white"
                      >
                        {member.displayName}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400">
                      <span dir="auto" className="uppercase">
                        {member.primaryRole}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {filterMode === 'voice'
                          ? formatVoiceDuration(member.voiceMinutesTotal ?? 0, lang)
                          : copy.msgsCount(0)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
