import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import {
  ArrowUp,
  ArrowUpRight,
  Award,
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  Command,
  Copy,
  GitBranch,
  HelpCircle,
  LayoutGrid,
  LayoutList,
  Lock,
  Megaphone,
  Mic,
  Pin,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Share2,
  Shield,
  Shuffle,
  SlidersHorizontal,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type {
  ActivityStats,
  AuthStatusPayload,
  CommunityHallPayload,
  CustomRuleItem,
  DiscordScheduledEventItem,
  ServerAnnouncement,
  SyndicateMember,
} from '../types/roster';
import { formatVoiceDuration, formatVoiceHoursSummary } from '../utils/formatVoice';
import { getMemberHonors, type HonorId } from '../utils/memberHonors';
import { getLocalPointerCoords, getLocalPointerPercent, type LocalRipplePoint } from '../utils/pointerCoords';
import { soundEngine } from '../utils/soundEngine';
import { ArchivalLoupe } from './ArchivalLoupe';
import { ChroniclePanel } from './ChroniclePanel';
import { CommunityHallPanel } from './CommunityHallPanel';
import { DeskGuideModal } from './DeskGuideModal';
import { FamilyArcadeModal } from './FamilyArcadeModal';
import { MafiaNightModal } from './MafiaNightModal';
import { MemberCompareModal } from './MemberCompareModal';
import { MemberCredentialModal } from './MemberCredentialModal';
import { MemberTriviaModal } from './MemberTriviaModal';
import { ModerationPanel } from './ModerationPanel';
import { ParlorMenuPanel } from './ParlorMenuPanel';
import { PhysicalButton, PhysicalLink, triggerHaptic } from './PhysicalControl';
import { RulesPanel } from './RulesPanel';
import { SquadRandomizerModal } from './SquadRandomizerModal';
import { TopActivePanel } from './TopActivePanel';
import fedoraSeal from '../assets/images/mafia_fedora_seal_1796937278161.jpg';

export type ScrollSectionTab = 'roster' | 'active' | 'chronicle' | 'hall' | 'games' | 'rules' | 'mod';
type RosterSortMode = 'rank' | 'voice' | 'active';
type RosterViewMode = 'list' | 'grid' | 'hierarchy';
type PresenceFilterMode = 'all' | 'online' | 'voice';
type ReadingScale = 'sm' | 'md' | 'lg';

interface ScrollArtifactProps {
  lang: Language;
  isOpen: boolean;
  isLoading: boolean;
  isRefreshing?: boolean;
  hasError?: boolean;
  isAdmin?: boolean;
  authStatus?: AuthStatusPayload;
  onAuthChanged?: () => Promise<AuthStatusPayload | null>;
  requestedModTick?: number;
  requestedTab?: ScrollSectionTab | null;
  requestedTabTick?: number;
  drawRandomTick?: number;
  toggleLoupeTick?: number;
  openArcadeTick?: number;
  openMafiaNightTick?: number;
  initialMemberId?: string | null;
  onClearInitialMember?: () => void;
  guildName?: string;
  createdAtIso?: string;
  syncedAt?: string | null;
  members: SyndicateMember[];
  announcement?: ServerAnnouncement | null;
  customRules?: CustomRuleItem[] | null;
  publicEvents?: DiscordScheduledEventItem[];
  activityStats?: ActivityStats | null;
  inviteMemberCount?: number | null;
  inviteOnlineCount?: number | null;
  onOpen: () => void;
  onClose: () => void;
  onRefresh?: () => void;
  onOpenOwnerAuth?: () => void;
  onOpenGraphics?: () => void;
  onOpenCommandPalette?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatYear(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return String(date.getFullYear());
}

function formatFullDate(iso: string | null, lang: Language): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatSyncTime(iso: string | null | undefined, lang: Language): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const copy = getCopy(lang);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return copy.syncedJustNow;
  if (diffMins < 60) return copy.syncedMinutesAgo(diffMins);
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return copy.syncedHoursAgo(diffHours);
  return copy.syncedDateLabel(
    date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
    }),
  );
}

function getResizeBounds() {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const maxWidth = Math.min(1060, Math.max(360, vw - 44));
  const minWidth = maxWidth >= 640 ? 540 : Math.max(320, Math.min(440, maxWidth - 48));
  return {
    minWidth,
    maxWidth,
    minScale: 0.88,
    maxScale: 1.12,
    minExtend: 0,
    maxExtend: 220,
  };
}

function rubberClamp(val: number, min: number, max: number, overscroll: number): number {
  if (val < min) {
    return min - overscroll * Math.tanh((min - val) / (overscroll * 1.9));
  }
  if (val > max) {
    return max + overscroll * Math.tanh((val - max) / (overscroll * 1.9));
  }
  return val;
}

interface ScrollFinialProps {
  side: 'left' | 'right';
  isResizable?: boolean;
  isActive?: boolean;
  onResizePointerDown?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onResizePointerMove?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onResizePointerUp?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onDoubleClickReset?: () => void;
  resizeTitle?: string;
}

function ScrollFinial({
  side,
  isResizable = false,
  isActive = false,
  onResizePointerDown,
  onResizePointerMove,
  onResizePointerUp,
  onDoubleClickReset,
  resizeTitle,
}: ScrollFinialProps) {
  const isLeft = side === 'left';
  return (
    <motion.div
      aria-hidden={!isResizable}
      title={isResizable ? resizeTitle : undefined}
      onPointerDown={isResizable ? onResizePointerDown : undefined}
      onPointerMove={isResizable ? onResizePointerMove : undefined}
      onPointerUp={isResizable ? onResizePointerUp : undefined}
      onPointerCancel={isResizable ? onResizePointerUp : undefined}
      onDoubleClick={
        isResizable
          ? (e) => {
              e.stopPropagation();
              onDoubleClickReset?.();
            }
          : undefined
      }
      onClick={
        isResizable
          ? (e) => {
              e.stopPropagation();
            }
          : undefined
      }
      className={`flex shrink-0 items-center ${
        isResizable ? 'md:cursor-ew-resize md:touch-none' : ''
      } ${isActive ? 'brightness-125' : ''}`}
      whileHover={{ scaleY: 1.08, x: isLeft ? -2.5 : 2.5 }}
      whileTap={{ scaleY: 0.93, scaleX: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
    >
      {isLeft && (
        <div className="h-5 w-2.5 rounded-l-full border border-neutral-400 bg-gradient-to-b from-white via-neutral-300 to-neutral-500 shadow-inner dark:border-neutral-600 dark:from-neutral-300 dark:via-neutral-800 dark:to-black sm:h-6 sm:w-3" />
      )}
      <div
        className={`relative h-8 w-4 overflow-hidden border border-neutral-400 bg-gradient-to-b from-neutral-100 via-neutral-300 to-neutral-600 shadow-md dark:border-neutral-600 dark:from-neutral-500 dark:via-neutral-950 dark:to-black sm:h-10 sm:w-5 ${
          isLeft
            ? 'rounded-l-sm border-r-neutral-500 dark:border-r-neutral-500'
            : 'rounded-r-sm border-l-neutral-500 dark:border-l-neutral-500'
        }`}
      >
        <span
          aria-hidden="true"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 3px)',
          }}
          className="pointer-events-none absolute inset-0 opacity-70 dark:opacity-35"
        />
        <span className="relative z-10 block h-full w-full">
          <span className="absolute inset-y-1 left-1/3 w-px bg-white/80 dark:bg-white/25" />
          <span className="absolute inset-y-1.5 right-1/3 w-px bg-neutral-700/35 dark:bg-black/60" />
        </span>
      </div>
      <div className="relative h-9 w-2.5 border-y border-neutral-400 bg-gradient-to-b from-neutral-50 via-white to-neutral-400 dark:border-neutral-600 dark:from-neutral-500 dark:via-neutral-200 dark:to-neutral-800 sm:h-11">
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-neutral-900/20 dark:bg-white/25" />
      </div>
      {!isLeft && (
        <div className="h-5 w-2.5 rounded-r-full border border-neutral-400 bg-gradient-to-b from-white via-neutral-300 to-neutral-500 shadow-inner dark:border-neutral-600 dark:from-neutral-300 dark:via-neutral-800 dark:to-black sm:h-6 sm:w-3" />
      )}
    </motion.div>
  );
}

