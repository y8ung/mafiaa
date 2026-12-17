import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeftRight, Check, Crown, Mic, MessageSquare, Shield, X } from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { getMemberHonors, type HonorId } from '../utils/memberHonors';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface MemberCompareModalProps {
  leftMember: SyndicateMember | null;
  rightMember: SyndicateMember | null;
  allMembers: SyndicateMember[];
  lang: Language;
  onChangeLeft: (member: SyndicateMember) => void;
  onChangeRight: (member: SyndicateMember) => void;
  onSwap: () => void;
  onClose: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function getTenureDays(iso: string | null): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
}

function honorText(id: HonorId, copy: ReturnType<typeof getCopy>): string {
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
}

export function MemberCompareModal({
  leftMember,
  rightMember,
  allMembers,
  lang,
  onChangeLeft,
  onChangeRight,
  onSwap,
  onClose,
}: MemberCompareModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const open = Boolean(leftMember && rightMember);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        soundEngine.playDrawerShift(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const skipMotion = Boolean(prefersReducedMotion) || features.tier === 'low';

  const leftStats = leftMember
    ? {
        tenure: getTenureDays(leftMember.joinedAt),
        msgsTotal:
          leftMember.messagesTotal ??
          leftMember.messagesMonth ??
          leftMember.messagesWeek ??
          leftMember.messagesToday ??
          0,
        msgsToday: leftMember.messagesToday ?? 0,
        voiceTotal:
          leftMember.voiceMinutesTotal ??
          leftMember.voiceMinutesMonth ??
          leftMember.voiceMinutesWeek ??
          leftMember.voiceMinutesToday ??
          0,
        voiceToday: leftMember.voiceMinutesToday ?? 0,
        ranks: leftMember.roles.length,
        honors: getMemberHonors(leftMember),
      }
    : null;

  const rightStats = rightMember
    ? {
        tenure: getTenureDays(rightMember.joinedAt),
        msgsTotal:
          rightMember.messagesTotal ??
          rightMember.messagesMonth ??
          rightMember.messagesWeek ??
          rightMember.messagesToday ??
          0,
        msgsToday: rightMember.messagesToday ?? 0,
        voiceTotal:
          rightMember.voiceMinutesTotal ??
          rightMember.voiceMinutesMonth ??
          rightMember.voiceMinutesWeek ??
          rightMember.voiceMinutesToday ??
          0,
        voiceToday: rightMember.voiceMinutesToday ?? 0,
        ranks: rightMember.roles.length,
        honors: getMemberHonors(rightMember),
      }
    : null;

  const metricRows =
    leftStats && rightStats
      ? [
          {
            key: 'tenure',
            label: copy.compareMetricTenure,
            leftVal: leftStats.tenure,
            rightVal: rightStats.tenure,
            leftDisplay: leftStats.tenure.toLocaleString(),
            rightDisplay: rightStats.tenure.toLocaleString(),
          },
          {
            key: 'msgsTotal',
            label: copy.compareMetricMessagesTotal,
            leftVal: leftStats.msgsTotal,
            rightVal: rightStats.msgsTotal,
            leftDisplay: leftStats.msgsTotal.toLocaleString(),
            rightDisplay: rightStats.msgsTotal.toLocaleString(),
          },
          {
            key: 'msgsToday',
            label: copy.compareMetricMessagesToday,
            leftVal: leftStats.msgsToday,
            rightVal: rightStats.msgsToday,
            leftDisplay: leftStats.msgsToday.toLocaleString(),
            rightDisplay: rightStats.msgsToday.toLocaleString(),
          },
          {
            key: 'voiceTotal',
            label: copy.compareMetricVoiceTotal,
            leftVal: leftStats.voiceTotal,
            rightVal: rightStats.voiceTotal,
            leftDisplay: formatVoiceDuration(leftStats.voiceTotal, lang),
            rightDisplay: formatVoiceDuration(rightStats.voiceTotal, lang),
          },
          {
            key: 'voiceToday',
            label: copy.compareMetricVoiceToday,
            leftVal: leftStats.voiceToday,
            rightVal: rightStats.voiceToday,
            leftDisplay: formatVoiceDuration(leftStats.voiceToday, lang),
            rightDisplay: formatVoiceDuration(rightStats.voiceToday, lang),
          },
          {
            key: 'ranks',
            label: copy.compareMetricRanks,
            leftVal: leftStats.ranks,
            rightVal: rightStats.ranks,
            leftDisplay: String(leftStats.ranks),
            rightDisplay: String(rightStats.ranks),
          },
        ]
      : [];

  return createPortal(
    <AnimatePresence>
      {open && leftMember && rightMember && leftStats && rightStats && (
        <motion.div
          key="compare-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: skipMotion ? 0.08 : 0.2 }}
          onClick={() => {
            soundEngine.playDrawerShift(false);
            onClose();
          }}
          className={`fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-3 sm:p-6 ${
            features.blurAndDeepShadows ? 'backdrop-blur-xs' : ''
          }`}
          role="dialog"
          aria-modal="true"
          aria-label={copy.compareModalTitle}
        >
          <motion.div
            initial={skipMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={
              skipMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 360, damping: 28 }
            }
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-[3px] border border-neutral-400/80 bg-[#fbfaf6] p-4 text-neutral-950 shadow-[0_28px_80px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-[#0d0d10] dark:text-white sm:p-7"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
                  {copy.compareModalTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.compareModalSubheading}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    soundEngine.playBrassDetent(1);
                    onSwap();
                  }}
                  title={copy.compareSwapLabel}
                  className="btn-keycap h-9 cursor-pointer gap-1.5 px-2.5 font-mono text-[10px] tracking-wider uppercase whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.compareSwapLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playDrawerShift(false);
                    onClose();
                  }}
                  aria-label={copy.closeModalLabel}
                  title={copy.closeModalLabel}
                  className="btn-keycap h-9 w-9 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Dual Identity Plates */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(
                [
                  {
                    side: 'left' as const,
                    member: leftMember,
                    honors: leftStats.honors,
                    onPick: onChangeLeft,
                  },
                  {
                    side: 'right' as const,
                    member: rightMember,
                    honors: rightStats.honors,
                    onPick: onChangeRight,
                  },
                ] as const
              ).map(({ side, member, honors, onPick }) => (
                <div
                  key={side}
                  className="space-y-3 rounded-[2px] border border-neutral-300/90 bg-neutral-950/[0.02] p-3.5 dark:border-neutral-800 dark:bg-white/[0.02]"
                >
                  <select
                    aria-label={`Select ${side} member`}
                    value={member.id}
                    onChange={(e) => {
                      const found = allMembers.find((m) => m.id === e.target.value);
                      if (found) {
                        soundEngine.playTapDetent();
                        onPick(found);
                      }
                    }}
                    className="w-full rounded-[2px] border border-neutral-300 bg-[#fbfaf6] px-2.5 py-1.5 font-mono text-[11px] text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
                  >
                    {allMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} (@{m.username})
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-3">
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.displayName}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display text-sm font-semibold text-white dark:border-neutral-300 dark:bg-white dark:text-neutral-950">
                        {getInitials(member.displayName)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p dir="auto" className="truncate font-display text-xl font-semibold">
                        {member.displayName}
                      </p>
                      <p className="truncate font-mono text-[10.5px] text-neutral-600 dark:text-neutral-400">
                        @{member.username} · {member.primaryRole}
                      </p>
                    </div>
                  </div>

                  {honors.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {honors.map((h) => (
                        <span
                          key={h}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-neutral-300 px-2 py-0.5 font-mono text-[9.5px] tracking-wider text-neutral-800 uppercase dark:border-neutral-700 dark:text-neutral-200"
                        >
                          {h === 'high_council' && <Crown className="h-2.5 w-2.5" aria-hidden="true" />}
                          {(h === 'voice_sentinel' || h === 'live_voice') && (
                            <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                          )}
                          {h === 'grand_orator' && (
                            <MessageSquare className="h-2.5 w-2.5" aria-hidden="true" />
                          )}
                          {h === 'veteran' && <Shield className="h-2.5 w-2.5" aria-hidden="true" />}
                          <span>{honorText(h, copy)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Metric-by-metric Comparison Matrix */}
            <div className="mt-5 divide-y divide-neutral-200 border-y border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {metricRows.map((row) => {
                const maxVal = Math.max(row.leftVal, row.rightVal, 1);
                const leftPct = Math.round((row.leftVal / maxVal) * 100);
                const rightPct = Math.round((row.rightVal / maxVal) * 100);
                const leftWins = row.leftVal > row.rightVal;
                const rightWins = row.rightVal > row.leftVal;
                const isTie = row.leftVal === row.rightVal;

                return (
                  <div key={row.key} className="py-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                      <span
                        className={`inline-flex min-w-0 items-center gap-1 font-mono tabular-nums ${
                          leftWins
                            ? 'font-semibold text-neutral-950 dark:text-white'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {leftWins && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{row.leftDisplay}</span>
                      </span>

                      <span className="shrink-0 text-center font-mono text-[9.5px] tracking-[0.1em] text-neutral-500 uppercase dark:text-neutral-400 sm:text-[10px] sm:tracking-[0.14em]">
                        {row.label}
                        {isTie && row.leftVal > 0 ? ` · ${copy.compareTieLabel}` : ''}
                      </span>

                      <span
                        className={`inline-flex min-w-0 items-center justify-end gap-1 font-mono tabular-nums ${
                          rightWins
                            ? 'font-semibold text-neutral-950 dark:text-white'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        <span className="truncate">{row.rightDisplay}</span>
                        {rightWins && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      <div className="flex h-1.5 justify-end overflow-hidden rounded-[1px] bg-neutral-200 dark:bg-neutral-800">
                        <div
                          style={{ width: `${leftPct}%` }}
                          className={`h-full transition-all duration-300 ${
                            leftWins || isTie
                              ? 'bg-neutral-950 dark:bg-white'
                              : 'bg-neutral-400 dark:bg-neutral-600'
                          }`}
                        />
                      </div>
                      <div className="flex h-1.5 justify-start overflow-hidden rounded-[1px] bg-neutral-200 dark:bg-neutral-800">
                        <div
                          style={{ width: `${rightPct}%` }}
                          className={`h-full transition-all duration-300 ${
                            rightWins || isTie
                              ? 'bg-neutral-950 dark:bg-white'
                              : 'bg-neutral-400 dark:bg-neutral-600'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