function MemberAvatar({ member }: { member: SyndicateMember }) {
  const [failed, setFailed] = useState(false);

  if (member.avatarUrl && !failed) {
    return (
      <div className="relative shrink-0 rounded-full border border-neutral-300 p-0.5 transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-950 group-active:scale-95 dark:border-neutral-700 dark:group-hover:border-white">
        <img
          src={member.avatarUrl}
          alt={member.displayName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-11 w-11 rounded-full object-cover grayscale contrast-125 transition-all duration-200 group-hover:contrast-150 sm:h-14 sm:w-14"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display text-base font-semibold tracking-wider text-white ring-1 ring-neutral-300 ring-offset-2 ring-offset-white transition-transform duration-200 group-hover:scale-105 group-active:scale-95 dark:border-neutral-300 dark:bg-white dark:text-neutral-950 dark:ring-neutral-700 dark:ring-offset-[#101012] sm:h-14 sm:w-14 sm:text-lg"
    >
      {getInitials(member.displayName)}
    </div>
  );
}

interface RosterMemberRowProps {
  member: SyndicateMember;
  lang: Language;
  index: number;
  rankNumber: number;
  isLeader: boolean;
  isOpen: boolean;
  isRtl: boolean;
  isCopied: boolean;
  isExpanded: boolean;
  isSpotlighted: boolean;
  sinceText: string;
  fullJoinedDate: string;
  joinedDateLabel: string;
  ranksLabel: string;
  voiceHoursLabel: string;
  messagesMetricLabel: string;
  msgsTodayCount: (count: number) => string;
  inVoiceBadge: string;
  copiedLabel: string;
  copiedIdLabel: string;
  copyUsernameHint: string;
  expandDetailsLabel: string;
  collapseDetailsLabel: string;
  issueCredentialLabel: string;
  copyProfileLinkLabel: string;
  copiedLinkLabel: string;
  isAdmin?: boolean;
  moderateMemberLabel?: string;
  honorsLabel: string;
  resolveHonorLabel: (id: HonorId) => string;
  compareLabel: string;
  isComparePinned?: boolean;
  isPinned?: boolean;
  isSelf?: boolean;
  claimedYouLabel?: string;
  pinMemberLabel: string;
  unpinMemberLabel: string;
  onCopy: (member: SyndicateMember) => void;
  onToggleExpand: (memberId: string) => void;
  onInspectCredential: (member: SyndicateMember) => void;
  onCompare: (member: SyndicateMember) => void;
  onTogglePin: (memberId: string) => void;
  onModerate?: (member: SyndicateMember) => void;
}

function RosterMemberRow({
  member,
  lang,
  index,
  rankNumber,
  isLeader,
  isOpen,
  isRtl,
  isCopied,
  isExpanded,
  isSpotlighted,
  sinceText,
  fullJoinedDate,
  joinedDateLabel,
  ranksLabel,
  voiceHoursLabel,
  messagesMetricLabel,
  msgsTodayCount,
  inVoiceBadge,
  copiedLabel,
  copiedIdLabel,
  copyUsernameHint,
  expandDetailsLabel,
  collapseDetailsLabel,
  issueCredentialLabel,
  copyProfileLinkLabel,
  copiedLinkLabel,
  isAdmin = false,
  moderateMemberLabel,
  honorsLabel,
  resolveHonorLabel,
  compareLabel,
  isComparePinned = false,
  isPinned = false,
  isSelf = false,
  claimedYouLabel,
  pinMemberLabel,
  unpinMemberLabel,
  onCopy,
  onToggleExpand,
  onInspectCredential,
  onCompare,
  onTogglePin,
  onModerate,
}: RosterMemberRowProps) {
  const rowRef = useRef<HTMLButtonElement | null>(null);
  const didSwipeRef = useRef(false);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enable3D = !prefersReducedMotion && features.tiltAndSensors;
  const enableSpotlight = !prefersReducedMotion && features.pointerEffects === 'full';
  const enableRipple = !prefersReducedMotion && features.pointerEffects !== 'off';
  const enableLoops = !prefersReducedMotion && features.ambientLoops;
  const [copiedUserId, setCopiedUserId] = useState(false);
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const rawCardTiltX = useMotionValue(0);
  const rawCardTiltY = useMotionValue(0);
  const cardTiltX = useSpring(rawCardTiltX, { stiffness: 320, damping: 24 });
  const cardTiltY = useSpring(rawCardTiltY, { stiffness: 320, damping: 24 });
  const [ripple, setRipple] = useState<LocalRipplePoint | null>(null);

  const totalVoiceMins = member.voiceMinutesTotal ?? member.voiceMinutesMonth ?? member.voiceMinutesWeek ?? member.voiceMinutesToday ?? 0;
  const todayVoiceMins = member.voiceMinutesToday ?? 0;
  const totalMsgs = member.messagesTotal ?? member.messagesMonth ?? member.messagesWeek ?? member.messagesToday ?? 0;
  const todayMsgs = member.messagesToday ?? 0;
  const honors = useMemo(() => getMemberHonors(member), [member]);
  const hasDossierDetails =
    member.roles.length > 1 ||
    Boolean(member.bio) ||
    Boolean(fullJoinedDate) ||
    totalVoiceMins > 0 ||
    totalMsgs > 0 ||
    honors.length > 0 ||
    Boolean(member.inVoice);

  const spotlight = useMotionTemplate`radial-gradient(280px circle at ${pointerX}% ${pointerY}%, rgba(128,128,128,0.12), transparent 72%)`;

  const updatePointer = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!rowRef.current || (!enable3D && !enableSpotlight)) return;
    const { xPct, yPct } = getLocalPointerPercent(e, rowRef.current);
    if (enableSpotlight) {
      pointerX.set(xPct);
      pointerY.set(yPct);
    }
    if (enable3D) {
      const nx = xPct / 100;
      const ny = yPct / 100;
      rawCardTiltY.set((nx - 0.5) * 3.2);
      rawCardTiltX.set(-(ny - 0.5) * 2.8);
    }
  };

  const resetCardTilt = () => {
    rawCardTiltX.set(0);
    rawCardTiltY.set(0);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    soundEngine.playTapDetent();
    if (!rowRef.current || e.isPrimary === false || (!enableRipple && !enableSpotlight)) return;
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

  const handleCopyUserId = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(member.id);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = member.id;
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
      triggerHaptic(8);
      soundEngine.playCopyChime();
      setCopiedUserId(true);
      window.setTimeout(() => setCopiedUserId(false), 1600);
    }
  };

  const handleCopyProfileLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?member=${encodeURIComponent(member.id)}`;
    let ok = false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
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
      triggerHaptic(8);
      soundEngine.playCopyChime();
      setCopiedProfileLink(true);
      window.setTimeout(() => setCopiedProfileLink(false), 1800);
    }
  };

  const shouldStaggerRow = index < 12;

  return (
    <motion.li
      id={`roster-member-${member.id}`}
      initial={shouldStaggerRow ? { opacity: 0, y: 10 } : false}
      animate={
        isOpen
          ? {
              opacity: 1,
              y: 0,
              transition: shouldStaggerRow
                ? {
                    duration: 0.28,
                    delay: Math.min(0.04 + index * 0.014, 0.2),
                    ease: [0.22, 1, 0.36, 1],
                  }
                : { duration: 0.16 },
            }
          : { opacity: 0, transition: { duration: 0.12 } }
      }
      className={`relative overflow-hidden ${isLeader ? 'border-b border-double border-neutral-300 dark:border-neutral-700' : ''} ${
        isSpotlighted ? 'bg-neutral-950/[0.045] transition-colors duration-500 dark:bg-white/[0.045]' : ''
      }`}
    >
      {isSpotlighted && !prefersReducedMotion && (
        <>
          <motion.span
            aria-hidden="true"
            initial={{ x: '-100%', opacity: 0 }}
            animate={{ x: '130%', opacity: [0, 0.45, 0] }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-neutral-950/15 to-transparent dark:via-white/20"
          />
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, x: -6, y: -6 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="pointer-events-none absolute top-1 left-1 z-20 h-2.5 w-2.5 border-t border-l border-neutral-950/70 dark:border-white/75"
          />
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, x: 6, y: 6 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="pointer-events-none absolute right-1 bottom-1 z-20 h-2.5 w-2.5 border-r border-b border-neutral-950/70 dark:border-white/75"
          />
        </>
      )}
      <div className="flex items-center gap-1">
        <motion.button
          ref={rowRef}
          type="button"
          drag={prefersReducedMotion ? false : 'x'}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          dragMomentum={false}
          onDragStart={() => {
            didSwipeRef.current = false;
          }}
          onDrag={(_e, info) => {
            if (Math.abs(info.offset.x) > 8) {
              didSwipeRef.current = true;
            }
          }}
          onDragEnd={(_e, info) => {
            const dx = isRtl ? -info.offset.x : info.offset.x;
            if (dx >= 44 && hasDossierDetails) {
              triggerHaptic(10);
              soundEngine.playSwipeSnap();
              onToggleExpand(member.id);
            } else if (dx <= -44) {
              triggerHaptic(10);
              soundEngine.playSwipeSnap();
              onCopy(member);
            }
            window.requestAnimationFrame(() => {
              didSwipeRef.current = false;
            });
          }}
          onClick={() => {
            if (didSwipeRef.current) {
              didSwipeRef.current = false;
              return;
            }
            onCopy(member);
          }}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') {
              soundEngine.playHoverTick();
            }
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
          whileHover={enable3D ? { x: isRtl ? -4 : 4 } : undefined}
          whileTap={{ scale: 0.985 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          title={copyUsernameHint}
          aria-label={`${member.displayName} (@${member.username}) — ${copyUsernameHint}`}
          className="group relative -ms-1.5 flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2.5 overflow-hidden rounded-sm px-1.5 py-3.5 text-start transition-colors duration-150 hover:bg-neutral-950/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white sm:-ms-3 sm:gap-4 sm:px-3 sm:py-5"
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

          <div className="relative z-10 flex min-w-0 items-center gap-2.5 sm:gap-5">
            <span className="hidden w-8 shrink-0 border-e border-neutral-200 pe-3 font-mono text-xs text-neutral-600 tabular-nums transition-colors duration-150 group-hover:text-neutral-950 dark:border-neutral-800 dark:text-neutral-500 dark:group-hover:text-neutral-200 sm:inline-block">
              {String(rankNumber).padStart(2, '0')}
            </span>
            <div className="relative shrink-0">
              {member.inVoice && enableLoops && (
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.32, 1], opacity: [0.45, 0, 0.45] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                  className="pointer-events-none absolute -inset-1 rounded-full border border-neutral-950/50 dark:border-white/50"
                />
              )}
              <MemberAvatar member={member} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2
                  dir="auto"
                  className={`truncate font-display font-semibold text-neutral-950 text-balance dark:text-white ${
                    isLeader ? 'text-[20px] sm:text-[32px]' : 'text-[17.5px] sm:text-[26px]'
                  }`}
                >
                  {member.displayName}
                </h2>
                {isSelf && claimedYouLabel && (
                  <span className="shrink-0 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-300">
                    · {claimedYouLabel}
                  </span>
                )}
                {isPinned && (
                  <Pin
                    aria-label={unpinMemberLabel}
                    className="h-3.5 w-3.5 shrink-0 rotate-45 text-neutral-900 dark:text-neutral-200"
                  />
                )}
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-neutral-600 dark:text-neutral-400 sm:gap-x-2 sm:text-xs">
                <span
                  dir="auto"
                  className="font-medium tracking-wider text-neutral-900 uppercase dark:text-neutral-200"
                >
                  {member.primaryRole}
                </span>
                {member.roles.length > 1 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="hidden text-neutral-400 dark:text-neutral-600 sm:inline"
                    >
                      ·
                    </span>
                    <span
                      dir="auto"
                      className="hidden max-w-[16ch] truncate text-neutral-600 dark:text-neutral-400 sm:inline"
                    >
                      {member.roles[1]}
                      {member.roles.length > 2 ? ` +${member.roles.length - 2}` : ''}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                  ·
                </span>
                <span
                  dir="ltr"
                  className="truncate font-mono text-neutral-600 transition-colors group-hover:text-neutral-950 dark:text-neutral-400 dark:group-hover:text-neutral-200"
                >
                  @{member.username}
                </span>
                {member.inVoice && (
                  <>
                    <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-medium text-neutral-950 dark:text-white">
                      <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>{member.voiceChannelName || inVoiceBadge}</span>
                      {enableLoops && (
                        <span aria-hidden="true" className="ms-0.5 inline-flex h-2.5 items-end gap-[2px]">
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
                {(totalVoiceMins > 0 || sinceText) && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400 sm:hidden">
                    {totalVoiceMins > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatVoiceDuration(totalVoiceMins, lang)}</span>
                      </>
                    )}
                    {sinceText && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{sinceText}</span>
                      </>
                    )}
                  </span>
                )}
              </p>
              {member.bio && !isExpanded && (
                <p
                  dir="auto"
                  className="mt-1 line-clamp-1 font-display text-xs italic text-neutral-600 dark:text-neutral-400 sm:text-sm"
                >
                  {member.bio}
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-3">
            <AnimatePresence mode="wait" initial={false}>
              {isCopied ? (
                <motion.span
                  key="copied"
                  initial={{ opacity: 0, scale: 0.88, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -4 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-neutral-950 dark:text-white sm:text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{copiedLabel}</span>
                </motion.span>
              ) : (
                <motion.span
                  key="meta"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="inline-flex items-center gap-1.5 sm:gap-2.5"
                >
                  {totalVoiceMins > 0 && (
                    <span className="hidden items-center gap-1 font-mono text-[11px] text-neutral-700 tabular-nums dark:text-neutral-300 sm:inline-flex sm:text-xs">
                      <Mic className="h-3 w-3 opacity-70" aria-hidden="true" />
                      <span>{formatVoiceDuration(totalVoiceMins, lang)}</span>
                    </span>
                  )}
                  {sinceText && (
                    <span className="hidden font-mono text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400 sm:inline sm:text-xs">
                      {sinceText}
                    </span>
                  )}
                  <Copy
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-neutral-600 opacity-50 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-neutral-400 sm:opacity-0"
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </motion.button>

        {hasDossierDetails && (
          <button
            type="button"
            onClick={() => onToggleExpand(member.id)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? collapseDetailsLabel : expandDetailsLabel}
            title={isExpanded ? collapseDetailsLabel : expandDetailsLabel}
            className="-me-1.5 inline-flex h-10 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white sm:-me-2 sm:w-10"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && hasDossierDetails && (
          <motion.div
            key="dossier"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <motion.div
              initial={{ rotateX: -16, y: -6, opacity: 0 }}
              animate={{ rotateX: 0, y: 0, opacity: 1 }}
              exit={{ rotateX: -10, y: -4, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
              style={{ transformPerspective: 900, transformOrigin: 'top center' }}
              className="ms-0 border-t border-neutral-200/70 pt-3 pb-4 text-xs text-neutral-600 dark:border-neutral-800/70 dark:text-neutral-400 sm:ms-12"
            >
              {member.bio && (
                <p
                  dir="auto"
                  className="mb-2.5 max-w-2xl font-display text-base leading-relaxed italic text-neutral-800 dark:text-neutral-200"
                >
                  {member.bio}
                </p>
              )}
              <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                {fullJoinedDate && (
                  <div className="flex items-baseline gap-2">
                    <dt className="font-mono text-[11px] tracking-wider text-neutral-600 uppercase dark:text-neutral-500">
                      {joinedDateLabel}
                    </dt>
                    <dd className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                      {fullJoinedDate}
                    </dd>
                  </div>
                )}
                {(totalVoiceMins > 0 || member.inVoice) && (
                  <div className="flex items-baseline gap-2">
                    <dt className="font-mono text-[11px] tracking-wider text-neutral-600 uppercase dark:text-neutral-500">
                      {voiceHoursLabel}
                    </dt>
                    <dd className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                      {formatVoiceDuration(totalVoiceMins, lang)}
                      {todayVoiceMins > 0 && todayVoiceMins !== totalVoiceMins
                        ? ` (${formatVoiceDuration(todayVoiceMins, lang)} ${lang === 'ar' ? 'اليوم' : 'today'})`
                        : ''}
                    </dd>
                  </div>
                )}
                {totalMsgs > 0 && (
                  <div className="flex items-baseline gap-2">
                    <dt className="font-mono text-[11px] tracking-wider text-neutral-600 uppercase dark:text-neutral-500">
                      {messagesMetricLabel}
                    </dt>
                    <dd className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                      {totalMsgs.toLocaleString()}
                      {todayMsgs > 0 && todayMsgs !== totalMsgs
                        ? ` (${msgsTodayCount(todayMsgs)})`
                        : ''}
                    </dd>
                  </div>
                )}
                {member.roles.length > 0 && (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <dt className="font-mono text-[11px] tracking-wider text-neutral-600 uppercase dark:text-neutral-500">
                      {ranksLabel}
                    </dt>
                    <dd dir="auto" className="text-neutral-800 dark:text-neutral-200">
                      {member.roles.join(' · ')}
                    </dd>
                  </div>
                )}
                <div className="flex items-baseline gap-2">
                  <dt className="font-mono text-[11px] tracking-wider text-neutral-600 uppercase dark:text-neutral-500">
                    ID
                  </dt>
                  <dd>
                    <button
                      type="button"
                      onClick={() => void handleCopyUserId()}
                      className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-neutral-700 tabular-nums underline decoration-neutral-400/70 underline-offset-4 transition-colors hover:text-neutral-950 dark:text-neutral-300 dark:decoration-neutral-600 dark:hover:text-white"
                    >
                      <span>{copiedUserId ? copiedIdLabel : member.id}</span>
                      {copiedUserId ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 opacity-60" />
                      )}
                    </button>
                  </dd>
                </div>
                {honors.length > 0 && (
                  <div className="flex basis-full flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="me-1 font-mono text-[10px] tracking-wider text-neutral-500 uppercase dark:text-neutral-500">
                      {honorsLabel}
                    </span>
                    {honors.map((h) => (
                      <span
                        key={h}
                        className="inline-flex items-center rounded-[2px] border border-neutral-300/90 px-2 py-0.5 font-mono text-[9.5px] tracking-wider text-neutral-800 uppercase dark:border-neutral-700 dark:text-neutral-200"
                      >
                        {resolveHonorLabel(h)}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      soundEngine.playCredentialStamp();
                      onInspectCredential(member);
                    }}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:min-h-0 sm:py-1"
                  >
                    <Award className="h-3 w-3" aria-hidden="true" />
                    <span>{issueCredentialLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(7);
                      soundEngine.playTapDetent();
                      onCompare(member);
                    }}
                    className={`cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                      isComparePinned ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Scale className="h-3 w-3" aria-hidden="true" />
                    <span>{compareLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTogglePin(member.id)}
                    aria-pressed={isPinned}
                    className={`cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                      isPinned ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Pin className={`h-3 w-3 ${isPinned ? 'rotate-45' : ''}`} aria-hidden="true" />
                    <span>{isPinned ? unpinMemberLabel : pinMemberLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyProfileLink()}
                    className="btn-keycap cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                  >
                    {copiedProfileLink ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>{copiedLinkLabel}</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3 w-3" aria-hidden="true" />
                        <span>{copyProfileLinkLabel}</span>
                      </>
                    )}
                  </button>
                  {isAdmin && onModerate && moderateMemberLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        soundEngine.playTapDetent();
                        onModerate(member);
                      }}
                      className="btn-keycap-primary cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                    >
                      <Shield className="h-3 w-3" aria-hidden="true" />
                      <span>{moderateMemberLabel}</span>
                    </button>
                  )}
                </div>
              </dl>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function RosterGridCard({
  member,
  lang,
  index,
  rankNumber,
  isLeader,
  isCopied,
  isSpotlighted,
  sinceText,
  inVoiceBadge,
  copiedLabel,
  copyUsernameHint,
  issueCredentialLabel,
  copyProfileLinkLabel,
  copiedLinkLabel,
  isAdmin,
  moderateMemberLabel,
  compareLabel,
  isComparePinned,
  isPinned,
  isSelf = false,
  claimedYouLabel,
  pinMemberLabel,
  unpinMemberLabel,
  onCopy,
  onInspectCredential,
  onCompare,
  onTogglePin,
  onModerate,
}: Pick<
  RosterMemberRowProps,
  | 'member'
  | 'lang'
  | 'index'
  | 'rankNumber'
  | 'isLeader'
  | 'isCopied'
  | 'isSpotlighted'
  | 'sinceText'
  | 'inVoiceBadge'
  | 'copiedLabel'
  | 'copyUsernameHint'
  | 'issueCredentialLabel'
  | 'copyProfileLinkLabel'
  | 'copiedLinkLabel'
  | 'isAdmin'
  | 'moderateMemberLabel'
  | 'compareLabel'
  | 'isComparePinned'
  | 'isPinned'
  | 'isSelf'
  | 'claimedYouLabel'
  | 'pinMemberLabel'
  | 'unpinMemberLabel'
  | 'onCopy'
  | 'onInspectCredential'
  | 'onCompare'
  | 'onTogglePin'
  | 'onModerate'
>) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enable3D = !prefersReducedMotion && features.tiltAndSensors;
  const enableSpotlight = !prefersReducedMotion && features.pointerEffects === 'full';
  const enableLoops = !prefersReducedMotion && features.ambientLoops;
  const [copiedLink, setCopiedLink] = useState(false);

  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 320, damping: 24 });
  const tiltY = useSpring(rawTiltY, { stiffness: 320, damping: 24 });
  const spotlight = useMotionTemplate`radial-gradient(240px circle at ${pointerX}% ${pointerY}%, rgba(128,128,128,0.12), transparent 72%)`;

  const totalVoiceMins =
    member.voiceMinutesTotal ?? member.voiceMinutesMonth ?? member.voiceMinutesWeek ?? 0;
  const totalMsgs =
    member.messagesTotal ?? member.messagesMonth ?? member.messagesWeek ?? member.messagesToday ?? 0;

  const handleCopyProfileLink = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${window.location.pathname}?member=${encodeURIComponent(member.id)}`;
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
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
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1600);
    }
  };

  const shouldStaggerCard = index < 12;

  return (
    <motion.article
      id={`roster-member-${member.id}`}
      ref={cardRef}
      initial={shouldStaggerCard ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldStaggerCard
          ? { duration: 0.26, delay: Math.min(index * 0.02, 0.2), ease: [0.22, 1, 0.36, 1] }
          : { duration: 0.16 }
      }
      onPointerMove={(e) => {
        if (!enable3D && !enableSpotlight) return;
        const { xPct, yPct } = getLocalPointerPercent(e, cardRef.current);
        if (enableSpotlight) {
          pointerX.set(xPct);
          pointerY.set(yPct);
        }
        if (enable3D) {
          rawTiltY.set((xPct / 100 - 0.5) * 4.5);
          rawTiltX.set(-(yPct / 100 - 0.5) * 4.5);
        }
      }}
      onPointerLeave={() => {
        rawTiltX.set(0);
        rawTiltY.set(0);
      }}
      style={
        enable3D
          ? { rotateX: tiltX, rotateY: tiltY, transformPerspective: 900 }
          : undefined
      }
      className={`group relative flex flex-col justify-between overflow-hidden rounded-[3px] border p-3.5 transition-colors ${
        isSpotlighted
          ? 'border-neutral-950 bg-neutral-950/[0.045] dark:border-white dark:bg-white/[0.05]'
          : isLeader
            ? 'border-neutral-900/75 bg-neutral-950/[0.02] dark:border-neutral-500/80 dark:bg-white/[0.02]'
            : 'border-neutral-300/85 bg-neutral-950/[0.012] hover:border-neutral-500/75 dark:border-neutral-800 dark:bg-white/[0.015] dark:hover:border-neutral-600'
      }`}
    >
      {enableSpotlight && (
        <motion.span
          aria-hidden="true"
          style={{ backgroundImage: spotlight }}
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        />
      )}

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onCopy(member)}
            title={copyUsernameHint}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
          >
            <div className="relative shrink-0">
              {member.inVoice && enableLoops && (
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.32, 1], opacity: [0.45, 0, 0.45] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                  className="pointer-events-none absolute -inset-1 rounded-full border border-neutral-950/50 dark:border-white/50"
                />
              )}
              <MemberAvatar member={member} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-500">
                  {String(rankNumber).padStart(2, '0')}
                </span>
                <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                  ·
                </span>
                <h2
                  dir="auto"
                  className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white"
                >
                  {member.displayName}
                </h2>
                {isSelf && claimedYouLabel && (
                  <span className="shrink-0 font-mono text-[9px] font-semibold tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-300">
                    · {claimedYouLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[10.5px] text-neutral-600 dark:text-neutral-400">
                <span dir="auto" className="uppercase text-neutral-900 dark:text-neutral-200">
                  {member.primaryRole}
                </span>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="truncate">
                  @{member.username}
                </span>
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onTogglePin(member.id)}
            aria-pressed={isPinned}
            aria-label={isPinned ? unpinMemberLabel : pinMemberLabel}
            title={isPinned ? unpinMemberLabel : pinMemberLabel}
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors ${
              isPinned
                ? 'text-neutral-950 dark:text-white'
                : 'text-neutral-400 hover:text-neutral-950 dark:text-neutral-500 dark:hover:text-white'
            }`}
          >
            <Pin className={`h-3.5 w-3.5 ${isPinned ? 'rotate-45' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {(member.bio || member.inVoice) && (
          <div className="mt-2.5 space-y-1">
            {member.inVoice && (
              <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium text-neutral-950 dark:text-white">
                <Mic className="h-3 w-3" aria-hidden="true" />
                <span>{member.voiceChannelName || inVoiceBadge}</span>
                {enableLoops && (
                  <span aria-hidden="true" className="inline-flex h-2.5 items-end gap-[2px]">
                    {[0, 1, 2].map((b) => (
                      <motion.span
                        key={b}
                        animate={{ scaleY: [0.35, 1, 0.45] }}
                        transition={{ duration: 0.7 + b * 0.14, repeat: Infinity, delay: b * 0.12 }}
                        className="h-2.5 w-[1.5px] origin-bottom bg-current"
                      />
                    ))}
                  </span>
                )}
              </p>
            )}
            {member.bio && (
              <p
                dir="auto"
                className="line-clamp-2 font-display text-xs italic text-neutral-600 dark:text-neutral-400"
              >
                {member.bio}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="relative z-10 mt-3 border-t border-neutral-200/80 pt-2.5 dark:border-neutral-800/80">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
          <div className="flex items-center gap-2">
            {sinceText && <span>{sinceText}</span>}
            {totalVoiceMins > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{formatVoiceDuration(totalVoiceMins, lang)}</span>
                </span>
              </>
            )}
            {totalMsgs > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{totalMsgs.toLocaleString()}</span>
              </>
            )}
          </div>
          {isCopied && (
            <span className="inline-flex items-center gap-1 font-medium text-neutral-950 dark:text-white">
              <Check className="h-3 w-3" aria-hidden="true" />
              <span>{copiedLabel}</span>
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              soundEngine.playCredentialStamp();
              onInspectCredential(member);
            }}
            className="btn-keycap cursor-pointer gap-1 px-2 py-1 font-mono text-[9.5px] tracking-wider uppercase"
          >
            <Award className="h-2.5 w-2.5" aria-hidden="true" />
            <span>{issueCredentialLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(7);
              soundEngine.playTapDetent();
              onCompare(member);
            }}
            className={`cursor-pointer gap-1 px-2 py-1 font-mono text-[9.5px] tracking-wider uppercase ${
              isComparePinned ? 'btn-keycap-active' : 'btn-keycap'
            }`}
          >
            <Scale className="h-2.5 w-2.5" aria-hidden="true" />
            <span>{compareLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyProfileLink()}
            aria-label={copiedLink ? copiedLinkLabel : copyProfileLinkLabel}
            title={copiedLink ? copiedLinkLabel : copyProfileLinkLabel}
            className="btn-keycap cursor-pointer px-2 py-1 font-mono text-[9.5px] tracking-wider uppercase"
          >
            {copiedLink ? <Check className="h-2.5 w-2.5" /> : <Share2 className="h-2.5 w-2.5" />}
          </button>
          {isAdmin && onModerate && moderateMemberLabel && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                soundEngine.playTapDetent();
                onModerate(member);
              }}
              className="btn-keycap-primary cursor-pointer gap-1 px-2 py-1 font-mono text-[9.5px] tracking-wider uppercase"
            >
              <Shield className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{moderateMemberLabel}</span>
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function ScrollArtifact({
  lang,
  isOpen,
  isLoading,
  isRefreshing = false,
  hasError = false,
  isAdmin = false,
  authStatus,
  onAuthChanged,
  requestedModTick = 0,
  requestedTab = null,
  requestedTabTick = 0,
  drawRandomTick = 0,
  toggleLoupeTick = 0,
  openArcadeTick = 0,
  openMafiaNightTick = 0,
  initialMemberId = null,
  onClearInitialMember,
  guildName = 'Mafia Family',
  createdAtIso = '2026-12-09T20:41:23.758Z',
  syncedAt = null,
  members,
  announcement = null,
  customRules = null,
  publicEvents = [],
  activityStats = null,
  inviteMemberCount,
  inviteOnlineCount,
  onOpen,
  onClose,
  onRefresh,
  onOpenOwnerAuth,
  onOpenGraphics,
  onOpenCommandPalette,
}: ScrollArtifactProps) {
  const copy = getCopy(lang);
  const isRtl = lang === 'ar';
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const disable3D = Boolean(prefersReducedMotion) || !features.tiltAndSensors;
  const enableSpotlights = !prefersReducedMotion && features.pointerEffects === 'full';
  const enableRipples = !prefersReducedMotion && features.pointerEffects !== 'off';
  const enableLoops = !prefersReducedMotion && features.ambientLoops;
  const [activeTab, setActiveTab] = useState<ScrollSectionTab>('roster');
  const [chapterDir, setChapterDir] = useState<1 | -1>(1);
  const [modTargetId, setModTargetId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [isDrawingMember, setIsDrawingMember] = useState(false);
  const [credentialMember, setCredentialMember] = useState<SyndicateMember | null>(null);
  const [compareLeft, setCompareLeft] = useState<SyndicateMember | null>(null);
  const [compareRight, setCompareRight] = useState<SyndicateMember | null>(null);
  const [isDeskGuideOpen, setIsDeskGuideOpen] = useState(false);
  const [isSquadModalOpen, setIsSquadModalOpen] = useState(false);
  const [isTriviaModalOpen, setIsTriviaModalOpen] = useState(false);
  const [isArcadeModalOpen, setIsArcadeModalOpen] = useState(false);
  const [isMafiaNightModalOpen, setIsMafiaNightModalOpen] = useState(false);
  const [communityHall, setCommunityHall] = useState<CommunityHallPayload>({
    salutes: {},
    tributes: [],
    polls: [],
  });
  const [claimedMemberId, setClaimedMemberId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = window.localStorage.getItem('mafia-my-member-id');
    return saved && /^\d{17,20}$/.test(saved) ? saved : null;
  });

  const canAccessHall = Boolean(
    authStatus?.connected &&
      authStatus?.user?.authMethod === 'discord_oauth' &&
      authStatus?.inServer,
  );

  const fetchCommunityHall = async () => {
    if (!canAccessHall) {
      setCommunityHall({ salutes: {}, tributes: [], polls: [], suggestions: [], checkIns: [] });
      return;
    }
    try {
      const res = await fetch('/api/community/hall', { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setCommunityHall({ salutes: {}, tributes: [], polls: [], suggestions: [], checkIns: [] });
        }
        return;
      }
      const data = (await res.json()) as CommunityHallPayload;
      if (data && typeof data === 'object' && Array.isArray(data.polls) && Array.isArray(data.tributes)) {
        setCommunityHall(data);
      }
    } catch {
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void fetchCommunityHall();
  }, [isOpen, canAccessHall]);

  const handleSaluteMember = async (memberId: string) => {
    if (!canAccessHall) return;
    try {
      const res = await fetch('/api/community/salute', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetMemberId: memberId }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; count?: number };
      soundEngine.playRuleStamp();
      triggerHaptic(10);
      if (typeof data.count === 'number') {
        const nextCount = data.count;
        setCommunityHall((prev) => ({
          ...prev,
          salutes: { ...prev.salutes, [memberId]: nextCount },
        }));
      }
    } catch {
    }
  };

  const claimedMember = useMemo(
    () => (claimedMemberId ? members.find((m) => m.id === claimedMemberId) ?? null : null),
    [claimedMemberId, members],
  );

  const toggleClaimSelf = (memberId: string) => {
    setClaimedMemberId((prev) => {
      const next = prev === memberId ? null : memberId;
      if (typeof window !== 'undefined') {
        try {
          if (next) {
            window.localStorage.setItem('mafia-my-member-id', next);
          } else {
            window.localStorage.removeItem('mafia-my-member-id');
          }
        } catch {
        }
      }
      return next;
    });
  };

  const resolveHonorLabel = (id: HonorId): string => {
    switch (id) {
      case 'high_council':
        return copy.honorHighCouncil;
      case 'veteran':
        return copy.honorVeteran;
      case 'voice_sentinel':
        return copy.honorVoiceSentinel;
      case 'grand_orator':
        return copy.honorGrandOrator;
      case 'live_voice':
        return copy.honorLiveVoice;
    }
  };

  const handleTriggerCompare = (member: SyndicateMember) => {
    if (!compareLeft) {
      setCompareLeft(member);
      setCompareRight(null);
      return;
    }
    if (compareLeft.id === member.id) {
      setCompareLeft(null);
      setCompareRight(null);
      return;
    }
    setCompareRight(member);
  };
  const [isLoupeActive, setIsLoupeActive] = useState(false);
  const [readingScale, setReadingScale] = useState<ReadingScale>(() => {
    if (typeof window === 'undefined') return 'md';
    const saved = window.localStorage.getItem('mafia-text-scale');
    return saved === 'sm' || saved === 'lg' ? saved : 'md';
  });
  const [savedBookmark, setSavedBookmark] = useState<{ y: number; tab: ScrollSectionTab } | null>(null);
  const [sheetRipples, setSheetRipples] = useState<LocalRipplePoint[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [timeTick, setTimeTick] = useState(0);
  const [isPressed, setIsPressed] = useState(false);
  const [isPullReady, setIsPullReady] = useState(false);
  const [isWheelEngaged, setIsWheelEngaged] = useState(false);
  const [customWidthPx, setCustomWidthPx] = useState<number | null>(null);
  const [customScale, setCustomScale] = useState<number>(1);
  const [customExtendPx, setCustomExtendPx] = useState<number>(0);
  const [isResizing, setIsResizing] = useState(false);
  const [activeResizeEdge, setActiveResizeEdge] = useState<
    'left' | 'right' | 'bottom' | 'bottom-left' | 'bottom-right' | null
  >(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const [presenceFilter, setPresenceFilter] = useState<PresenceFilterMode>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('mafia-pinned-members');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [rosterSort, setRosterSort] = useState<RosterSortMode>('rank');
  const [rosterView, setRosterView] = useState<RosterViewMode>('list');
  const [collapsedTiers, setCollapsedTiers] = useState<Record<string, boolean>>({});
  const [openCycle, setOpenCycle] = useState(0);
  const [sealStamps, setSealStamps] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const saved = Number(window.localStorage.getItem('mafia-seal-stamps') || '0');
    return Number.isFinite(saved) && saved >= 0 ? Math.floor(saved) : 0;
  });
  const [sealPulseCycle, setSealPulseCycle] = useState(0);
  const [isChargingSeal, setIsChargingSeal] = useState(false);
  const [isPeelingCorner, setIsPeelingCorner] = useState(false);
  const [isCornerReady, setIsCornerReady] = useState(false);
  const [isPlumbReady, setIsPlumbReady] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const inviteCopyTimerRef = useRef<number | null>(null);
  const drawTimersRef = useRef<number[]>([]);
  const wheelDecayTimerRef = useRef<number | null>(null);
  const sealHoldTimerRef = useRef<number | null>(null);
  const sealChargeActiveRef = useRef(false);
  const sealHandledPointerRef = useRef(false);
  const bookmarkOriginYRef = useRef<number | null>(null);
  const bookmarkDidDragRef = useRef(false);
  const lastBookmarkStepRef = useRef(0);
  const plumbOriginRef = useRef<{ x: number; y: number } | null>(null);
  const plumbDidDragRef = useRef(false);
  const plumbReadyRef = useRef(false);
  const lastPlumbStepRef = useRef(0);
  const cornerOriginRef = useRef<{ x: number; y: number } | null>(null);
  const cornerDidDragRef = useRef(false);
  const cornerReadyRef = useRef(false);
  const lastCornerStepRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollFrameRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dragOriginY = useRef<number | null>(null);
  const ribbonOriginY = useRef<number | null>(null);
  const ribbonDidDragRef = useRef(false);
  const lastRibbonStep = useRef(0);
  const dragDidMove = useRef(false);
  const dragCapturedRef = useRef(false);
  const lastPullStep = useRef(0);
  const lastWheelStep = useRef(0);
  const openedViaWheelRef = useRef(false);
  const pullReadyRef = useRef(false);
  const resizeStateRef = useRef<{
    edge: 'left' | 'right' | 'bottom' | 'bottom-left' | 'bottom-right';
    startX: number;
    startY: number;
    startWidth: number;
    startScale: number;
    startExtend: number;
    lastTickMetric: number;
    hitLimit: boolean;
  } | null>(null);
  const { scrollY, scrollYProgress } = useScroll();
  const smoothReadProgress = useSpring(scrollYProgress, { stiffness: 260, damping: 30, restDelta: 0.001 });
  const scrollVelocity = useVelocity(scrollY);
  const rodTurnY = useTransform(scrollY, (v) => ((v * 0.42) % 24) - 12);
  const rodTurnReverseY = useTransform(rodTurnY, (v) => -v);
  const rawVelocityTilt = useTransform(scrollVelocity, [-2400, 0, 2400], [1.85, 0, -1.85]);
  const smoothVelocityTilt = useSpring(rawVelocityTilt, { stiffness: 170, damping: 24, mass: 0.7 });

  const rawPointerX = useMotionValue(0);
  const rawPointerY = useMotionValue(0);
  const rawGyroX = useMotionValue(0);
  const rawGyroY = useMotionValue(0);
  const rawGyroRoll = useMotionValue(0);
  const rawInertiaX = useMotionValue(0);
  const rawInertiaY = useMotionValue(0);
  const rawPullY = useMotionValue(0);
  const rawRibbonDragY = useMotionValue(0);
  const rawWheelUnfurl = useMotionValue(0);
  const rawResizePullX = useMotionValue(0);
  const rawResizePullY = useMotionValue(0);
  const rawResizeTiltX = useMotionValue(0);
  const rawResizeTiltY = useMotionValue(0);
  const rawCornerPeel = useMotionValue(0);
  const rawBookmarkPull = useMotionValue(0);
  const rawPlumbPullY = useMotionValue(0);
  const rawPlumbPullX = useMotionValue(0);
  const paperSpotX = useMotionValue(420);
  const paperSpotY = useMotionValue(220);
  const closedFactorTarget = useMotionValue(isOpen ? 0 : 1);

  useEffect(() => {
    closedFactorTarget.set(isOpen ? 0 : 1);
    if (!isOpen) {
      setSearchQuery('');
      setSelectedRole('ALL');
      setPresenceFilter('all');
      setPinnedOnly(false);
      setRosterSort('rank');
      setExpandedId(null);
      setSpotlightId(null);
      drawTimersRef.current.forEach((id) => window.clearTimeout(id));
      drawTimersRef.current = [];
      setIsDrawingMember(false);
      setIsLoupeActive(false);
      setSheetRipples([]);
      setShowBackToTop(false);
      setActiveTab('roster');
      setIsResizing(false);
      setActiveResizeEdge(null);
      setIsChargingSeal(false);
      setIsPeelingCorner(false);
      setIsCornerReady(false);
      setIsPlumbReady(false);
      sealChargeActiveRef.current = false;
      cornerOriginRef.current = null;
      cornerReadyRef.current = false;
      plumbOriginRef.current = null;
      plumbReadyRef.current = false;
      rawCornerPeel.set(0);
      rawBookmarkPull.set(0);
      rawRibbonDragY.set(0);
      rawPlumbPullY.set(0);
      rawPlumbPullX.set(0);
      openedViaWheelRef.current = false;
    } else {
      setOpenCycle((c) => c + 1);
      rawWheelUnfurl.set(0);
      rawRibbonDragY.set(0);
      rawCornerPeel.set(0);
      rawBookmarkPull.set(0);
      rawPlumbPullY.set(0);
      if (!prefersReducedMotion) {
        rawPlumbPullX.set(16);
        window.setTimeout(() => rawPlumbPullX.set(0), 75);
      } else {
        rawPlumbPullX.set(0);
      }
      setIsWheelEngaged(false);
      lastWheelStep.current = 0;
    }
  }, [
    isOpen,
    prefersReducedMotion,
    closedFactorTarget,
    rawWheelUnfurl,
    rawRibbonDragY,
    rawCornerPeel,
    rawBookmarkPull,
    rawPlumbPullY,
    rawPlumbPullX,
  ]);

  useEffect(() => {
    if (!isAdmin && activeTab === 'mod') {
      setActiveTab('roster');
    }
  }, [isAdmin, activeTab]);

  useEffect(() => {
    if (requestedModTick > 0 && isAdmin) {
      setActiveTab('mod');
    }
  }, [requestedModTick, isAdmin]);

  useEffect(() => {
    if (requestedTabTick > 0 && requestedTab) {
      if (requestedTab === 'mod' && !isAdmin) return;
      setActiveTab(requestedTab);
    }
  }, [requestedTabTick, requestedTab, isAdmin]);

  useEffect(() => {
    if (toggleLoupeTick > 0 && isOpen) {
      setIsLoupeActive((prev) => !prev);
    }
  }, [toggleLoupeTick, isOpen]);

  useEffect(() => {
    if (openArcadeTick > 0 && isOpen) {
      setIsArcadeModalOpen(true);
    }
  }, [openArcadeTick, isOpen]);

  useEffect(() => {
    if (openMafiaNightTick > 0 && isOpen) {
      setIsMafiaNightModalOpen(true);
    }
  }, [openMafiaNightTick, isOpen]);

  useEffect(() => {
    if (drawRandomTick > 0 && isOpen) {
      setActiveTab('roster');
      const timer = window.setTimeout(() => {
        triggerDrawMember();
      }, 120);
      return () => window.clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawRandomTick]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-text-scale', readingScale);
    }
  }, [readingScale]);

  useEffect(() => {
    if (!isOpen || !initialMemberId) return;
    const match = members.find((m) => m.id === initialMemberId);
    if (!match) return;
    setActiveTab('roster');
    setSearchQuery('');
    setSelectedRole('ALL');
    setPresenceFilter('all');
    setExpandedId(match.id);
    setSpotlightId(match.id);
    if (rosterView === 'hierarchy') {
      setCollapsedTiers((prev) => ({
        ...prev,
        [match.primaryRole?.trim() || 'Associate']: false,
      }));
    }
    const scrollTimer = window.setTimeout(() => {
      document
        .getElementById(`roster-member-${match.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 240);
    const clearSpotlightTimer = window.setTimeout(() => {
      setSpotlightId((cur) => (cur === match.id ? null : cur));
    }, 2400);
    onClearInitialMember?.();
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearSpotlightTimer);
    };
  }, [isOpen, initialMemberId, members, rosterView, onClearInitialMember]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeResizeEdge) {
      document.body.dataset.resizingEdge = activeResizeEdge;
    } else {
      delete document.body.dataset.resizingEdge;
    }
    return () => {
      delete document.body.dataset.resizingEdge;
    };
  }, [activeResizeEdge]);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => setTimeTick((n) => n + 1), 30_000);
    const onScroll = () => {
      const nextShow = window.scrollY > 420;
      setShowBackToTop((prev) => (prev === nextShow ? prev : nextShow));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearInterval(id);
      window.removeEventListener('scroll', onScroll);
    };
  }, [isOpen]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('mafia-pinned-members', JSON.stringify(pinnedIds));
      } catch {
      }
    }
  }, [pinnedIds]);

  const togglePinMember = (memberId: string) => {
    setPinnedIds((prev) => {
      const exists = prev.includes(memberId);
      const next = exists ? prev.filter((id) => id !== memberId) : [...prev, memberId];
      triggerHaptic(8);
      soundEngine.playPinLatch(!exists);
      if (next.length === 0) setPinnedOnly(false);
      return next;
    });
  };

  useEffect(() => {
    return () => {
      drawTimersRef.current.forEach((id) => window.clearTimeout(id));
      drawTimersRef.current = [];
    };
  }, []);

  const springConfig = { stiffness: 150, damping: 22, mass: 0.85 };
  const gyroSpringConfig = { stiffness: 120, damping: 18, mass: 0.8 };
  const inertiaSpringConfig = { stiffness: 110, damping: 14, mass: 1.05 };

  const smoothPointerX = useSpring(rawPointerX, springConfig);
  const smoothPointerY = useSpring(rawPointerY, springConfig);
  const smoothGyroX = useSpring(rawGyroX, gyroSpringConfig);
  const smoothGyroY = useSpring(rawGyroY, gyroSpringConfig);
  const smoothGyroRoll = useSpring(rawGyroRoll, gyroSpringConfig);
  const smoothInertiaX = useSpring(rawInertiaX, inertiaSpringConfig);
  const smoothInertiaY = useSpring(rawInertiaY, inertiaSpringConfig);

  const smoothX = useTransform([smoothPointerX, smoothGyroX, smoothInertiaX], ([px, gx, ix]) =>
    Math.max(-1.45, Math.min(1.45, (px as number) + (gx as number) + (ix as number))),
  );
  const smoothY = useTransform([smoothPointerY, smoothGyroY, smoothInertiaY], ([py, gy, iy]) =>
    Math.max(-1.45, Math.min(1.45, (py as number) + (gy as number) + (iy as number))),
  );

  const smoothPullY = useSpring(rawPullY, { stiffness: 280, damping: 26, mass: 0.7 });
  const smoothRibbonDragY = useSpring(rawRibbonDragY, { stiffness: 320, damping: 20, mass: 0.65 });
  const smoothWheelUnfurl = useSpring(rawWheelUnfurl, { stiffness: 95, damping: 22, mass: 0.85 });
  const smoothResizePullX = useSpring(rawResizePullX, { stiffness: 230, damping: 18, mass: 0.72 });
  const smoothResizePullY = useSpring(rawResizePullY, { stiffness: 230, damping: 18, mass: 0.72 });
  const smoothResizeTiltX = useSpring(rawResizeTiltX, { stiffness: 210, damping: 17, mass: 0.75 });
  const smoothResizeTiltY = useSpring(rawResizeTiltY, { stiffness: 210, damping: 17, mass: 0.75 });
  const smoothCornerPeel = useSpring(rawCornerPeel, { stiffness: 320, damping: 24, mass: 0.65 });
  const cornerFoldPx = useTransform(smoothCornerPeel, [0, 1], [26, 74]);
  const cornerCreaseOpacity = useTransform(smoothCornerPeel, [0, 1], [0.16, 0.42]);
  const cornerRevealOpacity = useTransform(smoothCornerPeel, [0, 0.25, 1], [0.45, 0.9, 1]);
  const cornerLiftDeg = useTransform(smoothCornerPeel, [0, 1], [0, isRtl ? 6 : -6]);
  const smoothBookmarkPull = useSpring(rawBookmarkPull, { stiffness: 320, damping: 20, mass: 0.6 });
  const bookmarkHeightPx = useTransform(smoothBookmarkPull, [0, 36], [savedBookmark ? 66 : 48, 92]);
  const bookmarkSwayDeg = useTransform([smoothVelocityTilt, smoothX], ([vt, sx]) =>
    disable3D ? 0 : (vt as number) * 2.1 - (sx as number) * 2.3,
  );
  const smoothPlumbPullY = useSpring(rawPlumbPullY, { stiffness: 260, damping: 14, mass: 0.72 });
  const smoothPlumbPullX = useSpring(rawPlumbPullX, { stiffness: 185, damping: 4.4, mass: 1.15 });
  const plumbLineHeightPx = useTransform(smoothPlumbPullY, [0, 46], [28, 68]);
  const plumbAngleDeg = useTransform([smoothVelocityTilt, smoothX, smoothPlumbPullX], ([vt, sx, px]) =>
    disable3D ? -(px as number) * 0.45 : (vt as number) * 3.4 - (sx as number) * 4.5 - (px as number) * 0.45,
  );
  const closedFactor = useSpring(closedFactorTarget, { stiffness: 170, damping: 24 });

  const rotateY = useTransform([smoothX, closedFactor], ([v, c]) =>
    disable3D || isResizing ? 0 : (v as number) * 12.5 * (c as number),
  );
  const rotateX = useTransform([smoothY, closedFactor], ([v, c]) =>
    disable3D || isResizing ? 0 : -(v as number) * 9.5 * (c as number),
  );
  const rollZ = useTransform([smoothGyroRoll, closedFactor], ([r, c]) =>
    disable3D || isResizing ? 0 : (r as number) * 2.8 * (c as number),
  );
  const floatX = useTransform([smoothX, closedFactor, smoothResizePullX], ([v, c, rx]) =>
    disable3D ? 0 : (isResizing ? 0 : (v as number) * 20 * (c as number)) + (rx as number),
  );
  const floatY = useTransform([smoothY, closedFactor, smoothResizePullY], ([v, c, ry]) =>
    disable3D ? 0 : (isResizing ? 0 : (v as number) * 16 * (c as number)) + (ry as number),
  );
  const captionX = useTransform(smoothX, (v) => (disable3D ? 0 : v * 8));
  const sealPullY = useTransform([smoothPullY, smoothWheelUnfurl, smoothRibbonDragY], ([p, w, r]) =>
    Math.max(-6, (p as number) * 0.35 + (w as number) * 32 + (r as number) * 0.28),
  );
  const sealWheelScale = useTransform(smoothWheelUnfurl, [0, 0.22, 0.78], [1, 1.06, 0.82]);
  const sealWheelOpacity = useTransform(smoothWheelUnfurl, [0, 0.28, 0.76], [1, 0.88, 0]);
  const sealWheelRotate = useTransform(smoothWheelUnfurl, [0, 0.78], [0, -10]);
  const wheelPeekOpacity = useTransform(smoothWheelUnfurl, [0, 0.08, 0.28], [0, 0.45, 1]);
  const wheelHintScaleX = useTransform(smoothWheelUnfurl, [0, 0.78], [0, 1]);
  const captionPullY = useTransform([smoothPullY, smoothWheelUnfurl, smoothRibbonDragY], ([p, w, r]) =>
    Math.max(0, (p as number) * 0.45 + (w as number) * 24 + (r as number) * 0.35),
  );
  const bottomRodPullY = useTransform([smoothPullY, smoothWheelUnfurl, smoothRibbonDragY], ([p, w, r]) =>
    (p as number) + (w as number) * 14 + (r as number) * 0.4,
  );

  const outerFrameX = useTransform(smoothX, (v) => (disable3D ? 0 : -v * 7));
  const outerFrameY = useTransform(smoothY, (v) => (disable3D ? 0 : -v * 7));
  const innerFrameX = useTransform(smoothX, (v) => (disable3D ? 0 : -v * 14));
  const innerFrameY = useTransform(smoothY, (v) => (disable3D ? 0 : -v * 14));

  const ribbonTilt = useTransform(smoothX, (v) => (disable3D ? 0 : -v * 6));
  const ribbonScaleY = useTransform(smoothRibbonDragY, [0, 56], [1, 1.46]);
  const ribbonPartScaleX = useTransform(smoothWheelUnfurl, [0, 0.45, 0.78], [1, 1.12, 0.65]);
  const sheenPercent = useTransform(smoothX, [-1.4, 1.4], [12, 88]);
  const sealSheenX = useTransform(smoothX, [-1.4, 1.4], [18, 82]);
  const sealSheenY = useTransform(smoothY, [-1.4, 1.4], [18, 82]);
  const stageSpotX = useTransform(smoothPointerX, [-1, 1], [32, 68]);
  const stageSpotY = useTransform(smoothPointerY, [-1, 1], [28, 64]);
  const stageSpotlightBg = useMotionTemplate`radial-gradient(620px circle at ${stageSpotX}% ${stageSpotY}%, rgba(255,255,255,0.06), transparent 68%)`;
  const stageLightSpotBg = useMotionTemplate`radial-gradient(640px circle at ${stageSpotX}% ${stageSpotY}%, rgba(255,255,255,0.72), rgba(255,255,255,0) 68%)`;
  const rodSheenBg = useMotionTemplate`linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.42) ${sheenPercent}%, transparent 100%)`;
  const sealSheenBg = useMotionTemplate`radial-gradient(circle at ${sealSheenX}% ${sealSheenY}%, rgba(255,255,255,0.34), transparent 62%)`;
  const paperSheenBg = useMotionTemplate`radial-gradient(520px circle at ${paperSpotX}px ${paperSpotY}px, rgba(255,255,255,0.085), transparent 64%)`;
  const paperLightSheenBg = useMotionTemplate`radial-gradient(520px circle at ${paperSpotX}px ${paperSpotY}px, rgba(12,12,10,0.036), transparent 64%)`;

  const closedCoreHeight = useTransform(
    [smoothPullY, smoothWheelUnfurl, closedFactor],
    ([p, w, c]) =>
      (c as number) *
      (22 + Math.max(0, Math.min(54, (p as number) * 0.55)) + Math.max(0, (w as number) * 128)),
  );

  const shadowOffsetX = useTransform([smoothX, closedFactor], ([v, c]) =>
    disable3D ? 0 : -(v as number) * (2.5 + (c as number) * 16),
  );
  const shadowOffsetY = useTransform([smoothY, closedFactor], ([v, c]) =>
    disable3D ? 18 : 20 - (v as number) * (2 + (c as number) * 12),
  );
  const dynamicShadow = useMotionTemplate`${shadowOffsetX}px ${shadowOffsetY}px 48px rgba(0,0,0,0.24)`;

  useEffect(() => {
    if (disable3D || typeof window === 'undefined') return;

    interface DeviceEventPermissionApi {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    }

    let baselineBeta: number | null = null;
    let baselineGamma: number | null = null;
    let lastGravX: number | null = null;
    let lastGravY: number | null = null;
    let inertiaResetTimer: number | null = null;
    let sensorsAttached = false;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma == null || event.beta == null) return;
      if (baselineBeta === null) baselineBeta = event.beta;
      if (baselineGamma === null) baselineGamma = event.gamma;

      baselineBeta = baselineBeta * 0.992 + event.beta * 0.008;
      baselineGamma = baselineGamma * 0.992 + event.gamma * 0.008;

      const deltaGamma = Math.max(-22, Math.min(22, event.gamma - baselineGamma));
      const deltaBeta = Math.max(-22, Math.min(22, event.beta - baselineBeta));

      const normX = Math.max(-1.25, Math.min(1.25, deltaGamma / 16));
      const normY = Math.max(-1.25, Math.min(1.25, deltaBeta / 16));

      rawGyroX.set(normX);
      rawGyroY.set(normY);
      rawGyroRoll.set(Math.max(-1, Math.min(1, deltaGamma / 20)));
    };

    const handleMotion = (event: DeviceMotionEvent) => {
      let ax = event.acceleration?.x ?? null;
      let ay = event.acceleration?.y ?? null;

      if ((ax == null || ay == null) && event.accelerationIncludingGravity) {
        const gx = event.accelerationIncludingGravity.x;
        const gy = event.accelerationIncludingGravity.y;
        if (gx != null && gy != null) {
          if (lastGravX === null) lastGravX = gx;
          if (lastGravY === null) lastGravY = gy;
          ax = gx - lastGravX;
          ay = gy - lastGravY;
          lastGravX = gx * 0.25 + lastGravX * 0.75;
          lastGravY = gy * 0.25 + lastGravY * 0.75;
        }
      }

      if (ax == null || ay == null) return;
      if (Math.abs(ax) < 0.12 && Math.abs(ay) < 0.12) return;

      const impulseX = Math.max(-0.9, Math.min(0.9, -ax * 0.18));
      const impulseY = Math.max(-0.9, Math.min(0.9, ay * 0.18));

      rawInertiaX.set(impulseX);
      rawInertiaY.set(impulseY);

      if (inertiaResetTimer !== null) {
        window.clearTimeout(inertiaResetTimer);
      }
      inertiaResetTimer = window.setTimeout(() => {
        rawInertiaX.set(0);
        rawInertiaY.set(0);
      }, 140);
    };

    const attachSensors = () => {
      if (sensorsAttached) return;
      sensorsAttached = true;
      window.addEventListener('deviceorientation', handleOrientation, { passive: true });
      window.addEventListener('devicemotion', handleMotion, { passive: true });
    };

    const orientationApi = window.DeviceOrientationEvent as unknown as
      | DeviceEventPermissionApi
      | undefined;
    const motionApi = window.DeviceMotionEvent as unknown as
      | DeviceEventPermissionApi
      | undefined;

    const needsIosPermission =
      typeof orientationApi?.requestPermission === 'function' ||
      typeof motionApi?.requestPermission === 'function';

    const requestOnFirstGesture = async () => {
      try {
        const results = await Promise.allSettled([
          orientationApi?.requestPermission ? orientationApi.requestPermission() : Promise.resolve('granted'),
          motionApi?.requestPermission ? motionApi.requestPermission() : Promise.resolve('granted'),
        ]);
        const anyGranted = results.some(
          (r) => r.status === 'fulfilled' && r.value === 'granted',
        );
        if (anyGranted) {
          attachSensors();
        }
      } catch {
      }
    };

    if (!needsIosPermission) {
      attachSensors();
    } else {
      window.addEventListener('touchend', requestOnFirstGesture, { once: true, passive: true });
      window.addEventListener('click', requestOnFirstGesture, { once: true, passive: true });
    }

    return () => {
      if (inertiaResetTimer !== null) {
        window.clearTimeout(inertiaResetTimer);
      }
      window.removeEventListener('touchend', requestOnFirstGesture);
      window.removeEventListener('click', requestOnFirstGesture);
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [disable3D, rawGyroX, rawGyroY, rawGyroRoll, rawInertiaX, rawInertiaY]);

  // Continuous physical motion sound synced to pointer, gyroscope, and phone inertia velocity
  useEffect(() => {
    if (disable3D || typeof window === 'undefined') return;

    const unlockAudio = () => {
      soundEngine.unlock();
    };

    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { once: true, passive: true });

    let prevX = smoothX.get();
    let prevY = smoothY.get();
    let rafId: number | null = null;

    const flushMotion = () => {
      rafId = null;
      const curX = smoothX.get();
      const curY = smoothY.get();
      const speed = Math.hypot(curX - prevX, curY - prevY);
      prevX = curX;
      prevY = curY;
      if (speed > 0.0035) {
        soundEngine.updatePhysicalMotion(speed, curX);
      }
    };

    const scheduleFlush = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flushMotion);
      }
    };

    const unsubX = smoothX.on('change', scheduleFlush);
    const unsubY = smoothY.on('change', scheduleFlush);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      unsubX();
      unsubY();
    };
  }, [disable3D, smoothX, smoothY]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (inviteCopyTimerRef.current !== null) {
        window.clearTimeout(inviteCopyTimerRef.current);
      }
      if (wheelDecayTimerRef.current !== null) {
        window.clearTimeout(wheelDecayTimerRef.current);
      }
      if (sealHoldTimerRef.current !== null) {
        window.clearTimeout(sealHoldTimerRef.current);
      }
    };
  }, []);

  // Mouse wheel & mobile touch swipe silky-smooth 60fps unfurl when scroll is closed
  useEffect(() => {
    if (isOpen || typeof window === 'undefined') return;

    const completeUnfurlOpen = () => {
      if (wheelDecayTimerRef.current !== null) {
        window.clearTimeout(wheelDecayTimerRef.current);
        wheelDecayTimerRef.current = null;
      }
      openedViaWheelRef.current = true;
      triggerHaptic(10);
      soundEngine.playThresholdSnap();
      rawWheelUnfurl.set(0);
      setIsWheelEngaged(false);
      lastWheelStep.current = 0;
      onOpen();
    };

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 0.5) return;
      if (
        (e.target instanceof Element && e.target.closest('[role="dialog"], [aria-modal="true"]')) ||
        document.querySelector('[role="dialog"][aria-modal="true"]') !== null
      ) {
        return;
      }
      e.preventDefault();
      soundEngine.unlock();

      const clampedDelta = Math.max(-85, Math.min(85, e.deltaY));
      const next = Math.max(0, Math.min(1, rawWheelUnfurl.get() + clampedDelta / 380));
      rawWheelUnfurl.set(next);
      setIsWheelEngaged(next > 0.03);

      const step = Math.floor(next * 10);
      if (step !== lastWheelStep.current && next > 0.04) {
        lastWheelStep.current = step;
        soundEngine.playWheelUnfurlStep(next);
      }
      soundEngine.updatePhysicalMotion(Math.min(0.08, Math.abs(clampedDelta) / 1100), 0);

      if (wheelDecayTimerRef.current !== null) {
        window.clearTimeout(wheelDecayTimerRef.current);
      }

      if (next >= 0.78) {
        completeUnfurlOpen();
        return;
      }

      wheelDecayTimerRef.current = window.setTimeout(() => {
        if (rawWheelUnfurl.get() > 0.16) {
          soundEngine.playTapDetent();
        }
        rawWheelUnfurl.set(0);
        setIsWheelEngaged(false);
        lastWheelStep.current = 0;
      }, 1100);
    };

    let touchState: {
      startX: number;
      startY: number;
      startTime: number;
      baseUnfurl: number;
      direction: -1 | 1 | 0;
      mode: 'pending' | 'unfurl' | 'ignore';
      completed: boolean;
    } | null = null;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        touchState = null;
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="dialog"], [aria-modal="true"], [data-scroll-pull-handle="true"], button, a, input, textarea, [role="button"], [role="tab"]',
        ) ||
        document.querySelector('[role="dialog"][aria-modal="true"]') !== null ||
        dragOriginY.current !== null
      ) {
        touchState = null;
        return;
      }
      if (wheelDecayTimerRef.current !== null) {
        window.clearTimeout(wheelDecayTimerRef.current);
        wheelDecayTimerRef.current = null;
      }
      const t = e.touches[0];
      touchState = {
        startX: t.clientX,
        startY: t.clientY,
        startTime: performance.now(),
        baseUnfurl: rawWheelUnfurl.get(),
        direction: 0,
        mode: 'pending',
        completed: false,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchState || touchState.completed || touchState.mode === 'ignore') return;
      if (e.touches.length !== 1 || dragOriginY.current !== null) {
        touchState = null;
        return;
      }
      const t = e.touches[0];
      const dx = t.clientX - touchState.startX;
      const dy = t.clientY - touchState.startY;

      if (touchState.mode === 'pending') {
        if (Math.hypot(dx, dy) < 14) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.25) {
          touchState.mode = 'ignore';
          return;
        }
        touchState.mode = 'unfurl';
        touchState.direction = dy < 0 ? -1 : 1;
        soundEngine.unlock();
      }

      e.preventDefault();
      const directionalDelta = dy * touchState.direction;
      const next = Math.max(0, Math.min(1, touchState.baseUnfurl + directionalDelta / 165));
      rawWheelUnfurl.set(next);
      setIsWheelEngaged(next > 0.03);

      const step = Math.floor(next * 10);
      if (step !== lastWheelStep.current && next > 0.04) {
        lastWheelStep.current = step;
        soundEngine.playWheelUnfurlStep(next);
      }
      soundEngine.updatePhysicalMotion(Math.min(0.08, Math.abs(dy) / 1400), dx / 400);

      if (next >= 0.78) {
        touchState.completed = true;
        completeUnfurlOpen();
      }
    };

    const handleTouchEnd = () => {
      const state = touchState;
      touchState = null;
      if (!state || state.completed || state.mode !== 'unfurl') return;

      const elapsed = performance.now() - state.startTime;
      const progress = rawWheelUnfurl.get();

      if (progress >= 0.42 || (progress >= 0.22 && elapsed < 260)) {
        completeUnfurlOpen();
        return;
      }

      if (progress > 0.14) {
        soundEngine.playTapDetent();
      }
      rawWheelUnfurl.set(0);
      setIsWheelEngaged(false);
      lastWheelStep.current = 0;
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      if (wheelDecayTimerRef.current !== null) {
        window.clearTimeout(wheelDecayTimerRef.current);
      }
    };
  }, [isOpen, onOpen, rawWheelUnfurl]);

  const startEdgeResize = (
    edge: 'left' | 'right' | 'bottom' | 'bottom-left' | 'bottom-right',
    e: ReactPointerEvent<HTMLElement>,
  ) => {
    if (!isOpen) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    e.preventDefault();
    e.stopPropagation();
    const bounds = getResizeBounds();
    const currentWidth = scrollFrameRef.current?.getBoundingClientRect().width ?? customWidthPx ?? 896;
    const baseWidth = Math.max(bounds.minWidth, Math.min(bounds.maxWidth, currentWidth / customScale));
    resizeStateRef.current = {
      edge,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: baseWidth,
      startScale: customScale,
      startExtend: customExtendPx,
      lastTickMetric: edge === 'bottom' ? customExtendPx : baseWidth,
      hitLimit: false,
    };
    setActiveResizeEdge(edge);
    setIsResizing(true);
    triggerHaptic(7);
    soundEngine.playTapDetent();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const moveEdgeResize = (e: ReactPointerEvent<HTMLElement>) => {
    const state = resizeStateRef.current;
    if (!state) return;
    e.stopPropagation();
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const bounds = getResizeBounds();
    const isLeft = state.edge === 'left' || state.edge === 'bottom-left';
    const isRight = state.edge === 'right' || state.edge === 'bottom-right';
    const isBottom = state.edge === 'bottom';
    const isCorner = state.edge === 'bottom-left' || state.edge === 'bottom-right';

    rawResizePullX.set(14 * Math.tanh(dx / 180));
    rawResizePullY.set(10 * Math.tanh(dy / 160));
    rawResizeTiltY.set(0);
    rawResizeTiltX.set(0);
    soundEngine.updatePhysicalMotion(Math.min(0.08, Math.hypot(dx, dy) / 2800), dx / 300);

    let atLimitNow = false;

    if (isLeft || isRight) {
      const signedDx = isLeft ? -dx : dx;
      const rawWidth = state.startWidth + signedDx * 1.85;
      if (rawWidth < bounds.minWidth || rawWidth > bounds.maxWidth) {
        atLimitNow = true;
      }
      const nextWidth = Math.round(rubberClamp(rawWidth, bounds.minWidth, bounds.maxWidth, 28));
      setCustomWidthPx(nextWidth);

      if (isCorner) {
        const rawScale = state.startScale + (signedDx + dy * 0.45) / 1450;
        if (rawScale < bounds.minScale || rawScale > bounds.maxScale) {
          atLimitNow = true;
        }
        const nextScale = Number(rubberClamp(rawScale, bounds.minScale, bounds.maxScale, 0.045).toFixed(3));
        setCustomScale(nextScale);

        const rawExtend = state.startExtend + dy * 0.65;
        if (rawExtend < bounds.minExtend || rawExtend > bounds.maxExtend) {
          atLimitNow = true;
        }
        setCustomExtendPx(Math.round(rubberClamp(rawExtend, bounds.minExtend, bounds.maxExtend, 22)));
      }

      if (Math.abs(nextWidth - state.lastTickMetric) >= 24) {
        state.lastTickMetric = nextWidth;
        soundEngine.playResizeTick(
          Math.max(0, Math.min(1, (nextWidth - bounds.minWidth) / Math.max(1, bounds.maxWidth - bounds.minWidth))),
        );
      }
    } else if (isBottom) {
      const rawExtend = state.startExtend + dy;
      if (rawExtend < bounds.minExtend || rawExtend > bounds.maxExtend) {
        atLimitNow = true;
      }
      const nextExtend = Math.round(rubberClamp(rawExtend, bounds.minExtend, bounds.maxExtend, 26));
      setCustomExtendPx(nextExtend);

      if (Math.abs(nextExtend - state.lastTickMetric) >= 22) {
        state.lastTickMetric = nextExtend;
        soundEngine.playResizeTick(Math.max(0, Math.min(1, nextExtend / bounds.maxExtend)));
      }
    }

    if (atLimitNow && !state.hitLimit) {
      state.hitLimit = true;
      triggerHaptic(12);
      soundEngine.playElasticLimit();
    } else if (!atLimitNow) {
      state.hitLimit = false;
    }
  };

  const endEdgeResize = (e: ReactPointerEvent<HTMLElement>) => {
    if (!resizeStateRef.current) return;
    e.stopPropagation();
    const bounds = getResizeBounds();
    resizeStateRef.current = null;
    setIsResizing(false);
    setActiveResizeEdge(null);

    rawResizePullX.set(0);
    rawResizePullY.set(0);
    rawResizeTiltX.set(0);
    rawResizeTiltY.set(0);

    setCustomWidthPx((prev) =>
      prev === null ? null : Math.round(Math.max(bounds.minWidth, Math.min(bounds.maxWidth, prev))),
    );
    setCustomScale((prev) =>
      Number(Math.max(bounds.minScale, Math.min(bounds.maxScale, prev)).toFixed(3)),
    );
    setCustomExtendPx((prev) =>
      Math.round(Math.max(bounds.minExtend, Math.min(bounds.maxExtend, prev))),
    );

    triggerHaptic(5);
    soundEngine.playDossierFold(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
  };

  const handleResetScrollSize = () => {
    soundEngine.playRuleStamp();
    triggerHaptic(7);
    rawResizePullX.set(0);
    rawResizePullY.set(0);
    rawResizeTiltX.set(0);
    rawResizeTiltY.set(0);
    setCustomWidthPx(null);
    setCustomScale(1);
    setCustomExtendPx(0);
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disable3D && !enableSpotlights) return;
    const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 800;

    const nx = (e.clientX / vw) * 2 - 1;
    const ny = (e.clientY / vh) * 2 - 1;
    rawPointerX.set(Math.max(-1, Math.min(1, nx)));
    rawPointerY.set(Math.max(-1, Math.min(1, ny)));

    if (isOpen && enableSpotlights && sheetRef.current) {
      const sheetRect = sheetRef.current.getBoundingClientRect();
      if (sheetRect.width > 0 && sheetRect.height > 0) {
        paperSpotX.set(Math.max(0, Math.min(sheetRect.width, e.clientX - sheetRect.left)));
        paperSpotY.set(Math.max(0, Math.min(sheetRect.height, e.clientY - sheetRect.top)));
      }
    }
  };

  const handleStagePointerLeave = () => {
    rawPointerX.set(0);
    rawPointerY.set(0);
    setIsPressed(false);
  };

  const handleStagePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    setIsPressed(false);
    if (e.pointerType !== 'mouse') {
      rawPointerX.set(0);
      rawPointerY.set(0);
    }
  };

  const handlePullPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    dragOriginY.current = e.clientY;
    dragDidMove.current = false;
    dragCapturedRef.current = false;
    lastPullStep.current = 0;
    pullReadyRef.current = false;
    setIsPullReady(false);
    setIsPressed(true);
    triggerHaptic(5);
    soundEngine.playTapDetent();
  };

  const handlePullPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragOriginY.current === null) return;
    const delta = e.clientY - dragOriginY.current;
    if (Math.abs(delta) > 12) {
      dragDidMove.current = true;
      if (!dragCapturedRef.current) {
        dragCapturedRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
        }
      }
    }
    const step = Math.trunc(delta / 16);
    if (step !== lastPullStep.current && Math.abs(delta) > 10) {
      lastPullStep.current = step;
      soundEngine.playPullTick(Math.min(1, Math.abs(delta) / 56));
    }
    const thresholdReached = !isOpen ? Math.abs(delta) >= 44 : delta <= -44;
    if (thresholdReached !== pullReadyRef.current) {
      pullReadyRef.current = thresholdReached;
      setIsPullReady(thresholdReached);
      if (thresholdReached) {
        triggerHaptic(8);
        soundEngine.playThresholdSnap();
      }
    }
    if (!isOpen) {
      if (delta < 0) {
        const upUnfurl = Math.min(1, -delta / 135);
        rawPullY.set(Math.max(-10, delta * 0.15));
        rawWheelUnfurl.set(upUnfurl);
        setIsWheelEngaged(upUnfurl > 0.03);
      } else {
        rawWheelUnfurl.set(0);
        setIsWheelEngaged(false);
        rawPullY.set(Math.min(90, delta * 0.65));
      }
    } else {
      rawPullY.set(Math.max(-90, Math.min(14, delta * 0.55)));
    }
  };

  const handlePullPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragOriginY.current === null) return;
    const delta = e.clientY - dragOriginY.current;
    const wasTap = Math.abs(delta) <= 12;
    dragOriginY.current = null;
    if (wasTap) {
      dragDidMove.current = false;
    }
    dragCapturedRef.current = false;
    pullReadyRef.current = false;
    setIsPullReady(false);
    setIsPressed(false);
    rawPullY.set(0);
    rawWheelUnfurl.set(0);
    setIsWheelEngaged(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }

    if (!isOpen && (delta >= 44 || delta <= -44)) {
      if (delta <= -44) {
        openedViaWheelRef.current = true;
      }
      onOpen();
    } else if (isOpen && delta <= -44) {
      onClose();
    }
  };

  const handlePullPointerCancel = (e: ReactPointerEvent<HTMLElement>) => {
    dragOriginY.current = null;
    dragDidMove.current = false;
    dragCapturedRef.current = false;
    pullReadyRef.current = false;
    setIsPullReady(false);
    setIsPressed(false);
    rawPullY.set(0);
    rawWheelUnfurl.set(0);
    setIsWheelEngaged(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
  };

  const handleRodClick = () => {
    if (dragDidMove.current) {
      dragDidMove.current = false;
      return;
    }
    if (isOpen) {
      onClose();
    } else {
      onOpen();
    }
  };

  const handleRibbonPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isOpen) return;
    e.stopPropagation();
    ribbonOriginY.current = e.clientY;
    ribbonDidDragRef.current = false;
    lastRibbonStep.current = 0;
    triggerHaptic(5);
    soundEngine.playRibbonPull(0.35);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handleRibbonPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (ribbonOriginY.current === null || isOpen) return;
    e.stopPropagation();
    const rawDelta = e.clientY - ribbonOriginY.current;
    if (Math.abs(rawDelta) > 8) {
      ribbonDidDragRef.current = true;
    }
    const dy = Math.max(0, Math.min(64, rawDelta));
    rawRibbonDragY.set(dy);
    const step = Math.floor(dy / 14);
    if (step !== lastRibbonStep.current && dy > 8) {
      lastRibbonStep.current = step;
      soundEngine.playRibbonPull(Math.min(1, dy / 48));
    }
  };

  const handleRibbonPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (ribbonOriginY.current === null) return;
    e.stopPropagation();
    const dy = e.clientY - ribbonOriginY.current;
    ribbonOriginY.current = null;
    rawRibbonDragY.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
    if (!isOpen && dy >= 28) {
      triggerHaptic(10);
      soundEngine.playThresholdSnap();
      onOpen();
    }
  };

  const nextChapterTab: ScrollSectionTab =
    activeTab === 'roster'
      ? 'active'
      : activeTab === 'active'
        ? 'chronicle'
        : activeTab === 'chronicle'
          ? 'hall'
          : activeTab === 'hall'
            ? 'games'
            : activeTab === 'games'
              ? 'rules'
              : activeTab === 'rules' && isAdmin
                ? 'mod'
                : 'roster';

  const nextChapterLabel =
    nextChapterTab === 'roster'
      ? copy.tabRoster
      : nextChapterTab === 'active'
        ? copy.tabTopActive
        : nextChapterTab === 'chronicle'
          ? copy.tabChronicle
          : nextChapterTab === 'hall'
            ? copy.tabCommunityHall
            : nextChapterTab === 'games'
              ? copy.tabGamesMenu
              : nextChapterTab === 'mod'
                ? copy.tabModeration
                : copy.tabRules;

  const handleAdvanceChapter = () => {
    const next = nextChapterTab;
    setChapterDir(1);
    setActiveTab(next);
    triggerHaptic(10);
    soundEngine.playParchmentFlip(true);
    if (next === 'rules') {
      soundEngine.playRuleStamp();
    }
  };

  const handleCornerPointerEnter = () => {
    if (!isOpen || cornerOriginRef.current || prefersReducedMotion) return;
    rawCornerPeel.set(0.24);
  };

  const handleCornerPointerLeave = () => {
    if (cornerOriginRef.current) return;
    rawCornerPeel.set(0);
  };

  const handleCornerPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isOpen || e.button !== 0) return;
    e.stopPropagation();
    soundEngine.unlock();
    cornerOriginRef.current = { x: e.clientX, y: e.clientY };
    cornerDidDragRef.current = false;
    cornerReadyRef.current = false;
    lastCornerStepRef.current = 0;
    setIsPeelingCorner(true);
    setIsCornerReady(false);
    rawCornerPeel.set(0.26);
    triggerHaptic(5);
    soundEngine.playCornerRustle(0.2);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handleCornerPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!cornerOriginRef.current || !isOpen) return;
    e.stopPropagation();
    const dx = isRtl
      ? e.clientX - cornerOriginRef.current.x
      : cornerOriginRef.current.x - e.clientX;
    const dy = e.clientY - cornerOriginRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      cornerDidDragRef.current = true;
    }
    const diagonalPull = Math.max(0, dx * 0.68 + dy * 0.68);
    const progress = Math.max(0.22, Math.min(1, 0.22 + diagonalPull / 74));
    rawCornerPeel.set(progress);

    const step = Math.floor(progress * 8);
    if (step !== lastCornerStepRef.current) {
      lastCornerStepRef.current = step;
      soundEngine.playCornerRustle(progress);
    }

    const ready = progress >= 0.62;
    if (ready !== cornerReadyRef.current) {
      cornerReadyRef.current = ready;
      setIsCornerReady(ready);
      if (ready) {
        triggerHaptic(11);
        soundEngine.playThresholdSnap();
      }
    }
  };

  const handleCornerPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!cornerOriginRef.current) return;
    e.stopPropagation();
    const shouldTurnPage = cornerReadyRef.current || !cornerDidDragRef.current;
    cornerOriginRef.current = null;
    cornerReadyRef.current = false;
    setIsPeelingCorner(false);
    setIsCornerReady(false);
    rawCornerPeel.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
    if (shouldTurnPage) {
      handleAdvanceChapter();
    } else {
      soundEngine.playTapDetent();
    }
  };

  const handleCornerPointerCancel = (e: ReactPointerEvent<HTMLButtonElement>) => {
    cornerOriginRef.current = null;
    cornerReadyRef.current = false;
    setIsPeelingCorner(false);
    setIsCornerReady(false);
    rawCornerPeel.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
  };

  const handleStampSeal = () => {
    triggerHaptic(18);
    soundEngine.playWaxSealPress();
    setSealPulseCycle((n) => n + 1);
    setSealStamps((prev) => {
      const next = prev + 1;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('mafia-seal-stamps', String(next));
      }
      return next;
    });
  };

  const handleSealPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    soundEngine.unlock();
    sealChargeActiveRef.current = true;
    sealHandledPointerRef.current = false;
    setIsChargingSeal(true);
    triggerHaptic(6);
    soundEngine.playSealCharge();
    if (sealHoldTimerRef.current !== null) {
      window.clearTimeout(sealHoldTimerRef.current);
    }
    sealHoldTimerRef.current = window.setTimeout(() => {
      if (sealChargeActiveRef.current) {
        triggerHaptic(12);
      }
    }, 360);
  };

  const handleSealPointerUp = () => {
    if (!sealChargeActiveRef.current) return;
    sealChargeActiveRef.current = false;
    sealHandledPointerRef.current = true;
    setIsChargingSeal(false);
    if (sealHoldTimerRef.current !== null) {
      window.clearTimeout(sealHoldTimerRef.current);
      sealHoldTimerRef.current = null;
    }
    window.requestAnimationFrame(() => {
      sealHandledPointerRef.current = false;
    });
    handleStampSeal();
  };

  const handleSealPointerCancel = () => {
    if (!sealChargeActiveRef.current) return;
    sealChargeActiveRef.current = false;
    setIsChargingSeal(false);
    if (sealHoldTimerRef.current !== null) {
      window.clearTimeout(sealHoldTimerRef.current);
      sealHoldTimerRef.current = null;
    }
  };

  const handleSealClick = () => {
    if (sealHandledPointerRef.current) {
      sealHandledPointerRef.current = false;
      return;
    }
    handleStampSeal();
  };

  const handleBookmarkAction = () => {
    if (!savedBookmark) {
      const y = typeof window !== 'undefined' ? window.scrollY : 0;
      setSavedBookmark({ y, tab: activeTab });
      triggerHaptic(9);
      soundEngine.playBookmarkPin(true);
      return;
    }

    const curY = typeof window !== 'undefined' ? window.scrollY : 0;
    const isAtPinnedSpot = activeTab === savedBookmark.tab && Math.abs(curY - savedBookmark.y) <= 44;
    if (isAtPinnedSpot) {
      setSavedBookmark(null);
      triggerHaptic(6);
      soundEngine.playTapDetent();
      return;
    }

    if (activeTab !== savedBookmark.tab) {
      setActiveTab(savedBookmark.tab);
      soundEngine.playParchmentFlip(true);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: savedBookmark.y, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
    triggerHaptic(9);
    soundEngine.playBookmarkPin(false);
  };

  const handleBookmarkPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    soundEngine.unlock();
    bookmarkOriginYRef.current = e.clientY;
    bookmarkDidDragRef.current = false;
    lastBookmarkStepRef.current = 0;
    triggerHaptic(4);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handleBookmarkPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (bookmarkOriginYRef.current === null) return;
    e.stopPropagation();
    const rawDelta = e.clientY - bookmarkOriginYRef.current;
    if (Math.abs(rawDelta) > 6) {
      bookmarkDidDragRef.current = true;
    }
    const pull = Math.max(0, Math.min(36, rawDelta));
    rawBookmarkPull.set(pull);
    const step = Math.floor(pull / 12);
    if (step !== lastBookmarkStepRef.current && pull > 6) {
      lastBookmarkStepRef.current = step;
      soundEngine.playRibbonPull(Math.min(1, pull / 32));
    }
  };

  const handleBookmarkPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (bookmarkOriginYRef.current === null) return;
    e.stopPropagation();
    const dy = e.clientY - bookmarkOriginYRef.current;
    const wasTap = !bookmarkDidDragRef.current;
    bookmarkOriginYRef.current = null;
    rawBookmarkPull.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
    if (wasTap || dy >= 14) {
      handleBookmarkAction();
    } else {
      soundEngine.playTapDetent();
    }
  };

  const handleBookmarkPointerCancel = (e: ReactPointerEvent<HTMLButtonElement>) => {
    bookmarkOriginYRef.current = null;
    rawBookmarkPull.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
  };

  const handlePlumbPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isOpen || e.button !== 0) return;
    e.stopPropagation();
    soundEngine.unlock();
    plumbOriginRef.current = { x: e.clientX, y: e.clientY };
    plumbDidDragRef.current = false;
    plumbReadyRef.current = false;
    lastPlumbStepRef.current = 0;
    setIsPlumbReady(false);
    triggerHaptic(5);
    soundEngine.playCordPluck(0.25);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handlePlumbPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!plumbOriginRef.current || !isOpen) return;
    e.stopPropagation();
    const dx = Math.max(-28, Math.min(28, e.clientX - plumbOriginRef.current.x));
    const dy = Math.max(0, Math.min(46, e.clientY - plumbOriginRef.current.y));
    if (Math.hypot(dx, dy) > 6) {
      plumbDidDragRef.current = true;
    }
    rawPlumbPullX.set(dx);
    rawPlumbPullY.set(dy);
    const step = Math.floor(dy / 14);
    if (step !== lastPlumbStepRef.current && dy > 6) {
      lastPlumbStepRef.current = step;
      soundEngine.playCordPluck(Math.min(1, dy / 42));
    }
    const ready = dy >= 30;
    if (ready !== plumbReadyRef.current) {
      plumbReadyRef.current = ready;
      setIsPlumbReady(ready);
      if (ready) {
        triggerHaptic(11);
        soundEngine.playThresholdSnap();
      }
    }
  };

  const handlePlumbPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!plumbOriginRef.current) return;
    e.stopPropagation();
    const shouldClose = plumbReadyRef.current;
    const releaseOffsetX = rawPlumbPullX.get();
    plumbOriginRef.current = null;
    plumbReadyRef.current = false;
    setIsPlumbReady(false);
    rawPlumbPullY.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
    if (shouldClose) {
      rawPlumbPullX.set(0);
      onClose();
    } else if (!plumbDidDragRef.current) {
      rawPlumbPullY.set(16);
      rawPlumbPullX.set(22);
      window.setTimeout(() => {
        rawPlumbPullY.set(0);
        rawPlumbPullX.set(0);
      }, 95);
      soundEngine.playCordPluck(0.45);
      soundEngine.playPendulumSwing(0.75, 0.35);
      triggerHaptic(5);
    } else {
      const kick = Math.abs(releaseOffsetX) < 8 ? 18 : releaseOffsetX * 1.1;
      rawPlumbPullX.set(kick);
      window.setTimeout(() => rawPlumbPullX.set(0), 35);
      soundEngine.playCordPluck(0.6);
      soundEngine.playPendulumSwing(Math.min(1, Math.abs(kick) / 28), 0.35);
    }
  };

  const handlePlumbPointerCancel = (e: ReactPointerEvent<HTMLButtonElement>) => {
    plumbOriginRef.current = null;
    plumbReadyRef.current = false;
    setIsPlumbReady(false);
    rawPlumbPullX.set(0);
    rawPlumbPullY.set(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }
  };

  const handleCopyUsername = async (member: { id: string; username: string }) => {
    const username = member.username;
    let copied = false;

    try {
      await navigator.clipboard.writeText(username);
      copied = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = username;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        copied = document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (copied) {
      triggerHaptic(10);
      soundEngine.playCopyChime();
      setCopiedId(member.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
      }, 1600);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if ((e.key === '/' && !isTyping) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        if (searchInputRef.current) {
          e.preventDefault();
          soundEngine.playTapDetent();
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
        return;
      }

      if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (e.key === '?') {
          e.preventDefault();
          setIsDeskGuideOpen((prev) => {
            const next = !prev;
            soundEngine.playDrawerShift(next);
            return next;
          });
          return;
        }
        if (lower === 'f' && activeTab === 'roster' && filteredMembers.length > 1) {
          e.preventDefault();
          triggerDrawMember();
          return;
        }
        if (lower === 'l') {
          e.preventDefault();
          setIsLoupeActive((prev) => {
            const next = !prev;
            triggerHaptic(5);
            soundEngine.playLoupeToggle(next);
            return next;
          });
          return;
        }
        if (
          lower === '1' ||
          lower === '2' ||
          lower === '3' ||
          lower === '4' ||
          lower === '5' ||
          lower === '6' ||
          (isAdmin && lower === '7')
        ) {
          e.preventDefault();
          const tabs: ScrollSectionTab[] = isAdmin
            ? ['roster', 'active', 'chronicle', 'hall', 'games', 'rules', 'mod']
            : ['roster', 'active', 'chronicle', 'hall', 'games', 'rules'];
          const nextIdx = Number(lower) - 1;
          const prevIdx = tabs.indexOf(activeTab);
          const nextTab = tabs[nextIdx];
          if (nextTab && nextTab !== activeTab) {
            setChapterDir(nextIdx >= prevIdx ? 1 : -1);
            setActiveTab(nextTab);
            triggerHaptic(5);
            soundEngine.playParchmentFlip(nextIdx >= prevIdx);
            if (nextTab === 'rules') soundEngine.playRuleStamp();
          }
          return;
        }
      }

      if (e.key === 'Escape') {
        if (credentialMember || isDeskGuideOpen) {
          return;
        }
        if (isLoupeActive) {
          e.preventDefault();
          soundEngine.playLoupeToggle(false);
          setIsLoupeActive(false);
          return;
        }
        if (searchQuery && document.activeElement === searchInputRef.current) {
          e.preventDefault();
          soundEngine.playTapDetent();
          setSearchQuery('');
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, searchQuery, activeTab, isLoupeActive, credentialMember, isDeskGuideOpen, isAdmin]);

  const distinctRoles = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const m of members) {
      const role = m.primaryRole?.trim();
      if (role && !seen.has(role)) {
        seen.add(role);
        list.push(role);
      }
    }
    return list.slice(0, 6);
  }, [members]);

  const roleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of members) {
      const role = m.primaryRole?.trim();
      if (role) {
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
    }
    return counts;
  }, [members]);

  const presenceCensus = useMemo(() => {
    let voice = 0;
    let onlineOnly = 0;
    for (const m of members) {
      if (m.inVoice) {
        voice += 1;
      } else if (m.status && m.status !== 'offline' && m.status !== 'unknown') {
        onlineOnly += 1;
      }
    }
    const total = Math.max(1, members.length);
    const offline = Math.max(0, members.length - voice - onlineOnly);
    return {
      total: members.length,
      voice,
      onlineOnly,
      onlineTotal: voice + onlineOnly,
      offline,
      voicePct: (voice / total) * 100,
      onlinePct: (onlineOnly / total) * 100,
      offlinePct: (offline / total) * 100,
    };
  }, [members]);

  const pinnedMembers = useMemo(() => {
    if (pinnedIds.length === 0) return [];
    const set = new Set(pinnedIds);
    return members.filter((m) => set.has(m.id));
  }, [members, pinnedIds]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pinnedSet = pinnedOnly ? new Set(pinnedIds) : null;
    const list = members.filter((m) => {
      if (pinnedSet && !pinnedSet.has(m.id)) {
        return false;
      }
      if (selectedRole !== 'ALL' && m.primaryRole !== selectedRole) {
        return false;
      }
      if (presenceFilter === 'voice' && !m.inVoice) {
        return false;
      }
      if (
        presenceFilter === 'online' &&
        !m.inVoice &&
        (!m.status || m.status === 'offline' || m.status === 'unknown')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.primaryRole.toLowerCase().includes(q) ||
        m.roles.some((r) => r.toLowerCase().includes(q))
      );
    });

    if (rosterSort === 'rank') {
      return list;
    }

    return [...list].sort((a, b) => {
      if (rosterSort === 'voice') {
        if (Boolean(a.inVoice) !== Boolean(b.inVoice)) {
          return a.inVoice ? -1 : 1;
        }
        const bVoice = b.voiceMinutesTotal ?? b.voiceMinutesMonth ?? b.voiceMinutesWeek ?? b.voiceMinutesToday ?? 0;
        const aVoice = a.voiceMinutesTotal ?? a.voiceMinutesMonth ?? a.voiceMinutesWeek ?? a.voiceMinutesToday ?? 0;
        if (bVoice !== aVoice) return bVoice - aVoice;
      } else if (rosterSort === 'active') {
        const bScore =
          (b.messagesWeek ?? b.messagesToday ?? 0) +
          (b.voiceMinutesWeek ?? b.voiceMinutesToday ?? 0) * 1.5 +
          (b.inVoice ? 5 : 0);
        const aScore =
          (a.messagesWeek ?? a.messagesToday ?? 0) +
          (a.voiceMinutesWeek ?? a.voiceMinutesToday ?? 0) * 1.5 +
          (a.inVoice ? 5 : 0);
        if (bScore !== aScore) return bScore - aScore;

        const bAll = (b.messagesTotal ?? 0) + (b.voiceMinutesTotal ?? 0) * 1.5;
        const aAll = (a.messagesTotal ?? 0) + (a.voiceMinutesTotal ?? 0) * 1.5;
        if (bAll !== aAll) return bAll - aAll;
      }
      return a.rankOrder - b.rankOrder;
    });
  }, [members, searchQuery, selectedRole, presenceFilter, pinnedOnly, pinnedIds, rosterSort]);

  const hierarchyTiers = useMemo(() => {
    const groups = new Map<string, { role: string; minRank: number; members: SyndicateMember[] }>();
    for (const m of filteredMembers) {
      const role = m.primaryRole?.trim() || 'Associate';
      const existing = groups.get(role);
      if (existing) {
        existing.members.push(m);
        if (m.rankOrder < existing.minRank) existing.minRank = m.rankOrder;
      } else {
        groups.set(role, { role, minRank: m.rankOrder, members: [m] });
      }
    }
    return Array.from(groups.values()).sort((a, b) => a.minRank - b.minRank);
  }, [filteredMembers]);

  const syncLabel = useMemo(() => {
    void timeTick;
    return formatSyncTime(syncedAt, lang);
  }, [syncedAt, lang, timeTick]);

  const handleToggleExpand = (memberId: string) => {
    const opening = expandedId !== memberId;
    soundEngine.playDossierFold(opening);
    triggerHaptic(5);
    setExpandedId(opening ? memberId : null);
  };

  const triggerDrawMember = () => {
    if (isDrawingMember || filteredMembers.length < 2) return;
    drawTimersRef.current.forEach((id) => window.clearTimeout(id));
    drawTimersRef.current = [];

    const pool = filteredMembers.filter((m) => m.id !== expandedId);
    const source = pool.length > 0 ? pool : filteredMembers;
    const winner = source[Math.floor(Math.random() * source.length)];
    if (!winner) return;

    const finalizePick = () => {
      setIsDrawingMember(false);
      triggerHaptic(12);
      soundEngine.playCardDraw();
      if (rosterView === 'hierarchy') {
        setCollapsedTiers((prev) => ({
          ...prev,
          [winner.primaryRole?.trim() || 'Associate']: false,
        }));
      }
      setExpandedId(winner.id);
      setSpotlightId(winner.id);
      const scrollTimer = window.setTimeout(() => {
        document
          .getElementById(`roster-member-${winner.id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 85);
      const clearTimer = window.setTimeout(() => {
        setSpotlightId((cur) => (cur === winner.id ? null : cur));
      }, 2000);
      drawTimersRef.current.push(scrollTimer, clearTimer);
    };

    if (prefersReducedMotion || features.tier === 'low') {
      finalizePick();
      return;
    }

    setIsDrawingMember(true);
    triggerHaptic(6);

    const stepCandidates: SyndicateMember[] = [];
    for (let i = 0; i < 5; i += 1) {
      const cand =
        filteredMembers[Math.floor(Math.random() * filteredMembers.length)] ?? winner;
      stepCandidates.push(cand);
    }
    const scheduleMs = [45, 110, 195, 305, 440, 610];

    scheduleMs.forEach((delay, idx) => {
      const timer = window.setTimeout(() => {
        if (idx < stepCandidates.length) {
          const candidate = stepCandidates[idx];
          setSpotlightId(candidate.id);
          soundEngine.playRouletteTick(idx / stepCandidates.length);
          triggerHaptic(4);
        } else {
          finalizePick();
        }
      }, delay);
      drawTimersRef.current.push(timer);
    });
  };

  const handleCopyInvite = async () => {
    const url = 'https://discord.gg/zFkbjJKj4';
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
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
      triggerHaptic(8);
      soundEngine.playCopyChime();
      setCopiedInvite(true);
      if (inviteCopyTimerRef.current !== null) {
        window.clearTimeout(inviteCopyTimerRef.current);
      }
      inviteCopyTimerRef.current = window.setTimeout(() => {
        setCopiedInvite(false);
      }, 1600);
    }
  };

  const headerCountText =
    members.length > 0
      ? copy.membersLabel(members.length, inviteOnlineCount)
      : inviteMemberCount != null
        ? copy.serverMembersBadge(inviteMemberCount, inviteOnlineCount ?? null)
        : copy.membersLabel(0);

  const effectiveOpenWidth = customWidthPx ?? 896;
  const isCustomSized =
    customWidthPx !== null || Math.abs(customScale - 1) > 0.015 || customExtendPx > 0;

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      onPointerUp={handleStagePointerEnd}
      onPointerCancel={handleStagePointerEnd}
      className={`${!isOpen && !disable3D ? 'perspective-stage ' : ''}relative flex w-full flex-col items-center px-1.5 pb-16 sm:px-6 sm:pb-16 ${
        isOpen
          ? 'min-h-screen justify-start pt-2 md:pt-24'
          : 'min-h-[calc(100dvh-7.5rem)] justify-center pt-2 md:min-h-screen md:pt-20'
      }`}
    >
      <ArchivalLoupe active={isLoupeActive && isOpen} targetRef={sheetRef} />
      {enableSpotlights && (
        <>
          <motion.div
            aria-hidden="true"
            style={{ backgroundImage: stageLightSpotBg }}
            className="pointer-events-none fixed inset-0 z-0 opacity-90 dark:hidden"
          />
          <motion.div
            aria-hidden="true"
            style={{ backgroundImage: stageSpotlightBg }}
            className="pointer-events-none fixed inset-0 z-0 hidden opacity-65 dark:block"
          />
        </>
      )}
      {isOpen && activeTab === 'roster' && filteredMembers.length > 4 && !prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothReadProgress }}
          className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-neutral-950/75 dark:bg-white/75"
        />
      )}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        style={disable3D ? undefined : { x: outerFrameX, y: outerFrameY }}
        className="pointer-events-none fixed inset-2.5 border border-neutral-900/[0.11] dark:border-white/[0.065] sm:inset-10"
      >
        <span className="absolute -top-px -left-px h-3 w-3 border-t border-l border-neutral-900/40 dark:border-white/25" />
        <span className="absolute -top-px -right-px h-3 w-3 border-t border-r border-neutral-900/40 dark:border-white/25" />
        <span className="absolute -bottom-px -left-px h-3 w-3 border-b border-l border-neutral-900/40 dark:border-white/25" />
        <span className="absolute -right-px -bottom-px h-3 w-3 border-r border-b border-neutral-900/40 dark:border-white/25" />
      </motion.div>
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.99 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.85, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        style={disable3D ? undefined : { x: innerFrameX, y: innerFrameY }}
        className="pointer-events-none fixed hidden border border-neutral-900/[0.055] dark:border-white/[0.032] sm:inset-12 sm:block"
      />

      <AnimatePresence initial={false}>
        {!isOpen && (
          <motion.span
            key="closed-kicker"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.36, delay: 0.25 } }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.16 } }}
            style={{ x: captionX }}
            className="mb-5 text-[11px] font-medium tracking-[0.2em] text-neutral-600 uppercase dark:text-neutral-400 sm:mb-8 sm:text-xs sm:tracking-[0.26em]"
          >
            {copy.subtitle}
          </motion.span>
        )}
      </AnimatePresence>

      <motion.div
        ref={scrollFrameRef}
        initial={{ opacity: 0, y: 22, scale: 0.96 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: isOpen ? (isPressed ? customScale * 0.996 : customScale) : isPressed ? 0.988 : 1,
          maxWidth: isOpen ? effectiveOpenWidth : 576,
        }}
        transition={{
          opacity: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
          y: { duration: 0.48, ease: [0.16, 1, 0.3, 1] },
          scale: isResizing
            ? { duration: 0.08, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
          maxWidth: isResizing
            ? { duration: 0.08, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
        }}
        style={
          disable3D
            ? { transformOrigin: 'top center' }
            : {
                rotateX,
                rotateY,
                rotateZ: rollZ,
                x: floatX,
                y: floatY,
                transformOrigin: 'top center',
                boxShadow: isOpen ? undefined : dynamicShadow,
              }
        }
        className="relative w-full"
      >
        <motion.button
          type="button"
          data-scroll-pull-handle="true"
          onClick={handleRodClick}
          onPointerDown={handlePullPointerDown}
          onPointerMove={handlePullPointerMove}
          onPointerUp={handlePullPointerUp}
          onPointerCancel={handlePullPointerCancel}
          whileHover={{ scale: 1.008 }}
          whileTap={{ scale: 0.992 }}
          transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          aria-label={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          title={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          style={{ touchAction: 'manipulation' }}
          className="group relative z-20 flex w-full cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          <ScrollFinial
            side="left"
            isResizable={isOpen}
            isActive={activeResizeEdge === 'left'}
            resizeTitle={copy.resizeHint}
            onResizePointerDown={(e) => startEdgeResize('left', e)}
            onResizePointerMove={moveEdgeResize}
            onResizePointerUp={endEdgeResize}
            onDoubleClickReset={handleResetScrollSize}
          />
          <div className="scroll-rod-top relative h-10 flex-1 overflow-hidden border-y border-neutral-400 shadow-[0_8px_22px_rgba(0,0,0,0.18)] transition-all duration-200 group-hover:brightness-105 dark:border-neutral-700 dark:shadow-[0_10px_28px_rgba(0,0,0,0.8)] sm:h-11">
            {!prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                style={{
                  y: rodTurnY,
                  backgroundImage:
                    'repeating-linear-gradient(180deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 2px, transparent 2px, transparent 12px)',
                }}
                className="pointer-events-none absolute -inset-y-6 inset-x-0 opacity-65 dark:opacity-45"
              />
            )}
            <motion.span
              key={isOpen ? `top-glint-open-${openCycle}` : 'top-glint-closed'}
              aria-hidden="true"
              initial={{ y: isOpen ? '-120%' : '120%', opacity: 0 }}
              animate={{
                y: isOpen ? ['-120%', '120%'] : ['120%', '-120%'],
                opacity: [0, 0.55, 0],
              }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-x-0 h-3 bg-gradient-to-b from-transparent via-white/60 to-transparent dark:via-white/35"
            />
            {enableSpotlights && (
              <motion.span
                aria-hidden="true"
                style={{ backgroundImage: rodSheenBg }}
                className="pointer-events-none absolute inset-0 opacity-75"
              />
            )}
          </div>
          <ScrollFinial
            side="right"
            isResizable={isOpen}
            isActive={activeResizeEdge === 'right'}
            resizeTitle={copy.resizeHint}
            onResizePointerDown={(e) => startEdgeResize('right', e)}
            onResizePointerMove={moveEdgeResize}
            onResizePointerUp={endEdgeResize}
            onDoubleClickReset={handleResetScrollSize}
          />
        </motion.button>

        <div className="pointer-events-none absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
          <AnimatePresence>
            {!isOpen && (
              <motion.div
                key="wax-seal-clasp"
                initial={{ opacity: 0, scale: 0.84 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  rotateZ: 0,
                  transition: { duration: 0.48, delay: 0.58, ease: [0.22, 1, 0.36, 1] },
                }}
                exit={{
                  opacity: 0,
                  scale: 1.22,
                  rotateZ: -8,
                  transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
                }}
                style={{ pointerEvents: isOpen ? 'none' : 'auto' }}
              >
                <motion.div
                  style={{
                    y: sealPullY,
                    scale: sealWheelScale,
                    opacity: sealWheelOpacity,
                    rotateZ: sealWheelRotate,
                  }}
                >
                  <motion.button
                    type="button"
                    data-scroll-pull-handle="true"
                    onClick={handleRodClick}
                    onPointerDown={handlePullPointerDown}
                    onPointerMove={handlePullPointerMove}
                    onPointerUp={handlePullPointerUp}
                    onPointerCancel={handlePullPointerCancel}
                    whileHover={disable3D ? undefined : { scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                    aria-label={copy.clickToOpen}
                    style={{ touchAction: 'manipulation' }}
                    className="group relative flex cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                  >
                    {/* Interactive weighted silk bookmark ribbon behind and below the wax seal */}
                    <motion.div
                      aria-hidden="false"
                      animate={
                        !enableLoops || isOpen
                          ? { rotateZ: 0 }
                          : { rotateZ: [-0.95, 0.95, -0.95] }
                      }
                      transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute flex origin-top items-start justify-center"
                    >
                      <motion.div
                        onPointerDown={handleRibbonPointerDown}
                        onPointerMove={handleRibbonPointerMove}
                        onPointerUp={handleRibbonPointerUp}
                        onPointerCancel={handleRibbonPointerUp}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (ribbonDidDragRef.current) {
                            ribbonDidDragRef.current = false;
                            return;
                          }
                          onOpen();
                        }}
                        title={copy.ribbonPullHint}
                        style={{
                          rotateZ: ribbonTilt,
                          scaleX: ribbonPartScaleX,
                          scaleY: ribbonScaleY,
                          touchAction: 'none',
                        }}
                        className="pointer-events-auto h-32 w-14 origin-top cursor-grab border-x border-neutral-950/35 bg-gradient-to-r from-neutral-950 via-neutral-800 to-neutral-950 shadow-[0_12px_28px_rgba(12,12,10,0.3)] [clip-path:polygon(0%_0%,100%_0%,100%_94%,50%_87%,0%_94%)] active:cursor-grabbing dark:border-white/15 dark:shadow-[0_0_26px_rgba(0,0,0,0.55)] sm:h-36 sm:w-16"
                      />
                    </motion.div>
                    <div className="relative overflow-hidden rounded-full border border-neutral-900 bg-black p-1 shadow-[0_14px_34px_rgba(12,12,10,0.34)] ring-1 ring-neutral-950/15 transition-all duration-200 group-hover:shadow-[0_18px_46px_rgba(12,12,10,0.48)] group-hover:ring-neutral-950/45 dark:border-neutral-500 dark:ring-white/25 dark:shadow-[0_14px_42px_rgba(0,0,0,0.92)] dark:group-hover:ring-white/80">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-1.5 z-10 rounded-full border border-white/25 transition-colors duration-200 group-hover:border-white/45"
                      />
                      <img
                        src={fedoraSeal}
                        alt={copy.title}
                        referrerPolicy="no-referrer"
                        className="h-20 w-20 rounded-full object-cover grayscale contrast-125 transition-transform duration-200 group-hover:scale-105 sm:h-24 sm:w-24"
                      />
                      {enableSpotlights && (
                        <motion.span
                          aria-hidden="true"
                          style={{ backgroundImage: sealSheenBg }}
                          className="pointer-events-none absolute inset-0 rounded-full"
                        />
                      )}
                    </div>
                  </motion.button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isOpen && !prefersReducedMotion && features.tier !== 'low' && (
          <>
            <motion.span
              key={`wax-seal-release-ring-${openCycle}`}
              aria-hidden="true"
              initial={{ scale: 0.48, opacity: 0.65 }}
              animate={{ scale: 2.45, opacity: 0 }}
              transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute top-5 left-1/2 z-30 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-neutral-950/40 dark:border-white/45"
            />
            <motion.span
              key={`wax-seal-release-echo-${openCycle}`}
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0.38 }}
              animate={{ scale: 3.1, opacity: 0 }}
              transition={{ duration: 0.95, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute top-5 left-1/2 z-30 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-neutral-950/20 dark:border-white/20"
            />
          </>
        )}

        <motion.div
          initial={false}
          animate={
            isOpen
              ? {
                  opacity: 0,
                  transition: {
                    duration: openedViaWheelRef.current ? 0.16 : 0.34,
                    delay: openedViaWheelRef.current ? 0 : 0.08,
                  },
                }
              : { opacity: 1, transition: { duration: 0.45, delay: 0.45 } }
          }
          style={{ height: closedCoreHeight }}
          className="closed-roll-core relative mx-4 flex flex-col items-center justify-center overflow-hidden border-x border-neutral-400 dark:border-neutral-700 sm:mx-8"
        >
          {/* Peeking real parchment surface while wheel-unrolling */}
          {!isOpen && (
            <motion.div
              aria-hidden="true"
              style={{ opacity: wheelPeekOpacity }}
              className="scroll-sheet pointer-events-none absolute inset-0"
            />
          )}
          {isPullReady && !isOpen && (
            <span className="relative z-10 font-mono text-[10px] tracking-[0.22em] text-neutral-700 uppercase dark:text-neutral-300">
              {copy.pullToOpenHint}
            </span>
          )}
          {!isPullReady && !isOpen && isWheelEngaged && (
            <motion.div
              style={{ opacity: wheelPeekOpacity }}
              className="relative z-10 flex flex-col items-center gap-2 px-4 text-center"
            >
              <span className="font-mono text-[10px] tracking-[0.18em] text-neutral-800 uppercase dark:text-neutral-200">
                {copy.wheelOpenHint}
              </span>
              <span className="h-[2px] w-40 overflow-hidden bg-black/15 dark:bg-white/15">
                <motion.span
                  style={{ scaleX: wheelHintScaleX, transformOrigin: isRtl ? 'right' : 'left' }}
                  className="block h-full w-full bg-neutral-950 dark:bg-white"
                />
              </span>
            </motion.div>
          )}
        </motion.div>

        <motion.div
          initial={false}
          animate={
            isOpen
              ? {
                  height: 'auto',
                  opacity: 1,
                  transition: {
                    height: {
                      duration: openedViaWheelRef.current ? 0.44 : 0.56,
                      delay: openedViaWheelRef.current ? 0 : 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    },
                    opacity: {
                      duration: 0.3,
                      delay: openedViaWheelRef.current ? 0 : 0.06,
                    },
                  },
                }
              : {
                  height: 0,
                  opacity: 0,
                  transition: {
                    height: { duration: 0.42, delay: 0.03, ease: [0.32, 0, 0.2, 1] },
                    opacity: { duration: 0.2, delay: 0.16 },
                  },
                }
          }
          className="overflow-hidden"
        >
          <motion.div
            ref={sheetRef}
            initial={false}
            animate={
              isOpen
                ? {
                    y: 0,
                    paddingBottom: customExtendPx > 0 ? 24 + customExtendPx : 24,
                    transition: {
                      y: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
                      paddingBottom: isResizing
                        ? { duration: 0.08, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                    },
                  }
                : {
                    y: -12,
                    paddingBottom: 24,
                    transition: {
                      y: { duration: 0.38, ease: [0.32, 0, 0.2, 1] },
                      paddingBottom: { duration: 0.2 },
                    },
                  }
            }
            onPointerDown={(e) => {
              if (!isOpen || !sheetRef.current || e.isPrimary === false) return;
              const target = e.target as HTMLElement | null;
              if (target?.closest('[data-scroll-pull-handle], [role="separator"]')) return;
              if (
                target?.closest(
                  'button, a, input, textarea, select, label, [role="button"], [role="tab"]',
                )
              ) {
                return;
              }
              const coords = getLocalPointerCoords(e, sheetRef.current);
              if (enableRipples) {
                const id = Date.now() + Math.random();
                setSheetRipples((prev) => [...prev.slice(-2), { id, ...coords }]);
              }
              soundEngine.unlock();
              const normX = (coords.xPct / 100) * 2 - 1;
              soundEngine.playPaperTap(normX);
              triggerHaptic(4);
            }}
            className={`scroll-sheet relative mx-0.5 origin-top border-x border-neutral-300 p-1.5 text-neutral-950 transition-shadow dark:border-neutral-800 dark:text-neutral-100 sm:mx-7 sm:p-6 ${
              isResizing ? 'ring-1 ring-neutral-950/30 dark:ring-white/30' : ''
            }`}
          >
            {enableRipples &&
              sheetRipples.map((r) => (
                <span
                  key={r.id}
                  aria-hidden="true"
                  style={{ left: `${r.xPx}px`, top: `${r.yPx}px` }}
                  className="pointer-events-none absolute z-25 h-20 w-20 -translate-x-1/2 -translate-y-1/2"
                >
                  <motion.span
                    initial={{ scale: 0.15, opacity: 0.35 }}
                    animate={{ scale: 2.8, opacity: 0 }}
                    transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
                    onAnimationComplete={() =>
                      setSheetRipples((prev) => prev.filter((item) => item.id !== r.id))
                    }
                    className="block h-full w-full rounded-full border border-neutral-950/25 dark:border-white/25"
                  />
                </span>
              ))}
            {enableSpotlights && (
              <>
                <motion.span
                  aria-hidden="true"
                  style={{ backgroundImage: paperLightSheenBg }}
                  className="pointer-events-none absolute inset-0 z-0 opacity-95 dark:hidden"
                />
                <motion.span
                  aria-hidden="true"
                  style={{ backgroundImage: paperSheenBg }}
                  className="pointer-events-none absolute inset-0 z-0 hidden opacity-90 dark:block"
                />
              </>
            )}
            {isOpen && !prefersReducedMotion && features.tier !== 'low' && (
              <motion.span
                key={`open-parchment-sweep-${openCycle}`}
                aria-hidden="true"
                initial={{ y: '-25%', opacity: 0 }}
                animate={{ y: '115%', opacity: [0, 0.38, 0] }}
                transition={{ duration: 1.15, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-transparent via-white/40 to-transparent dark:via-white/14"
              />
            )}
            {/* Interactive left/right/bottom edge resize rails & bottom corner scale handles */}
            {isOpen && (
              <>
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={copy.resizeHint}
                  title={copy.resizeHint}
                  onPointerDown={(e) => startEdgeResize('left', e)}
                  onPointerMove={moveEdgeResize}
                  onPointerUp={endEdgeResize}
                  onPointerCancel={endEdgeResize}
                  onDoubleClick={handleResetScrollSize}
                  className="group/edge cursor-ew-resize absolute inset-y-4 left-0 z-30 hidden w-5 -translate-x-1/2 touch-none items-center justify-center md:flex lg:w-6"
                >
                  <span
                    className={`h-16 w-[3px] rounded-full transition-all sm:h-20 ${
                      activeResizeEdge === 'left'
                        ? 'scale-y-125 bg-neutral-950 opacity-100 dark:bg-white'
                        : 'bg-neutral-950/35 opacity-35 group-hover/edge:opacity-100 dark:bg-white/45'
                    }`}
                  />
                </div>
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={copy.resizeHint}
                  title={copy.resizeHint}
                  onPointerDown={(e) => startEdgeResize('right', e)}
                  onPointerMove={moveEdgeResize}
                  onPointerUp={endEdgeResize}
                  onPointerCancel={endEdgeResize}
                  onDoubleClick={handleResetScrollSize}
                  className="group/edge cursor-ew-resize absolute inset-y-4 right-0 z-30 hidden w-5 translate-x-1/2 touch-none items-center justify-center md:flex lg:w-6"
                >
                  <span
                    className={`h-16 w-[3px] rounded-full transition-all sm:h-20 ${
                      activeResizeEdge === 'right'
                        ? 'scale-y-125 bg-neutral-950 opacity-100 dark:bg-white'
                        : 'bg-neutral-950/35 opacity-35 group-hover/edge:opacity-100 dark:bg-white/45'
                    }`}
                  />
                </div>
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label={copy.resizeHint}
                  title={copy.resizeHint}
                  onPointerDown={(e) => startEdgeResize('bottom', e)}
                  onPointerMove={moveEdgeResize}
                  onPointerUp={endEdgeResize}
                  onPointerCancel={endEdgeResize}
                  onDoubleClick={handleResetScrollSize}
                  className="group/bottom cursor-ns-resize absolute inset-x-8 bottom-0 z-30 hidden h-5 touch-none items-end justify-center pb-1 md:flex"
                >
                  <span
                    className={`h-[3px] w-20 rounded-full transition-all ${
                      activeResizeEdge === 'bottom'
                        ? 'scale-x-125 bg-neutral-950 opacity-100 dark:bg-white'
                        : 'bg-neutral-950/35 opacity-30 group-hover/bottom:opacity-100 dark:bg-white/45'
                    }`}
                  />
                </div>
                <div
                  role="separator"
                  aria-label={copy.resizeHint}
                  title={copy.resizeHint}
                  onPointerDown={(e) => startEdgeResize('bottom-left', e)}
                  onPointerMove={moveEdgeResize}
                  onPointerUp={endEdgeResize}
                  onPointerCancel={endEdgeResize}
                  onDoubleClick={handleResetScrollSize}
                  className="group/corner cursor-nesw-resize absolute bottom-0 left-0 z-30 hidden h-7 w-7 touch-none items-end justify-start p-1.5 md:flex"
                >
                  <span
                    className={`h-3 w-3 border-b-2 border-l-2 transition-all ${
                      activeResizeEdge === 'bottom-left'
                        ? 'scale-110 border-neutral-950 opacity-100 dark:border-white'
                        : 'border-neutral-950/45 opacity-40 group-hover/corner:opacity-100 dark:border-white/55'
                    }`}
                  />
                </div>
                <div
                  role="separator"
                  aria-label={copy.resizeHint}
                  title={copy.resizeHint}
                  onPointerDown={(e) => startEdgeResize('bottom-right', e)}
                  onPointerMove={moveEdgeResize}
                  onPointerUp={endEdgeResize}
                  onPointerCancel={endEdgeResize}
                  onDoubleClick={handleResetScrollSize}
                  className="group/corner cursor-nwse-resize absolute right-0 bottom-0 z-30 hidden h-7 w-7 touch-none items-end justify-end p-1.5 md:flex"
                >
                  <span
                    className={`h-3 w-3 border-r-2 border-b-2 transition-all ${
                      activeResizeEdge === 'bottom-right'
                        ? 'scale-110 border-neutral-950 opacity-100 dark:border-white'
                        : 'border-neutral-950/45 opacity-40 group-hover/corner:opacity-100 dark:border-white/55'
                    }`}
                  />
                </div>
              </>
            )}

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-black/[0.09] to-transparent dark:from-black/60"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/[0.09] to-transparent dark:from-black/60"
            />
            <div className="relative z-20 border border-neutral-300/80 px-2.5 py-5 dark:border-neutral-800 sm:px-12 sm:py-14">
              {/* Engraved geometric archival compass-rose watermark crest (zero text) */}
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 240 240"
                fill="none"
                style={disable3D ? undefined : { x: outerFrameX, y: outerFrameY }}
                className="pointer-events-none absolute top-1/2 left-1/2 z-0 h-72 w-72 -translate-x-1/2 -translate-y-1/2 text-neutral-950 opacity-[0.036] dark:text-white dark:opacity-[0.045] sm:h-[26rem] sm:w-[26rem]"
              >
                <circle cx="120" cy="120" r="108" stroke="currentColor" strokeWidth="0.8" />
                <circle cx="120" cy="120" r="96" stroke="currentColor" strokeWidth="0.6" strokeDasharray="3 5" />
                <circle cx="120" cy="120" r="62" stroke="currentColor" strokeWidth="0.7" />
                <circle cx="120" cy="120" r="14" stroke="currentColor" strokeWidth="0.9" />
                <path
                  d="M120 8 L128 106 L232 120 L128 134 L120 232 L112 134 L8 120 L112 106 Z"
                  stroke="currentColor"
                  strokeWidth="0.75"
                />
                <path
                  d="M42 42 L115 109 L198 42 M198 198 L125 131 L42 198"
                  stroke="currentColor"
                  strokeWidth="0.55"
                  strokeDasharray="2 4"
                />
              </motion.svg>
              {/* Engraved museum hairline corner registration marks */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 left-1.5 z-10 h-3 w-3 border-t border-l border-neutral-950/30 dark:border-white/25"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 left-1.5 z-10 h-3 w-3 border-b border-l border-neutral-950/30 dark:border-white/25"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-1.5 bottom-1.5 z-10 h-3 w-3 border-r border-b border-neutral-950/30 dark:border-white/25"
              />
              {isOpen && (
                <button
                  type="button"
                  onPointerEnter={handleCornerPointerEnter}
                  onPointerLeave={handleCornerPointerLeave}
                  onPointerDown={handleCornerPointerDown}
                  onPointerMove={handleCornerPointerMove}
                  onPointerUp={handleCornerPointerUp}
                  onPointerCancel={handleCornerPointerCancel}
                  aria-label={`${copy.peelCornerHint}: ${nextChapterLabel}`}
                  title={`${copy.peelCornerHint} (${nextChapterLabel})`}
                  className={`group/peel touch-none absolute top-0 z-30 h-16 w-16 cursor-grab select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 active:cursor-grabbing dark:focus-visible:outline-white sm:h-20 sm:w-20 ${
                    isRtl ? 'left-0' : 'right-0'
                  }`}
                >
                  {/* Revealed chapter preview tucked underneath the lifted corner */}
                  <motion.span
                    aria-hidden="true"
                    style={{
                      width: cornerFoldPx,
                      height: cornerFoldPx,
                      opacity: cornerRevealOpacity,
                      clipPath: isRtl
                        ? 'polygon(0 0, 100% 0, 0 100%)'
                        : 'polygon(0 0, 100% 0, 100% 100%)',
                    }}
                    className={`pointer-events-none absolute top-0 flex items-start overflow-hidden bg-neutral-100/95 p-1 dark:bg-neutral-950/95 ${
                      isRtl ? 'left-0 justify-start' : 'right-0 justify-end'
                    }`}
                  >
                    <span
                      className={`max-w-full truncate font-mono text-[7.5px] font-medium tracking-[0.1em] uppercase transition-colors sm:text-[8.5px] ${
                        isCornerReady
                          ? 'text-neutral-950 dark:text-white'
                          : 'text-neutral-600 dark:text-neutral-400'
                      } ${isRtl ? 'text-left' : 'text-right'}`}
                    >
                      {nextChapterLabel}
                    </span>
                  </motion.span>

                  {/* Cast crease shadow underneath curled parchment dog-ear */}
                  <motion.span
                    aria-hidden="true"
                    style={{
                      width: cornerFoldPx,
                      height: cornerFoldPx,
                      opacity: cornerCreaseOpacity,
                      clipPath: isRtl
                        ? 'polygon(0 100%, 100% 0, 100% 100%)'
                        : 'polygon(0 0, 0 100%, 100% 100%)',
                    }}
                    className={`pointer-events-none absolute top-0 bg-neutral-950 blur-[2px] dark:bg-black ${
                      isRtl ? 'left-0 translate-x-0.5 translate-y-0.5' : 'right-0 -translate-x-0.5 translate-y-0.5'
                    }`}
                  />

                  {/* Physical folded parchment triangle */}
                  <motion.span
                    aria-hidden="true"
                    style={{
                      width: cornerFoldPx,
                      height: cornerFoldPx,
                      rotate: prefersReducedMotion ? 0 : cornerLiftDeg,
                      transformOrigin: isRtl ? 'bottom right' : 'bottom left',
                      clipPath: isRtl
                        ? 'polygon(0 100%, 100% 0, 100% 100%)'
                        : 'polygon(0 0, 0 100%, 100% 100%)',
                    }}
                    className={`pointer-events-none absolute top-0 border border-neutral-400/70 transition-colors dark:border-neutral-600/80 ${
                      isRtl
                        ? 'left-0 bg-gradient-to-tl from-neutral-200 via-white to-neutral-100 dark:from-neutral-800 dark:via-neutral-900 dark:to-neutral-950'
                        : 'right-0 bg-gradient-to-tr from-neutral-200 via-white to-neutral-100 dark:from-neutral-800 dark:via-neutral-900 dark:to-neutral-950'
                    } ${
                      isPeelingCorner || isCornerReady
                        ? 'shadow-[0_6px_16px_rgba(0,0,0,0.22)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.75)]'
                        : 'shadow-[0_2px_8px_rgba(0,0,0,0.12)]'
                    }`}
                  />
                </button>
              )}
              {isOpen && (
                <div
                  className={`absolute top-0 z-30 flex items-start gap-1 ${
                    isRtl ? 'right-4 sm:right-9' : 'left-4 sm:left-9'
                  }`}
                >
                  <motion.button
                    type="button"
                    onPointerDown={handleBookmarkPointerDown}
                    onPointerMove={handleBookmarkPointerMove}
                    onPointerUp={handleBookmarkPointerUp}
                    onPointerCancel={handleBookmarkPointerCancel}
                    style={{
                      height: bookmarkHeightPx,
                      rotateZ: bookmarkSwayDeg,
                      transformOrigin: 'top center',
                    }}
                    aria-label={savedBookmark ? copy.bookmarkJumpLabel : copy.bookmarkPinLabel}
                    title={savedBookmark ? copy.bookmarkJumpLabel : copy.bookmarkPinLabel}
                    className={`group/bookmark touch-none relative flex w-6 cursor-grab flex-col items-center justify-end pb-2.5 [clip-path:polygon(0%_0%,100%_0%,100%_100%,50%_82%,0%_100%)] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:w-7 ${
                      savedBookmark
                        ? 'bg-neutral-950 text-white shadow-[0_6px_14px_rgba(0,0,0,0.28)] dark:bg-white dark:text-neutral-950 dark:shadow-[0_6px_16px_rgba(0,0,0,0.85)]'
                        : 'border-x border-neutral-400/70 bg-neutral-200/90 text-neutral-700 shadow-[0_4px_10px_rgba(0,0,0,0.12)] hover:bg-neutral-900 hover:text-white dark:border-neutral-700 dark:bg-neutral-800/90 dark:text-neutral-300 dark:hover:bg-neutral-200 dark:hover:text-neutral-950'
                    }`}
                  >
                    <Bookmark
                      className={`h-3 w-3 transition-transform group-hover/bookmark:scale-110 ${
                        savedBookmark ? 'fill-current' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </motion.button>
                  {savedBookmark && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedBookmark(null);
                        triggerHaptic(5);
                        soundEngine.playTapDetent();
                      }}
                      aria-label={copy.bookmarkClearLabel}
                      title={copy.bookmarkClearLabel}
                      className="mt-1 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm bg-white/85 text-neutral-600 shadow-xs transition-colors hover:text-neutral-950 dark:bg-neutral-950/85 dark:text-neutral-400 dark:hover:text-white"
                    >
                      <X className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: isRtl ? 0 : 1, x: 0, y: 0 } : { opacity: 0, x: -8, y: -8 }}
                transition={{ duration: 0.45, delay: isOpen ? 0.16 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 border-t border-l border-neutral-500 dark:border-neutral-600"
              />
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: isRtl ? 1 : 0, x: 0, y: 0 } : { opacity: 0, x: 8, y: -8 }}
                transition={{ duration: 0.45, delay: isOpen ? 0.16 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 border-t border-r border-neutral-500 dark:border-neutral-600"
              />
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: -8, y: 8 }}
                transition={{ duration: 0.45, delay: isOpen ? 0.16 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 border-b border-l border-neutral-500 dark:border-neutral-600"
              />
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 8, y: 8 }}
                transition={{ duration: 0.45, delay: isOpen ? 0.16 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute right-2 bottom-2 h-3.5 w-3.5 border-r border-b border-neutral-500 dark:border-neutral-600"
              />

              <motion.div
                initial={false}
                animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                transition={{ duration: 0.48, delay: isOpen ? 0.12 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center border-b border-neutral-200 pb-6 text-center dark:border-neutral-800 sm:pb-9"
              >
                <motion.div
                  initial={false}
                  animate={isOpen ? { opacity: 1, scale: 1, rotateZ: 0 } : { opacity: 0, scale: 0.78, rotateZ: -10 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 20, delay: isOpen ? 0.14 : 0 }}
                >
                  <PhysicalButton
                    onClick={onClose}
                    magneticStrength={4}
                    tiltStrength={11}
                    hapticMs={7}
                    soundMode="none"
                    aria-label={copy.clickToCloseHint}
                    title={copy.clickToCloseHint}
                    className="cursor-pointer rounded-full border border-neutral-300 bg-black p-0.5 shadow-sm ring-1 ring-black/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:ring-white/10 dark:focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1.5 z-10 rounded-full border border-white/20"
                    />
                    <img
                      src={fedoraSeal}
                      alt={copy.title}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-full object-cover grayscale contrast-125 sm:h-18 sm:w-18"
                    />
                    {enableSpotlights && (
                      <motion.span
                        aria-hidden="true"
                        style={{ backgroundImage: sealSheenBg }}
                        className="pointer-events-none absolute inset-0 rounded-full"
                      />
                    )}
                  </PhysicalButton>
                </motion.div>

                <motion.p
                  initial={false}
                  animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                  transition={{ duration: 0.42, delay: isOpen ? 0.16 : 0, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-4 text-[10px] font-medium tracking-[0.2em] text-neutral-600 uppercase dark:text-neutral-400 sm:mt-5 sm:text-[11px] sm:tracking-[0.24em]"
                >
                  {copy.ledgerKicker}
                </motion.p>

                <motion.h1
                  initial={false}
                  animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={{ duration: 0.48, delay: isOpen ? 0.2 : 0, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-neutral-950 text-balance dark:text-white sm:text-5xl"
                >
                  {copy.title}
                </motion.h1>

                <div
                  aria-hidden="true"
                  className="mt-4 flex items-center gap-3 text-neutral-300 dark:text-neutral-700"
                >
                  <motion.span
                    animate={isOpen ? { scaleX: 1 } : { scaleX: 0 }}
                    transition={{ duration: 0.52, delay: isOpen ? 0.24 : 0, ease: [0.22, 1, 0.36, 1] }}
                    className="h-px w-12 origin-right bg-current"
                  />
                  <motion.span
                    animate={isOpen ? { rotate: 45, scale: 1 } : { rotate: 0, scale: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20, delay: isOpen ? 0.28 : 0 }}
                    className="h-1.5 w-1.5 border border-current"
                  />
                  <motion.span
                    animate={isOpen ? { scaleX: 1 } : { scaleX: 0 }}
                    transition={{ duration: 0.52, delay: isOpen ? 0.24 : 0, ease: [0.22, 1, 0.36, 1] }}
                    className="h-px w-12 origin-left bg-current"
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-[11px] tracking-wider text-neutral-600 uppercase tabular-nums dark:text-neutral-400 sm:text-xs">
                  <span>{headerCountText}</span>
                  {distinctRoles.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                        ·
                      </span>
                      <span>{copy.rolesCountLabel(distinctRoles.length)}</span>
                    </>
                  )}
                  {(activityStats?.activeInVoiceNow ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-neutral-100">
                        <Mic className="h-3 w-3" aria-hidden="true" />
                        <span>{copy.inVoiceNowLabel(activityStats?.activeInVoiceNow ?? 0)}</span>
                      </span>
                    </>
                  )}
                  {(activityStats?.totalVoiceMinutesTotal ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                        ·
                      </span>
                      <span>
                        {formatVoiceHoursSummary(activityStats?.totalVoiceMinutesTotal, lang)}{' '}
                        {copy.voiceHoursLabel}
                      </span>
                    </>
                  )}
                  {syncLabel && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                        ·
                      </span>
                      <span>{syncLabel}</span>
                    </>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  {onRefresh && (
                    <button
                      type="button"
                      onClick={onRefresh}
                      disabled={isRefreshing}
                      aria-label={copy.refreshLabel}
                      title={copy.refreshLabel}
                      className="btn-keycap h-8 w-8 cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoupeActive((prev) => {
                        const next = !prev;
                        triggerHaptic(5);
                        soundEngine.playLoupeToggle(next);
                        return next;
                      });
                    }}
                    aria-pressed={isLoupeActive}
                    title={isLoupeActive ? copy.loupeActiveLabel : copy.loupeLabel}
                    className={`min-h-[32px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                      isLoupeActive ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <ZoomIn className="h-3 w-3" aria-hidden="true" />
                    <span>{isLoupeActive ? copy.loupeActiveLabel : copy.loupeLabel}</span>
                  </button>
                  {onOpenCommandPalette && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(5);
                        soundEngine.playPaletteOpen();
                        onOpenCommandPalette();
                      }}
                      title={copy.commandPaletteBtnLabel}
                      className="btn-keycap min-h-[32px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                    >
                      <Command className="h-3 w-3" aria-hidden="true" />
                      <span>{copy.commandPaletteBtnLabel}</span>
                    </button>
                  )}
                  <div
                    role="group"
                    aria-label={copy.readingScaleLabel}
                    title={copy.readingScaleLabel}
                    className="dock-tray"
                  >
                    {(
                      [
                        { id: 'sm', label: 'A−', sizeClass: 'min-w-[30px] text-[10px] font-medium' },
                        { id: 'md', label: 'A', sizeClass: 'min-w-[28px] text-[13px] font-semibold' },
                        { id: 'lg', label: 'A+', sizeClass: 'min-w-[32px] text-[15.5px] font-bold' },
                      ] as const
                    ).map((opt) => {
                      const active = readingScale === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (readingScale !== opt.id) {
                              triggerHaptic(4);
                              soundEngine.playTapDetent();
                              setReadingScale(opt.id);
                            }
                          }}
                          aria-pressed={active}
                          className={`dock-key h-7 cursor-pointer px-2 font-display leading-none whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${opt.sizeClass} ${
                            active
                              ? 'text-[#faf9f5] dark:text-neutral-950'
                              : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="reading-scale-bg"
                              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                              className="dock-key-pill-active absolute inset-0"
                            />
                          )}
                          <span className="relative z-10">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {(isResizing || isCustomSized) && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3 font-mono text-[11px] text-neutral-600 tabular-nums dark:text-neutral-300">
                    <span>
                      {effectiveOpenWidth}px · {Math.round(customScale * 100)}%
                      {customExtendPx > 0 ? ` · +${customExtendPx}px` : ''}
                    </span>
                    {isCustomSized && (
                      <button
                        type="button"
                        onClick={handleResetScrollSize}
                        className="inline-flex cursor-pointer items-center gap-1 underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-950 dark:decoration-neutral-600 dark:hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{copy.resetSizeLabel}</span>
                      </button>
                    )}
                  </div>
                )}

                {((activityStats?.activeInVoiceNow ?? 0) > 0 || publicEvents.length > 0) && (
                  <div className="mt-5 w-full max-w-2xl border-y border-neutral-200/90 py-2.5 text-start dark:border-neutral-800/90">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {(activityStats?.activeInVoiceNow ?? 0) > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(5);
                            soundEngine.playTapDetent();
                            setActiveTab('roster');
                            setPresenceFilter('voice');
                            setSelectedRole('ALL');
                          }}
                          className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.12em] text-neutral-950 uppercase underline-offset-4 hover:underline dark:text-white"
                        >
                          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="tabular-nums">
                            {copy.liveVoiceBannerLabel(activityStats?.activeInVoiceNow ?? 0)}
                          </span>
                          <span className="text-neutral-500 dark:text-neutral-400">
                            · {copy.liveVoiceViewMembersBtn}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          <span>{copy.publicEventsHeading}</span>
                        </span>
                      )}

                      {publicEvents.length > 0 && (activityStats?.activeInVoiceNow ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          <span>{copy.publicEventsHeading}</span>
                        </span>
                      )}
                    </div>

                    {publicEvents.length > 0 && (
                      <div className="mt-2 divide-y divide-neutral-200/70 dark:divide-neutral-800/70">
                        {publicEvents.slice(0, 3).map((ev) => {
                          const startMs = Date.parse(ev.scheduledStartTime);
                          const diffMins = Math.max(0, Math.round((startMs - Date.now()) / 60_000));
                          const countdown =
                            ev.status === 2 || diffMins <= 0
                              ? copy.publicEventsLiveNow
                              : diffMins >= 60
                                ? copy.publicEventsInHours(
                                    Math.floor(diffMins / 60),
                                    diffMins % 60,
                                  )
                                : copy.publicEventsInMins(diffMins);
                          return (
                            <div
                              key={ev.id}
                              className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <span
                                  dir="auto"
                                  className="font-display text-sm font-semibold text-neutral-950 dark:text-white"
                                >
                                  {ev.name}
                                </span>
                                {ev.location && (
                                  <span className="ms-2 font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                                    · {ev.location}
                                  </span>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] text-neutral-600 tabular-nums uppercase dark:text-neutral-400">
                                <span
                                  className={
                                    ev.status === 2
                                      ? 'font-semibold text-neutral-950 dark:text-white'
                                      : ''
                                  }
                                >
                                  {countdown}
                                </span>
                                {typeof ev.userCount === 'number' && ev.userCount > 0 && (
                                  <span>· {copy.publicEventsInterested(ev.userCount)}</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {announcement && (announcement.title || announcement.body) && (
                  <div className="mt-5 w-full max-w-2xl border-y border-neutral-300/90 bg-neutral-950/[0.025] px-4 py-3 text-start dark:border-neutral-700/90 dark:bg-white/[0.03]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium tracking-[0.16em] text-neutral-600 uppercase dark:text-neutral-400">
                        <Megaphone className="h-3 w-3" aria-hidden="true" />
                        <span>{copy.decreeBannerKicker}</span>
                      </span>
                      {announcement.updatedAt && (
                        <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                          {formatFullDate(announcement.updatedAt, lang)}
                        </span>
                      )}
                    </div>
                    {announcement.title && (
                      <h2
                        dir="auto"
                        className="mt-1 font-display text-lg font-semibold text-neutral-950 dark:text-white sm:text-xl"
                      >
                        {announcement.title}
                      </h2>
                    )}
                    {announcement.body && (
                      <p
                        dir="auto"
                        className="mt-0.5 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 sm:text-sm"
                      >
                        {announcement.body}
                      </p>
                    )}
                  </div>
                )}

                {/* Internal Scroll Section Navigation: Roster / Top Active / Chronicle / Rules (+ Moderation for Owner/Admin only) */}
                <div
                  role="tablist"
                  aria-label="Scroll sections"
                  className="-mx-2.5 mt-5 flex w-[calc(100%+1.25rem)] flex-nowrap items-center justify-start gap-5 overflow-x-auto no-scrollbar px-2.5 sm:mx-0 sm:mt-6 sm:w-full sm:flex-wrap sm:justify-center sm:gap-7 sm:px-0"
                  onKeyDown={(e) => {
                    const tabs: ScrollSectionTab[] = isAdmin
                      ? ['roster', 'active', 'chronicle', 'hall', 'games', 'rules', 'mod']
                      : ['roster', 'active', 'chronicle', 'hall', 'games', 'rules'];
                    const idx = tabs.indexOf(activeTab);
                    const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
                    const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
                    let targetIdx: number | null = null;
                    if (e.key === nextKey) targetIdx = (idx + 1) % tabs.length;
                    else if (e.key === prevKey) targetIdx = (idx - 1 + tabs.length) % tabs.length;
                    if (targetIdx !== null) {
                      e.preventDefault();
                      const nextTab = tabs[targetIdx];
                      setChapterDir(targetIdx >= idx ? 1 : -1);
                      setActiveTab(nextTab);
                      soundEngine.playParchmentFlip(targetIdx > idx);
                      if (nextTab === 'rules') soundEngine.playRuleStamp();
                      const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                      buttons[targetIdx]?.focus();
                    }
                  }}
                >
                  {([
                    { id: 'roster', label: copy.tabRoster, liveCount: 0, isMod: false },
                    {
                      id: 'active',
                      label: copy.tabTopActive,
                      liveCount: activityStats?.activeInVoiceNow ?? 0,
                      isMod: false,
                    },
                    { id: 'chronicle', label: copy.tabChronicle, liveCount: 0, isMod: false },
                    {
                      id: 'hall',
                      label: copy.tabCommunityHall,
                      liveCount: canAccessHall ? communityHall.tributes.length : 0,
                      isMod: false,
                    },
                    { id: 'games', label: copy.tabGamesMenu, liveCount: 0, isMod: false },
                    { id: 'rules', label: copy.tabRules, liveCount: 0, isMod: false },
                    ...(isAdmin
                      ? [{ id: 'mod' as const, label: copy.tabModeration, liveCount: 0, isMod: true }]
                      : []),
                  ] as Array<{
                    id: ScrollSectionTab;
                    label: string;
                    liveCount: number;
                    isMod: boolean;
                  }>).map((tab, tabIdx) => {
                    const selected = activeTab === tab.id;
                    const tabOrder: ScrollSectionTab[] = isAdmin
                      ? ['roster', 'active', 'chronicle', 'hall', 'games', 'rules', 'mod']
                      : ['roster', 'active', 'chronicle', 'hall', 'games', 'rules'];
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        tabIndex={selected ? 0 : -1}
                        aria-selected={selected}
                        onClick={() => {
                          if (activeTab !== tab.id) {
                            const prevIdx = tabOrder.indexOf(activeTab);
                            setChapterDir(tabIdx >= prevIdx ? 1 : -1);
                            setActiveTab(tab.id);
                            triggerHaptic(5);
                            soundEngine.playParchmentFlip(tabIdx >= prevIdx);
                            if (tab.id === 'rules') {
                              soundEngine.playRuleStamp();
                            }
                          }
                        }}
                        className={`relative inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 px-1 font-mono text-[11px] tracking-[0.12em] uppercase whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:text-xs sm:tracking-[0.18em] ${
                          selected
                            ? 'text-neutral-950 dark:text-white'
                            : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                        }`}
                      >
                        {tab.isMod && <Shield className="h-3 w-3" aria-hidden="true" />}
                        {tab.id === 'hall' && !canAccessHall && (
                          <Lock className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
                        )}
                        <span>{tab.label}</span>
                        {tab.liveCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-neutral-700 tabular-nums dark:text-neutral-300">
                            <span aria-hidden="true">·</span>
                            <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{tab.liveCount}</span>
                          </span>
                        )}
                        {selected && (
                          <motion.span
                            layoutId="scroll-section-underline"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute right-0 bottom-1 left-0 h-px bg-neutral-950 dark:bg-white"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              <div
                data-reading-scale={readingScale}
                className="transition-[font-size] duration-200"
              >
              <AnimatePresence mode="wait" initial={false}>
                {activeTab === 'active' ? (
                  <motion.div
                    key="panel-active"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <TopActivePanel
                      lang={lang}
                      members={members}
                      activityStats={activityStats}
                      syncedAt={syncedAt}
                      inviteOnlineCount={inviteOnlineCount}
                      copiedId={copiedId}
                      onCopyMember={(m) => void handleCopyUsername(m)}
                      onComparePair={(leftId, rightId) => {
                        const left = members.find((m) => m.id === leftId);
                        const right = members.find((m) => m.id === rightId);
                        if (left && right) {
                          soundEngine.playCardDraw();
                          setCompareLeft(left);
                          setCompareRight(right);
                        }
                      }}
                    />
                  </motion.div>
                ) : activeTab === 'chronicle' ? (
                  <motion.div
                    key="panel-chronicle"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ChroniclePanel
                      lang={lang}
                      createdAtIso={createdAtIso}
                      members={members}
                      activityStats={activityStats}
                      copiedId={copiedId}
                      onCopyMember={(m) => void handleCopyUsername(m)}
                      onInspectCredential={(m) => setCredentialMember(m)}
                      onFilterRole={(role) => {
                        setSelectedRole(role);
                        setPinnedOnly(false);
                        setChapterDir(-1);
                        setActiveTab('roster');
                        soundEngine.playParchmentFlip(false);
                      }}
                    />
                  </motion.div>
                ) : activeTab === 'hall' ? (
                  <motion.div
                    key="panel-hall"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <CommunityHallPanel
                      lang={lang}
                      members={members}
                      hall={communityHall}
                      isAdmin={isAdmin}
                      authStatus={authStatus}
                      onAuthChanged={onAuthChanged}
                      onRefreshHall={fetchCommunityHall}
                      onSaluteMember={handleSaluteMember}
                      onInspectCredential={(m) => setCredentialMember(m)}
                      onFilterRole={(role) => {
                        setSelectedRole(role);
                        setPinnedOnly(false);
                        setChapterDir(-1);
                        setActiveTab('roster');
                        soundEngine.playParchmentFlip(false);
                      }}
                    />
                  </motion.div>
                ) : activeTab === 'games' ? (
                  <motion.div
                    key="panel-games"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ParlorMenuPanel
                      lang={lang}
                      members={members}
                      onOpenArcade={() => setIsArcadeModalOpen(true)}
                      onOpenMafiaNight={() => setIsMafiaNightModalOpen(true)}
                      onOpenTrivia={() => setIsTriviaModalOpen(true)}
                      onOpenSquads={() => setIsSquadModalOpen(true)}
                      onInspectMember={(m) => setCredentialMember(m)}
                      onJumpToMember={(m) => {
                        setChapterDir(-1);
                        setActiveTab('roster');
                        if (rosterView === 'hierarchy') {
                          setCollapsedTiers((prev) => ({
                            ...prev,
                            [m.primaryRole?.trim() || 'Associate']: false,
                          }));
                        }
                        setExpandedId(m.id);
                        setSpotlightId(m.id);
                        window.setTimeout(() => {
                          document
                            .getElementById(`roster-member-${m.id}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 85);
                        window.setTimeout(() => {
                          setSpotlightId((cur) => (cur === m.id ? null : cur));
                        }, 2000);
                      }}
                    />
                  </motion.div>
                ) : activeTab === 'rules' ? (
                  <motion.div
                    key="panel-rules"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <RulesPanel lang={lang} customRules={customRules} />
                  </motion.div>
                ) : activeTab === 'mod' && isAdmin ? (
                  <motion.div
                    key="panel-mod"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ModerationPanel
                      lang={lang}
                      members={members}
                      initialTargetId={modTargetId}
                      onClearInitialTarget={() => setModTargetId(null)}
                      onRefreshRoster={() => onRefresh?.()}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="panel-roster"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: (isRtl ? -1 : 1) * chapterDir * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: (isRtl ? 1 : -1) * chapterDir * 14 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {!isLoading && members.length > 0 && (
                      <div className="border-b border-neutral-200 py-4 dark:border-neutral-800">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <label className="relative flex min-h-[40px] min-w-0 flex-1 items-center border-b border-neutral-300 pb-1 transition-colors focus-within:border-neutral-950 dark:border-neutral-700 dark:focus-within:border-white sm:max-w-xs">
                            <Search
                              aria-hidden="true"
                              className="me-2.5 h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400"
                            />
                            <input
                              ref={searchInputRef}
                              type="search"
                              value={searchQuery}
                              onChange={(e) => {
                                soundEngine.playKeystroke(e.target.value.length);
                                setSearchQuery(e.target.value);
                              }}
                              placeholder={copy.searchPlaceholder}
                              className="w-full min-w-0 bg-transparent py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500"
                            />
                            {!searchQuery && (
                              <kbd
                                aria-hidden="true"
                                className="ms-1.5 hidden shrink-0 font-mono text-[10px] text-neutral-400 dark:text-neutral-600 sm:inline-block"
                              >
                                /
                              </kbd>
                            )}
                            {searchQuery && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playTapDetent();
                                  setSearchQuery('');
                                }}
                                aria-label={copy.clearFilterLabel}
                                className="-me-1.5 ms-1 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </label>

                          {distinctRoles.length > 1 && (
                            <div
                              role="tablist"
                              aria-label="Filter by rank"
                              className="-mx-1 flex max-w-full flex-nowrap items-center gap-x-3.5 overflow-x-auto no-scrollbar px-1 sm:mx-0 sm:flex-wrap sm:gap-y-1 sm:px-0"
                              onKeyDown={(e) => {
                                const allTabs = ['ALL', ...distinctRoles] as const;
                                const idx = allTabs.indexOf(selectedRole as (typeof allTabs)[number]);
                                if (idx < 0) return;
                                const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
                                const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
                                let targetIdx: number | null = null;
                                if (e.key === nextKey) targetIdx = (idx + 1) % allTabs.length;
                                else if (e.key === prevKey)
                                  targetIdx = (idx - 1 + allTabs.length) % allTabs.length;
                                else if (e.key === 'Home') targetIdx = 0;
                                else if (e.key === 'End') targetIdx = allTabs.length - 1;
                                if (targetIdx !== null) {
                                  e.preventDefault();
                                  const nextRole = allTabs[targetIdx];
                                  if (nextRole !== selectedRole) {
                                    soundEngine.playPageTurn();
                                    setSelectedRole(nextRole);
                                  }
                                  const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                                  buttons[targetIdx]?.focus();
                                }
                              }}
                            >
                              {(['ALL', ...distinctRoles] as const).map((role) => {
                                const active = selectedRole === role;
                                const label = role === 'ALL' ? copy.allRolesLabel : role;
                                const count =
                                  role === 'ALL' ? members.length : (roleCounts.get(role) ?? 0);
                                return (
                                  <button
                                    key={role}
                                    type="button"
                                    role="tab"
                                    tabIndex={active ? 0 : -1}
                                    aria-selected={active}
                                    onClick={() => {
                                      if (selectedRole !== role) {
                                        soundEngine.playPageTurn();
                                        setSelectedRole(role);
                                      }
                                    }}
                                    className={`relative inline-flex min-h-[40px] cursor-pointer items-center gap-1 px-1 text-xs font-medium tracking-wider uppercase whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                                      active
                                        ? 'text-neutral-950 dark:text-white'
                                        : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-200'
                                    }`}
                                  >
                                    <span>{label}</span>
                                    <span className="font-mono text-[10px] opacity-55 tabular-nums">
                                      {count}
                                    </span>
                                    {active && (
                                      <motion.span
                                        layoutId="role-tab-underline"
                                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                        className="absolute right-0 bottom-1.5 left-0 h-px bg-neutral-950 dark:bg-white"
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/70 pt-2.5 dark:border-neutral-800/70">
                          <div
                            role="tablist"
                            aria-label="Sort roster"
                            className="inline-flex max-w-full items-center gap-3.5 overflow-x-auto no-scrollbar sm:gap-4"
                          >
                            {(
                              [
                                { id: 'rank', label: copy.sortRankLabel },
                                { id: 'voice', label: copy.sortVoiceLabel },
                                { id: 'active', label: copy.sortActiveLabel },
                              ] as const
                            ).map((mode, modeIdx) => {
                              const active = rosterSort === mode.id;
                              return (
                                <button
                                  key={mode.id}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() => {
                                    if (rosterSort !== mode.id) {
                                      triggerHaptic(5);
                                      soundEngine.playBrassDetent(modeIdx);
                                      setRosterSort(mode.id);
                                    }
                                  }}
                                  className={`relative inline-flex min-h-[36px] cursor-pointer items-center gap-1 px-0.5 font-mono text-[10.5px] tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                                    active
                                      ? 'text-neutral-950 dark:text-white'
                                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                                  }`}
                                >
                                  {mode.id === 'voice' && <Mic className="h-2.5 w-2.5" aria-hidden="true" />}
                                  <span>{mode.label}</span>
                                  {active && (
                                    <motion.span
                                      layoutId="roster-sort-underline"
                                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                      className="absolute right-0 bottom-1 left-0 h-px bg-neutral-950 dark:bg-white"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-2.5">
                            {/* Presence Filter (All / Online / In Voice) */}
                            <div
                              role="tablist"
                              aria-label="Member presence"
                              className="dock-tray max-w-full overflow-x-auto no-scrollbar"
                            >
                              {(
                                [
                                  { id: 'all', label: copy.presenceAllLabel },
                                  { id: 'online', label: copy.presenceOnlineLabel },
                                  { id: 'voice', label: copy.presenceVoiceLabel },
                                ] as const
                              ).map((pOpt, idx) => {
                                const active = presenceFilter === pOpt.id;
                                return (
                                  <button
                                    key={pOpt.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => {
                                      if (presenceFilter !== pOpt.id) {
                                        triggerHaptic(5);
                                        soundEngine.playBrassDetent(idx);
                                        setPresenceFilter(pOpt.id);
                                      }
                                    }}
                                    className={`dock-key cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap shrink-0 ${
                                      active
                                        ? 'text-white dark:text-neutral-950'
                                        : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                                    }`}
                                  >
                                    {active && (
                                      <motion.span
                                        layoutId="roster-presence-bg"
                                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                        className="dock-key-pill-active absolute inset-0"
                                      />
                                    )}
                                    {pOpt.id === 'voice' && (
                                      <Mic className="relative z-10 h-2.5 w-2.5" aria-hidden="true" />
                                    )}
                                    <span className="relative z-10">{pOpt.label}</span>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Ledger List vs Dossier Cards vs Command Hierarchy view toggle */}
                            <div
                              role="tablist"
                              aria-label="Roster view"
                              className="dock-tray max-w-full overflow-x-auto no-scrollbar"
                            >
                              {(
                                [
                                  { id: 'list', label: copy.viewListLabel, icon: LayoutList },
                                  { id: 'grid', label: copy.viewGridLabel, icon: LayoutGrid },
                                  { id: 'hierarchy', label: copy.viewHierarchyLabel, icon: GitBranch },
                                ] as const
                              ).map((viewOpt, idx) => {
                                const Icon = viewOpt.icon;
                                const active = rosterView === viewOpt.id;
                                return (
                                  <button
                                    key={viewOpt.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => {
                                      if (rosterView !== viewOpt.id) {
                                        triggerHaptic(5);
                                        if (viewOpt.id === 'grid') {
                                          soundEngine.playCardShuffle();
                                        } else {
                                          soundEngine.playBrassDetent(idx);
                                        }
                                        setRosterView(viewOpt.id);
                                      }
                                    }}
                                    className={`dock-key cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap shrink-0 ${
                                      active
                                        ? 'text-white dark:text-neutral-950'
                                        : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                                    }`}
                                  >
                                    {active && (
                                      <motion.span
                                        layoutId="roster-view-bg"
                                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                        className="dock-key-pill-active absolute inset-0"
                                      />
                                    )}
                                    <Icon className="relative z-10 h-3 w-3" aria-hidden="true" />
                                    <span className="relative z-10">{viewOpt.label}</span>
                                  </button>
                                );
                              })}
                            </div>

                            {claimedMember && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic(7);
                                  soundEngine.playCredentialStamp();
                                  setCredentialMember(claimedMember);
                                }}
                                className="btn-keycap-primary min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                              >
                                <UserCheck className="h-3 w-3" aria-hidden="true" />
                                <span>{copy.myPassBtnLabel}</span>
                              </button>
                            )}

                            {pinnedMembers.length > 0 && (
                              <button
                                type="button"
                                aria-pressed={pinnedOnly}
                                onClick={() => {
                                  const next = !pinnedOnly;
                                  triggerHaptic(6);
                                  soundEngine.playPinLatch(next);
                                  setPinnedOnly(next);
                                }}
                                className={`min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                                  pinnedOnly ? 'btn-keycap-active' : 'btn-keycap'
                                }`}
                              >
                                <Pin className={`h-3 w-3 ${pinnedOnly ? 'rotate-45' : ''}`} aria-hidden="true" />
                                <span className="tabular-nums">
                                  {copy.pinnedFilterOnlyLabel} · {pinnedMembers.length}
                                </span>
                              </button>
                            )}

                            {(searchQuery.trim() !== '' || selectedRole !== 'ALL' || presenceFilter !== 'all' || pinnedOnly) &&
                              filteredMembers.length > 0 && (
                                <div className="flex items-center gap-2 text-[11px] font-mono text-neutral-600 tabular-nums dark:text-neutral-400">
                                  <span>{copy.filteredCountLabel(filteredMembers.length, members.length)}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playPageTurn();
                                      setSearchQuery('');
                                      setSelectedRole('ALL');
                                      setPresenceFilter('all');
                                      setPinnedOnly(false);
                                    }}
                                    className="btn-keycap cursor-pointer px-2.5 py-1 text-[10px] tracking-wider uppercase"
                                  >
                                    {copy.clearFilterLabel}
                                  </button>
                                </div>
                              )}
                          </div>
                        </div>

                        {presenceCensus.total > 0 && (
                          <div className="mt-3.5 border-t border-neutral-200/80 pt-3 dark:border-neutral-800/80">
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.12em] uppercase tabular-nums">
                              <span className="text-neutral-500 dark:text-neutral-400">
                                {copy.censusBarLabel}
                              </span>
                              <div className="flex flex-wrap items-center gap-3 text-neutral-700 dark:text-neutral-300">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = presenceFilter === 'voice' ? 'all' : 'voice';
                                    triggerHaptic(5);
                                    soundEngine.playBrassDetent(next === 'voice' ? 2 : 0);
                                    setPresenceFilter(next);
                                  }}
                                  className={`inline-flex cursor-pointer items-center gap-1.5 transition-opacity hover:opacity-100 ${
                                    presenceFilter === 'voice'
                                      ? 'font-semibold text-neutral-950 underline decoration-neutral-950 underline-offset-4 dark:text-white dark:decoration-white'
                                      : 'opacity-80'
                                  }`}
                                >
                                  <span className="h-2 w-2 bg-neutral-950 dark:bg-white" aria-hidden="true" />
                                  <span>
                                    {copy.presenceVoiceLabel} · {presenceCensus.voice}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = presenceFilter === 'online' ? 'all' : 'online';
                                    triggerHaptic(5);
                                    soundEngine.playBrassDetent(next === 'online' ? 1 : 0);
                                    setPresenceFilter(next);
                                  }}
                                  className={`inline-flex cursor-pointer items-center gap-1.5 transition-opacity hover:opacity-100 ${
                                    presenceFilter === 'online'
                                      ? 'font-semibold text-neutral-950 underline decoration-neutral-950 underline-offset-4 dark:text-white dark:decoration-white'
                                      : 'opacity-80'
                                  }`}
                                >
                                  <span className="h-2 w-2 bg-neutral-500 dark:bg-neutral-400" aria-hidden="true" />
                                  <span>
                                    {copy.presenceOnlineLabel} · {presenceCensus.onlineTotal}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (presenceFilter !== 'all') {
                                      triggerHaptic(5);
                                      soundEngine.playBrassDetent(0);
                                      setPresenceFilter('all');
                                    }
                                  }}
                                  className={`inline-flex cursor-pointer items-center gap-1.5 transition-opacity hover:opacity-100 ${
                                    presenceFilter === 'all'
                                      ? 'font-semibold text-neutral-950 dark:text-white'
                                      : 'opacity-65'
                                  }`}
                                >
                                  <span
                                    className="h-2 w-2 border border-neutral-400 bg-neutral-200 dark:border-neutral-600 dark:bg-neutral-800"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {copy.censusOfflineLabel} · {presenceCensus.offline}
                                  </span>
                                </button>
                              </div>
                            </div>

                            <div
                              role="group"
                              aria-label={copy.censusBarLabel}
                              className="mt-2 flex h-1.5 w-full overflow-hidden rounded-[1px] border border-neutral-300/80 bg-neutral-200/70 dark:border-neutral-800 dark:bg-neutral-900"
                            >
                              {presenceCensus.voice > 0 && (
                                <motion.button
                                  type="button"
                                  aria-label={`${copy.presenceVoiceLabel}: ${presenceCensus.voice}`}
                                  initial={false}
                                  animate={{ width: `${presenceCensus.voicePct}%` }}
                                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                                  onClick={() => {
                                    const next = presenceFilter === 'voice' ? 'all' : 'voice';
                                    triggerHaptic(5);
                                    soundEngine.playBrassDetent(next === 'voice' ? 2 : 0);
                                    setPresenceFilter(next);
                                  }}
                                  className="h-full cursor-pointer bg-neutral-950 transition-opacity hover:opacity-85 dark:bg-white"
                                />
                              )}
                              {presenceCensus.onlineOnly > 0 && (
                                <motion.button
                                  type="button"
                                  aria-label={`${copy.presenceOnlineLabel}: ${presenceCensus.onlineTotal}`}
                                  initial={false}
                                  animate={{ width: `${presenceCensus.onlinePct}%` }}
                                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                                  onClick={() => {
                                    const next = presenceFilter === 'online' ? 'all' : 'online';
                                    triggerHaptic(5);
                                    soundEngine.playBrassDetent(next === 'online' ? 1 : 0);
                                    setPresenceFilter(next);
                                  }}
                                  className="h-full cursor-pointer bg-neutral-500 transition-opacity hover:opacity-85 dark:bg-neutral-400"
                                />
                              )}
                              {presenceCensus.offline > 0 && (
                                <motion.button
                                  type="button"
                                  aria-label={`${copy.censusOfflineLabel}: ${presenceCensus.offline}`}
                                  initial={false}
                                  animate={{ width: `${presenceCensus.offlinePct}%` }}
                                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                                  onClick={() => {
                                    if (presenceFilter !== 'all') {
                                      triggerHaptic(5);
                                      soundEngine.playBrassDetent(0);
                                      setPresenceFilter('all');
                                    }
                                  }}
                                  className="h-full cursor-pointer bg-neutral-200 transition-opacity hover:opacity-85 dark:bg-neutral-800"
                                />
                              )}
                            </div>
                          </div>
                        )}

                        {pinnedMembers.length > 0 && !pinnedOnly && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-200/80 pt-3 dark:border-neutral-800/80">
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.12em] text-neutral-500 uppercase dark:text-neutral-400">
                              <Pin className="h-3 w-3 rotate-45" aria-hidden="true" />
                              <span>{copy.pinnedStripTitle}:</span>
                            </span>
                            {pinnedMembers.map((pm) => (
                              <button
                                key={`pinned-chip-${pm.id}`}
                                type="button"
                                onClick={() => {
                                  triggerHaptic(6);
                                  soundEngine.playTapDetent();
                                  if (rosterView === 'hierarchy') {
                                    setCollapsedTiers((prev) => ({
                                      ...prev,
                                      [pm.primaryRole?.trim() || 'Associate']: false,
                                    }));
                                  }
                                  setExpandedId(pm.id);
                                  setSpotlightId(pm.id);
                                  window.setTimeout(() => {
                                    document
                                      .getElementById(`roster-member-${pm.id}`)
                                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }, 80);
                                  window.setTimeout(() => {
                                    setSpotlightId((cur) => (cur === pm.id ? null : cur));
                                  }, 1600);
                                }}
                                className="btn-keycap cursor-pointer gap-1.5 px-2.5 py-1 font-display text-sm font-semibold text-neutral-950 dark:text-white"
                              >
                                <span dir="auto">{pm.displayName}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {compareLeft && !compareRight && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-neutral-900 bg-neutral-950/[0.03] px-3 py-2 dark:border-neutral-400 dark:bg-white/[0.03]">
                            <div className="flex min-w-0 items-center gap-2 text-xs">
                              <Scale className="h-3.5 w-3.5 shrink-0 text-neutral-950 dark:text-white" />
                              <span className="font-mono text-[10px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                                {copy.compareBarTitle}:
                              </span>
                              <span dir="auto" className="truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                                {compareLeft.displayName}
                              </span>
                              <span className="hidden font-mono text-[10px] text-neutral-500 sm:inline">
                                · {copy.compareBarSelectHint}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {members.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const pool = members.filter((m) => m.id !== compareLeft.id);
                                    const pick = pool[Math.floor(Math.random() * pool.length)];
                                    if (pick) {
                                      soundEngine.playCardDraw();
                                      setCompareRight(pick);
                                    }
                                  }}
                                  className="btn-keycap-primary cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase whitespace-nowrap"
                                >
                                  <Shuffle className="h-3 w-3" aria-hidden="true" />
                                  <span>{copy.compareVsRandomLabel}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setCompareLeft(null)}
                                className="btn-keycap cursor-pointer px-2 py-1 font-mono text-[10px] uppercase"
                              >
                                {copy.clearFilterLabel}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isLoading ? (
                      <div className="space-y-4 py-10" aria-busy="true">
                        {[0, 1, 2].map((row) => (
                          <div
                            key={row}
                            className="flex items-center gap-4 border-b border-neutral-200/70 pb-4 dark:border-neutral-800/70"
                          >
                            <div className="h-11 w-11 animate-pulse rounded-full bg-neutral-200 dark:bg-neutral-800 sm:h-14 sm:w-14" />
                            <div className="flex-1 space-y-2">
                              <div className="h-5 w-40 animate-pulse bg-neutral-200 dark:bg-neutral-800" />
                              <div className="h-3 w-28 animate-pulse bg-neutral-200/80 dark:bg-neutral-800/80" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : members.length === 0 ? (
                      <motion.div
                        initial={false}
                        animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                        transition={{ duration: 0.55, delay: isOpen ? 0.52 : 0, ease: [0.22, 1, 0.36, 1] }}
                        className="mx-auto max-w-md py-14 text-center"
                      >
                        <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                          {hasError ? copy.syncErrorHint : copy.waitingSyncTitle}
                        </h2>
                        {!hasError && (
                          <p className="mt-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                            {copy.waitingSyncHint}
                          </p>
                        )}
                        {hasError && onRefresh && (
                          <PhysicalButton
                            onClick={onRefresh}
                            className="btn-keycap mt-5 min-h-[40px] cursor-pointer gap-2 px-5 py-2 font-mono text-xs font-medium tracking-wider uppercase"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                            <span className="relative z-10">{copy.retryLabel}</span>
                          </PhysicalButton>
                        )}
                      </motion.div>
                    ) : filteredMembers.length === 0 ? (
                      <div className="mx-auto max-w-md py-14 text-center">
                        <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                          {copy.noMatchesTitle}
                        </h2>
                        <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
                          {copy.noMatchesHint}
                        </p>
                        <PhysicalButton
                          onClick={() => {
                            soundEngine.playPageTurn();
                            setSearchQuery('');
                            setSelectedRole('ALL');
                            setPresenceFilter('all');
                            setPinnedOnly(false);
                          }}
                          className="btn-keycap mt-5 min-h-[40px] cursor-pointer px-5 py-2 font-mono text-xs font-medium tracking-wider uppercase"
                        >
                          <span className="relative z-10">{copy.clearFilterLabel}</span>
                        </PhysicalButton>
                      </div>
                    ) : rosterView === 'hierarchy' ? (
                      <div className="space-y-6 pt-5 pb-2">
                        {/* Rank Distribution Strip */}
                        {hierarchyTiers.length > 1 && (
                          <div className="border-b border-neutral-200 pb-4 dark:border-neutral-800">
                            <div className="flex items-center justify-between gap-2 pb-2 font-mono text-[10px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                              <span>{copy.rankDistributionLabel}</span>
                              <span className="tabular-nums">{copy.filteredCountLabel(filteredMembers.length, members.length)}</span>
                            </div>
                            <div className="flex h-1.5 w-full overflow-hidden bg-neutral-200 dark:bg-neutral-800">
                              {hierarchyTiers.map((tier, idx) => {
                                const pct = (tier.members.length / Math.max(1, filteredMembers.length)) * 100;
                                const opacityClass =
                                  idx === 0
                                    ? 'bg-neutral-950 dark:bg-white'
                                    : idx === 1
                                      ? 'bg-neutral-700 dark:bg-neutral-300'
                                      : idx === 2
                                        ? 'bg-neutral-500 dark:bg-neutral-500'
                                        : 'bg-neutral-400 dark:bg-neutral-700';
                                return (
                                  <span
                                    key={tier.role}
                                    title={`${tier.role} · ${tier.members.length}`}
                                    style={{ width: `${pct}%` }}
                                    className={`h-full border-e border-white/60 last:border-e-0 dark:border-neutral-950/60 ${opacityClass}`}
                                  />
                                );
                              })}
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10.5px] text-neutral-600 dark:text-neutral-400">
                              {hierarchyTiers.map((tier) => (
                                <span key={tier.role} className="inline-flex items-center gap-1.5 tabular-nums">
                                  <span dir="auto" className="text-neutral-900 dark:text-neutral-200">
                                    {tier.role}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{tier.members.length}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {hierarchyTiers.map((tier, tierIdx) => {
                          const isCollapsed = Boolean(collapsedTiers[tier.role]);
                          return (
                            <section key={tier.role} className="border-b border-neutral-200 pb-4 last:border-b-0 dark:border-neutral-800/90">
                              <button
                                type="button"
                                aria-expanded={!isCollapsed}
                                onClick={() => {
                                  soundEngine.playDossierFold(isCollapsed);
                                  triggerHaptic(5);
                                  setCollapsedTiers((prev) => ({ ...prev, [tier.role]: !isCollapsed }));
                                }}
                                className="flex w-full cursor-pointer items-center justify-between gap-3 py-1.5 text-start transition-colors hover:opacity-80"
                              >
                                <div className="flex min-w-0 items-baseline gap-2.5">
                                  <span className="font-mono text-[10.5px] text-neutral-500 tabular-nums dark:text-neutral-500">
                                    {String(tierIdx + 1).padStart(2, '0')}.
                                  </span>
                                  <h3 dir="auto" className="truncate font-display text-xl font-semibold text-neutral-950 dark:text-white sm:text-2xl">
                                    {tier.role}
                                  </h3>
                                  <span className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                                    · {copy.tierMembersCount(tier.members.length)}
                                  </span>
                                </div>
                                <ChevronDown
                                  aria-hidden="true"
                                  className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 ${
                                    isCollapsed ? '' : 'rotate-180'
                                  }`}
                                />
                              </button>

                              {!isCollapsed && (
                                <ul className="mt-1 divide-y divide-neutral-200/80 border-s border-neutral-300/80 ps-3 dark:divide-neutral-800/80 dark:border-neutral-800 sm:ms-3 sm:ps-5">
                                  {tier.members.map((member, index) => {
                                    const year = formatYear(member.joinedAt);
                                    const fullJoinedDate = formatFullDate(member.joinedAt, lang);
                                    const originalIdx = members.indexOf(member);
                                    const rankNumber = originalIdx >= 0 ? originalIdx + 1 : index + 1;
                                    const isLeader = rankNumber === 1 && tierIdx === 0;
                                    return (
                                      <RosterMemberRow
                                        key={member.id}
                                        member={member}
                                        lang={lang}
                                        index={index}
                                        rankNumber={rankNumber}
                                        isLeader={isLeader}
                                        isOpen={isOpen}
                                        isRtl={isRtl}
                                        isCopied={copiedId === member.id}
                                        isExpanded={expandedId === member.id}
                                        isSpotlighted={spotlightId === member.id}
                                        sinceText={year ? copy.sinceLabel(year) : ''}
                                        fullJoinedDate={fullJoinedDate}
                                        joinedDateLabel={copy.joinedDateLabel}
                                        ranksLabel={copy.ranksLabel}
                                        voiceHoursLabel={copy.voiceHoursLabel}
                                        messagesMetricLabel={copy.messagesMetricLabel}
                                        msgsTodayCount={copy.msgsTodayCount}
                                        inVoiceBadge={copy.inVoiceBadge}
                                        copiedLabel={copy.copiedLabel}
                                        copiedIdLabel={copy.dossierCopiedIdLabel}
                                        copyUsernameHint={copy.copyUsernameHint}
                                        expandDetailsLabel={copy.expandDetailsLabel}
                                        collapseDetailsLabel={copy.collapseDetailsLabel}
                                        issueCredentialLabel={copy.issueCredentialLabel}
                                        copyProfileLinkLabel={copy.copyProfileLinkLabel}
                                        copiedLinkLabel={copy.copiedLinkLabel}
                                        isAdmin={isAdmin}
                                        moderateMemberLabel={copy.moderateMemberLabel}
                                        honorsLabel={copy.honorsLabel}
                                        resolveHonorLabel={resolveHonorLabel}
                                        compareLabel={
                                          compareLeft?.id === member.id
                                            ? copy.compareQueuedBtnLabel
                                            : copy.compareBtnLabel
                                        }
                                        isComparePinned={compareLeft?.id === member.id}
                                        isPinned={pinnedIds.includes(member.id)}
                                        isSelf={claimedMemberId === member.id}
                                        claimedYouLabel={copy.claimedYouLabel}
                                        pinMemberLabel={copy.pinMemberLabel}
                                        unpinMemberLabel={copy.unpinMemberLabel}
                                        onCopy={(m) => void handleCopyUsername(m)}
                                        onToggleExpand={handleToggleExpand}
                                        onInspectCredential={(m) => setCredentialMember(m)}
                                        onCompare={handleTriggerCompare}
                                        onTogglePin={togglePinMember}
                                        onModerate={(m) => {
                                          setModTargetId(m.id);
                                          setActiveTab('mod');
                                          soundEngine.playParchmentFlip(true);
                                        }}
                                      />
                                    );
                                  })}
                                </ul>
                              )}
                            </section>
                          );
                        })}
                      </div>
                    ) : rosterView === 'grid' ? (
                      <div className="grid grid-cols-1 gap-3.5 pt-4 sm:grid-cols-2">
                        {filteredMembers.map((member, index) => {
                          const year = formatYear(member.joinedAt);
                          const originalIdx = members.indexOf(member);
                          const rankNumber = originalIdx >= 0 ? originalIdx + 1 : index + 1;
                          const isLeader =
                            rankNumber === 1 &&
                            selectedRole === 'ALL' &&
                            !searchQuery.trim() &&
                            rosterSort === 'rank';
                          return (
                            <RosterGridCard
                              key={member.id}
                              member={member}
                              lang={lang}
                              index={index}
                              rankNumber={rankNumber}
                              isLeader={isLeader}
                              isCopied={copiedId === member.id}
                              isSpotlighted={spotlightId === member.id}
                              sinceText={year ? copy.sinceLabel(year) : ''}
                              inVoiceBadge={copy.inVoiceBadge}
                              copiedLabel={copy.copiedLabel}
                              copyUsernameHint={copy.copyUsernameHint}
                              issueCredentialLabel={copy.issueCredentialLabel}
                              copyProfileLinkLabel={copy.copyProfileLinkLabel}
                              copiedLinkLabel={copy.copiedLinkLabel}
                              isAdmin={isAdmin}
                              moderateMemberLabel={copy.moderateMemberLabel}
                              compareLabel={
                                compareLeft?.id === member.id
                                  ? copy.compareQueuedBtnLabel
                                  : copy.compareBtnLabel
                              }
                              isComparePinned={compareLeft?.id === member.id}
                              isPinned={pinnedIds.includes(member.id)}
                              isSelf={claimedMemberId === member.id}
                              claimedYouLabel={copy.claimedYouLabel}
                              pinMemberLabel={copy.pinMemberLabel}
                              unpinMemberLabel={copy.unpinMemberLabel}
                              onCopy={(m) => void handleCopyUsername(m)}
                              onInspectCredential={(m) => setCredentialMember(m)}
                              onCompare={handleTriggerCompare}
                              onTogglePin={togglePinMember}
                              onModerate={(m) => {
                                setModTargetId(m.id);
                                setActiveTab('mod');
                                soundEngine.playParchmentFlip(true);
                              }}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <ul className="divide-y divide-neutral-200 pt-2 dark:divide-neutral-800/90">
                        {filteredMembers.map((member, index) => {
                          const year = formatYear(member.joinedAt);
                          const fullJoinedDate = formatFullDate(member.joinedAt, lang);
                          const originalIdx = members.indexOf(member);
                          const rankNumber = originalIdx >= 0 ? originalIdx + 1 : index + 1;
                          const isLeader =
                            rankNumber === 1 &&
                            selectedRole === 'ALL' &&
                            !searchQuery.trim() &&
                            rosterSort === 'rank';
                          return (
                            <RosterMemberRow
                              key={member.id}
                              member={member}
                              lang={lang}
                              index={index}
                              rankNumber={rankNumber}
                              isLeader={isLeader}
                              isOpen={isOpen}
                              isRtl={isRtl}
                              isCopied={copiedId === member.id}
                              isExpanded={expandedId === member.id}
                              isSpotlighted={spotlightId === member.id}
                              sinceText={year ? copy.sinceLabel(year) : ''}
                              fullJoinedDate={fullJoinedDate}
                              joinedDateLabel={copy.joinedDateLabel}
                              ranksLabel={copy.ranksLabel}
                              voiceHoursLabel={copy.voiceHoursLabel}
                              messagesMetricLabel={copy.messagesMetricLabel}
                              msgsTodayCount={copy.msgsTodayCount}
                              inVoiceBadge={copy.inVoiceBadge}
                              copiedLabel={copy.copiedLabel}
                              copiedIdLabel={copy.dossierCopiedIdLabel}
                              copyUsernameHint={copy.copyUsernameHint}
                              expandDetailsLabel={copy.expandDetailsLabel}
                              collapseDetailsLabel={copy.collapseDetailsLabel}
                              issueCredentialLabel={copy.issueCredentialLabel}
                              copyProfileLinkLabel={copy.copyProfileLinkLabel}
                              copiedLinkLabel={copy.copiedLinkLabel}
                              isAdmin={isAdmin}
                              moderateMemberLabel={copy.moderateMemberLabel}
                              honorsLabel={copy.honorsLabel}
                              resolveHonorLabel={resolveHonorLabel}
                              compareLabel={
                                compareLeft?.id === member.id
                                  ? copy.compareQueuedBtnLabel
                                  : copy.compareBtnLabel
                              }
                              isComparePinned={compareLeft?.id === member.id}
                              isPinned={pinnedIds.includes(member.id)}
                              isSelf={claimedMemberId === member.id}
                              claimedYouLabel={copy.claimedYouLabel}
                              pinMemberLabel={copy.pinMemberLabel}
                              unpinMemberLabel={copy.unpinMemberLabel}
                              onCopy={(m) => void handleCopyUsername(m)}
                              onToggleExpand={handleToggleExpand}
                              onInspectCredential={(m) => setCredentialMember(m)}
                              onCompare={handleTriggerCompare}
                              onTogglePin={togglePinMember}
                              onModerate={(m) => {
                                setModTargetId(m.id);
                                setActiveTab('mod');
                                soundEngine.playParchmentFlip(true);
                              }}
                            />
                          );
                        })}
                      </ul>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              </div>

              <motion.div
                initial={false}
                animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                transition={{ duration: 0.45, delay: isOpen ? 0.36 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="mt-6 flex flex-col items-center border-t border-neutral-200 pt-6 text-center dark:border-neutral-800 sm:mt-8 sm:pt-8"
              >
                <p className="text-xs tracking-wide text-neutral-600 dark:text-neutral-400">
                  {copy.discordInviteLabel}
                </p>
                <div className="mt-3 flex max-w-full items-center gap-2">
                  <PhysicalLink
                    href="https://discord.gg/zFkbjJKj4"
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    magneticStrength={3}
                    tiltStrength={8}
                    hapticMs={8}
                    className="btn-keycap min-h-[42px] max-w-full justify-center gap-2 whitespace-nowrap px-4 py-2 font-mono text-[11px] tracking-normal focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:px-5 sm:py-2.5 sm:text-xs sm:tracking-wider"
                  >
                    <span className="relative z-10 truncate">
                      <span className="hidden sm:inline">https://</span>discord.gg/zFkbjJKj4
                    </span>
                    <ArrowUpRight className="relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </PhysicalLink>
                  <PhysicalButton
                    onClick={() => void handleCopyInvite()}
                    magneticStrength={2.5}
                    tiltStrength={8}
                    hapticMs={8}
                    soundMode="none"
                    aria-label={copiedInvite ? copy.copiedLabel : copy.copyInviteLabel}
                    title={copiedInvite ? copy.copiedLabel : copy.copyInviteLabel}
                    className="btn-keycap h-[42px] w-[42px] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                  >
                    {copiedInvite ? (
                      <Check className="relative z-10 h-3.5 w-3.5" />
                    ) : (
                      <Copy className="relative z-10 h-3.5 w-3.5" />
                    )}
                  </PhysicalButton>
                </div>

                {/* Tactile Archival Wax Endorsement Stamp */}
                <div className="mt-7 flex flex-col items-center gap-2 border-t border-neutral-200/70 pt-6 dark:border-neutral-800/70">
                  <motion.button
                    type="button"
                    onPointerDown={handleSealPointerDown}
                    onPointerUp={handleSealPointerUp}
                    onPointerCancel={handleSealPointerCancel}
                    onPointerLeave={handleSealPointerCancel}
                    onClick={handleSealClick}
                    whileHover={prefersReducedMotion || isChargingSeal ? undefined : { scale: 1.07 }}
                    animate={
                      isChargingSeal && !prefersReducedMotion
                        ? { scale: 0.85, x: [-0.8, 0.8, -0.5, 0.5, 0] }
                        : { scale: 1, x: 0 }
                    }
                    transition={
                      isChargingSeal
                        ? { scale: { type: 'spring', stiffness: 420, damping: 18 }, x: { duration: 0.22, repeat: Infinity } }
                        : { type: 'spring', stiffness: 420, damping: 18 }
                    }
                    aria-label={copy.endorseSealAction}
                    title={copy.sealHoldHint}
                    className="archival-wax-impression group relative flex h-14 w-14 touch-none cursor-pointer items-center justify-center rounded-full p-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                  >
                    {isChargingSeal && !prefersReducedMotion && (
                      <motion.span
                        key="seal-charge-halo"
                        aria-hidden="true"
                        initial={{ scale: 1.65, opacity: 0.2 }}
                        animate={{ scale: 1.04, opacity: 0.95 }}
                        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute -inset-1 rounded-full border-2 border-neutral-950/75 dark:border-white/80"
                      />
                    )}
                    {sealPulseCycle > 0 && !prefersReducedMotion && (
                      <>
                        <motion.span
                          key={`stamp-shockwave-a-${sealPulseCycle}`}
                          aria-hidden="true"
                          initial={{ scale: 0.65, opacity: 0.72 }}
                          animate={{ scale: 2.35, opacity: 0 }}
                          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                          className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/60 dark:border-white/70"
                        />
                        <motion.span
                          key={`stamp-shockwave-b-${sealPulseCycle}`}
                          aria-hidden="true"
                          initial={{ scale: 0.8, opacity: 0.4 }}
                          animate={{ scale: 2.9, opacity: 0 }}
                          transition={{ duration: 0.85, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                          className="pointer-events-none absolute inset-0 rounded-full border border-neutral-950/30 dark:border-white/35"
                        />
                      </>
                    )}
                    <motion.img
                      key={`seal-plunge-${sealPulseCycle}`}
                      initial={
                        sealPulseCycle > 0 && !prefersReducedMotion
                          ? { scale: 1.28, rotate: (sealStamps * 17 - 12) % 360 }
                          : false
                      }
                      animate={{ scale: 1, rotate: prefersReducedMotion ? 0 : (sealStamps * 17) % 360 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                      src={fedoraSeal}
                      alt={copy.endorseSealAction}
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-full object-cover grayscale contrast-125"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1.5 rounded-full border border-white/30 dark:border-neutral-950/30"
                    />
                  </motion.button>
                  <button
                    type="button"
                    onClick={handleStampSeal}
                    className="cursor-pointer font-mono text-[10.5px] tracking-[0.16em] text-neutral-600 uppercase tabular-nums transition-colors hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                  >
                    {sealStamps > 0 ? copy.endorsedSealLabel(sealStamps) : copy.endorseSealAction}
                  </button>
                  <span className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-500">
                    {copy.sealHoldHint}
                  </span>
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(5);
                        soundEngine.playDrawerShift(true);
                        setIsDeskGuideOpen(true);
                      }}
                      className="btn-keycap min-h-[32px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-[0.12em] uppercase"
                    >
                      <HelpCircle className="h-3 w-3" aria-hidden="true" />
                      <span>{copy.deskGuideLabel} · ?</span>
                    </button>
                    {onOpenGraphics && (
                      <button
                        type="button"
                        onClick={onOpenGraphics}
                        className="btn-keycap min-h-[32px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-[0.12em] uppercase"
                      >
                        <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                        <span>{copy.graphicsSettingsLabel}</span>
                      </button>
                    )}
                    {onOpenOwnerAuth && (
                      <button
                        type="button"
                        onClick={onOpenOwnerAuth}
                        className={`min-h-[32px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ${
                          isAdmin ? 'btn-keycap-primary' : 'btn-keycap'
                        }`}
                      >
                        <Shield className="h-3 w-3" aria-hidden="true" />
                        <span>{isAdmin ? copy.modDeskLabel : copy.ownerAccessLabel}</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
            {(isResizing || isCustomSized) && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] tracking-[0.14em] text-neutral-600 uppercase tabular-nums dark:text-neutral-300">
                <span>
                  {effectiveOpenWidth}px · {Math.round(customScale * 100)}%
                  {customExtendPx > 0 ? ` · +${customExtendPx}px` : ''}
                </span>
                {isCustomSized && (
                  <button
                    type="button"
                    onClick={handleResetScrollSize}
                    className="inline-flex cursor-pointer items-center gap-1 underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-950 dark:decoration-neutral-600 dark:hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{copy.resetSizeLabel}</span>
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>

        <motion.button
          type="button"
          data-scroll-pull-handle="true"
          onClick={handleRodClick}
          onPointerDown={handlePullPointerDown}
          onPointerMove={handlePullPointerMove}
          onPointerUp={handlePullPointerUp}
          onPointerCancel={handlePullPointerCancel}
          whileHover={{ scale: 1.008 }}
          whileTap={{ scale: 0.992 }}
          transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          aria-label={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          title={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          style={{
            y: bottomRodPullY,
            touchAction: 'manipulation',
          }}
          className="group relative z-20 flex w-full cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          <ScrollFinial
            side="left"
            isResizable={isOpen}
            isActive={activeResizeEdge === 'left'}
            resizeTitle={copy.resizeHint}
            onResizePointerDown={(e) => startEdgeResize('left', e)}
            onResizePointerMove={moveEdgeResize}
            onResizePointerUp={endEdgeResize}
            onDoubleClickReset={handleResetScrollSize}
          />
          <div className="scroll-rod-bottom relative flex h-10 flex-1 items-center justify-center overflow-hidden border-y border-neutral-400 shadow-[0_18px_38px_rgba(0,0,0,0.22)] transition-all duration-200 group-hover:brightness-105 dark:border-neutral-700 dark:shadow-[0_22px_48px_rgba(0,0,0,0.92)] sm:h-11">
            {!prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                style={{
                  y: rodTurnReverseY,
                  backgroundImage:
                    'repeating-linear-gradient(180deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 2px, transparent 2px, transparent 12px)',
                }}
                className="pointer-events-none absolute -inset-y-6 inset-x-0 opacity-65 dark:opacity-45"
              />
            )}
            <motion.span
              key={isOpen ? `bottom-glint-open-${openCycle}` : 'bottom-glint-closed'}
              aria-hidden="true"
              initial={{ y: isOpen ? '120%' : '-120%', opacity: 0 }}
              animate={{
                y: isOpen ? ['120%', '-120%'] : ['-120%', '120%'],
                opacity: [0, 0.55, 0],
              }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-x-0 h-3 bg-gradient-to-b from-transparent via-white/60 to-transparent dark:via-white/35"
            />
            {enableSpotlights && (
              <motion.span
                aria-hidden="true"
                style={{ backgroundImage: rodSheenBg }}
                className="pointer-events-none absolute inset-0 opacity-75"
              />
            )}
            {isPullReady && isOpen && (
              <span className="relative z-10 font-mono text-[10px] tracking-[0.22em] text-neutral-800 uppercase dark:text-neutral-200">
                {copy.pullToCloseHint}
              </span>
            )}
          </div>
          <ScrollFinial
            side="right"
            isResizable={isOpen}
            isActive={activeResizeEdge === 'right'}
            resizeTitle={copy.resizeHint}
            onResizePointerDown={(e) => startEdgeResize('right', e)}
            onResizePointerMove={moveEdgeResize}
            onResizePointerUp={endEdgeResize}
            onDoubleClickReset={handleResetScrollSize}
          />
        </motion.button>

        {/* Weighted plumb-bob pendulum tassel hanging off the open bottom finial */}
        <AnimatePresence>
          {isOpen && (
            <motion.button
              key="scroll-plumb-cord"
              type="button"
              onPointerDown={handlePlumbPointerDown}
              onPointerMove={handlePlumbPointerMove}
              onPointerUp={handlePlumbPointerUp}
              onPointerCancel={handlePlumbPointerCancel}
              initial={{ opacity: 0, scaleY: 0.2 }}
              animate={{ opacity: 1, scaleY: 1 }}
              exit={{ opacity: 0, scaleY: 0.2 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              style={{
                rotateZ: plumbAngleDeg,
                transformOrigin: 'top center',
                touchAction: 'none',
              }}
              aria-label={copy.plumbCordHint}
              title={copy.plumbCordHint}
              className="group/plumb absolute top-full right-3 z-25 flex cursor-grab flex-col items-center px-2 pb-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 active:cursor-grabbing dark:focus-visible:outline-white sm:right-5"
            >
              <span className="h-1.5 w-1.5 rounded-full border border-neutral-500 bg-neutral-300 dark:border-neutral-600 dark:bg-neutral-800" />
              <motion.span
                style={{ height: plumbLineHeightPx }}
                className={`w-px transition-colors ${
                  isPlumbReady
                    ? 'bg-neutral-950 dark:bg-white'
                    : 'bg-neutral-500/80 group-hover/plumb:bg-neutral-950 dark:bg-neutral-600 dark:group-hover/plumb:bg-white'
                }`}
              />
              <motion.span
                animate={isPlumbReady && !prefersReducedMotion ? { scale: 1.25 } : { scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                className={`h-4 w-2.5 border shadow-sm transition-colors [clip-path:polygon(50%_0%,100%_30%,65%_100%,35%_100%,0%_30%)] ${
                  isPlumbReady
                    ? 'border-neutral-950 bg-neutral-950 dark:border-white dark:bg-white'
                    : 'border-neutral-500 bg-gradient-to-b from-neutral-200 via-neutral-400 to-neutral-700 group-hover/plumb:brightness-110 dark:border-neutral-500 dark:from-neutral-300 dark:via-neutral-600 dark:to-neutral-950'
                }`}
              />
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        {!isOpen ? (
          <motion.div
            key="closed-caption"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.46, delay: 0.56 } }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
            style={{
              x: captionX,
              y: captionPullY,
            }}
            className="mt-7 flex flex-col items-center text-center sm:mt-10"
          >
            <PhysicalButton
              onClick={onOpen}
              magneticStrength={4}
              tiltStrength={6}
              hapticMs={10}
              soundMode="none"
              className="cursor-pointer rounded-sm px-4 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
            >
              <h1 className="relative z-10 font-display text-3xl font-semibold tracking-tight text-neutral-950 text-balance transition-opacity duration-200 hover:opacity-80 dark:text-white sm:text-5xl">
                {copy.title}
              </h1>
            </PhysicalButton>

            <div
              aria-hidden="true"
              className="mt-3 flex items-center gap-3 text-neutral-400 dark:text-neutral-600 sm:mt-4"
            >
              <span className="h-px w-8 bg-current" />
              <motion.span
                animate={enableLoops ? { rotate: [45, 135, 45] } : { rotate: 45 }}
                transition={{ duration: 8, repeat: enableLoops ? Infinity : 0, ease: 'easeInOut' }}
                className="h-1.5 w-1.5 border border-current"
              />
              <span className="h-px w-8 bg-current" />
            </div>

            <motion.p
              animate={enableLoops ? { opacity: [0.68, 1, 0.68] } : { opacity: 0.9 }}
              transition={{ duration: 3, repeat: enableLoops ? Infinity : 0, ease: 'easeInOut' }}
              className="mt-3.5 text-[11px] font-medium tracking-[0.14em] text-neutral-700 uppercase dark:text-neutral-400 sm:mt-4 sm:text-xs sm:tracking-[0.22em]"
            >
              {copy.clickToOpen}
            </motion.p>
          </motion.div>
        ) : (
          <motion.p
            key="open-caption"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.36, delay: 0.34 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            className="mt-5 px-2 text-center text-[10px] font-medium tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400 sm:mt-6 sm:text-[11px] sm:tracking-[0.2em]"
          >
            {copy.clickToCloseHint}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isOpen && showBackToTop && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed right-2.5 bottom-3 z-40 sm:right-6 sm:bottom-6"
          >
            <PhysicalButton
              onClick={() => {
                soundEngine.playScrollReturn();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              magneticStrength={2}
              tiltStrength={8}
              hapticMs={6}
              soundMode="none"
              aria-label={copy.backToTopLabel}
              title={copy.backToTopLabel}
              className="btn-keycap relative h-11 w-11 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 44 44"
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              >
                <circle
                  cx="22"
                  cy="22"
                  r="19"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="opacity-15"
                />
                <motion.circle
                  cx="22"
                  cy="22"
                  r="19"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  style={{ pathLength: smoothReadProgress }}
                  className="opacity-85"
                />
              </svg>
              <ArrowUp className="relative z-10 h-4 w-4" />
            </PhysicalButton>
          </motion.div>
        )}
      </AnimatePresence>
      <MemberCredentialModal
        member={credentialMember}
        lang={lang}
        guildName={guildName}
        claimedMemberId={claimedMemberId}
        salutesCount={canAccessHall && credentialMember ? (communityHall.salutes[credentialMember.id] ?? 0) : 0}
        onToggleClaimSelf={toggleClaimSelf}
        onSaluteMember={canAccessHall ? handleSaluteMember : undefined}
        onClose={() => setCredentialMember(null)}
      />
      <MemberCompareModal
        leftMember={compareLeft}
        rightMember={compareRight}
        allMembers={members}
        lang={lang}
        onChangeLeft={(m) => setCompareLeft(m)}
        onChangeRight={(m) => setCompareRight(m)}
        onSwap={() => {
          setCompareLeft(compareRight);
          setCompareRight(compareLeft);
        }}
        onClose={() => {
          setCompareLeft(null);
          setCompareRight(null);
        }}
      />
      <SquadRandomizerModal
        open={isSquadModalOpen}
        lang={lang}
        members={members}
        filteredMembers={filteredMembers}
        pinnedIds={pinnedIds}
        onClose={() => setIsSquadModalOpen(false)}
      />
      <MemberTriviaModal
        open={isTriviaModalOpen}
        lang={lang}
        members={members}
        onClose={() => setIsTriviaModalOpen(false)}
        onInspectMember={(m) => setCredentialMember(m)}
      />
      <FamilyArcadeModal
        open={isArcadeModalOpen}
        lang={lang}
        members={members}
        onClose={() => setIsArcadeModalOpen(false)}
      />
      <MafiaNightModal
        open={isMafiaNightModalOpen}
        lang={lang}
        members={members}
        onClose={() => setIsMafiaNightModalOpen(false)}
      />
      <DeskGuideModal
        open={isDeskGuideOpen}
        lang={lang}
        onClose={() => setIsDeskGuideOpen(false)}
      />
    </div>
  );
}
