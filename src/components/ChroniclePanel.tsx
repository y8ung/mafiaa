import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Award, Check, Copy, Mic } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { ActivityStats, SyndicateMember } from '../types/roster';
import { formatVoiceDuration, formatVoiceHoursSummary } from '../utils/formatVoice';
import { getMemberHonors, type HonorId } from '../utils/memberHonors';
import { soundEngine } from '../utils/soundEngine';
import { AnimatedCounter } from './AnimatedCounter';
import { triggerHaptic } from './PhysicalControl';

interface ChroniclePanelProps {
  lang: Language;
  createdAtIso: string;
  members: SyndicateMember[];
  activityStats?: ActivityStats | null;
  copiedId: string | null;
  onCopyMember: (member: { id: string; username: string }) => void;
  onInspectCredential: (member: SyndicateMember) => void;
  onFilterRole?: (role: string) => void;
}

type TimelineOrder = 'newest' | 'oldest';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatDate(iso: string | null | undefined, lang: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getDaysSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

export function ChroniclePanel({
  lang,
  createdAtIso,
  members,
  activityStats,
  copiedId,
  onCopyMember,
  onInspectCredential,
  onFilterRole,
}: ChroniclePanelProps) {
  const copy = getCopy(lang);
  const isRtl = lang === 'ar';
  const prefersReducedMotion = useReducedMotion();
  const [order, setOrder] = useState<TimelineOrder>('oldest');

  const chronologicalMembers = useMemo(() => {
    const withDates = members
      .map((m) => ({
        member: m,
        joinedMs: m.joinedAt ? Date.parse(m.joinedAt) : Number.NaN,
      }))
      .filter((item) => Number.isFinite(item.joinedMs));

    const sortedOldest = [...withDates].sort((a, b) => a.joinedMs - b.joinedMs);
    const indexed = sortedOldest.map((item, idx) => ({
      ...item,
      inductionNumber: idx + 1,
      daysInFamily: Math.max(0, Math.floor((Date.now() - item.joinedMs) / 86_400_000)),
    }));

    return order === 'newest' ? [...indexed].reverse() : indexed;
  }, [members, order]);

  const milestones = useMemo(() => {
    const withDates = members
      .filter((m) => m.joinedAt && Number.isFinite(Date.parse(m.joinedAt)))
      .sort((a, b) => Date.parse(a.joinedAt!) - Date.parse(b.joinedAt!));

    const earliest = withDates[0] ?? null;
    const newest = withDates[withDates.length - 1] ?? null;

    const topVoice =
      [...members]
        .filter(
          (m) =>
            (m.voiceMinutesTotal ?? m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0) >
            0,
        )
        .sort((a, b) => {
          const bv =
            b.voiceMinutesTotal ?? b.voiceMinutesMonth ?? b.voiceMinutesWeek ?? b.voiceMinutesToday ?? 0;
          const av =
            a.voiceMinutesTotal ?? a.voiceMinutesMonth ?? a.voiceMinutesWeek ?? a.voiceMinutesToday ?? 0;
          return bv - av;
        })[0] ?? null;

    const topSpeaker =
      [...members]
        .filter(
          (m) =>
            (m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0) > 0,
        )
        .sort((a, b) => {
          const bm = b.messagesTotal ?? b.messagesMonth ?? b.messagesWeek ?? b.messagesToday ?? 0;
          const am = a.messagesTotal ?? a.messagesMonth ?? a.messagesWeek ?? a.messagesToday ?? 0;
          return bm - am;
        })[0] ?? null;

    return { earliest, newest, topVoice, topSpeaker };
  }, [members]);

  const avgTenureDays = useMemo(() => {
    if (chronologicalMembers.length === 0) return 0;
    const sum = chronologicalMembers.reduce((acc, item) => acc + item.daysInFamily, 0);
    return Math.round(sum / chronologicalMembers.length);
  }, [chronologicalMembers]);

  const rankBreakdown = useMemo(() => {
    const counts = new Map<string, { role: string; count: number; minRank: number }>();
    for (const m of members) {
      const role = m.primaryRole?.trim() || 'Associate';
      const existing = counts.get(role);
      if (existing) {
        existing.count += 1;
        if (m.rankOrder < existing.minRank) existing.minRank = m.rankOrder;
      } else {
        counts.set(role, { role, count: 1, minRank: m.rankOrder });
      }
    }
    const list = Array.from(counts.values())
      .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.minRank - b.minRank))
      .slice(0, 6);
    const maxCount = Math.max(1, ...list.map((r) => r.count));
    const totalMembers = Math.max(1, members.length);
    return list.map((r) => ({
      ...r,
      barPct: (r.count / maxCount) * 100,
      sharePct: Math.round((r.count / totalMembers) * 100),
    }));
  }, [members]);

  const totalMessages =
    activityStats?.totalMessagesTotal ??
    activityStats?.totalMessagesToday ??
    members.reduce(
      (sum, m) => sum + (m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0),
      0,
    );

  const honorsHall = useMemo(() => {
    const defs: Array<{ id: HonorId; title: string; desc: string }> = [
      { id: 'high_council', title: copy.honorHighCouncil, desc: copy.honorDescHighCouncil },
      { id: 'veteran', title: copy.honorVeteran, desc: copy.honorDescVeteran },
      { id: 'voice_sentinel', title: copy.honorVoiceSentinel, desc: copy.honorDescVoiceSentinel },
      { id: 'grand_orator', title: copy.honorGrandOrator, desc: copy.honorDescGrandOrator },
      { id: 'live_voice', title: copy.honorLiveVoice, desc: copy.honorDescLiveVoice },
    ];
    const total = Math.max(1, members.length);
    return defs.map((def) => {
      const holders = members.filter((m) => getMemberHonors(m).includes(def.id));
      return {
        ...def,
        holders,
        sharePct: Math.round((holders.length / total) * 100),
      };
    });
  }, [copy, members]);

  const totalVoiceMins =
    activityStats?.totalVoiceMinutesTotal ??
    activityStats?.totalVoiceMinutesToday ??
    members.reduce(
      (sum, m) =>
        sum +
        (m.voiceMinutesTotal ??
          m.voiceMinutesMonth ??
          m.voiceMinutesWeek ??
          m.voiceMinutesToday ??
          0),
      0,
    );

  const milestoneCards = [
    milestones.earliest && {
      key: 'earliest',
      kicker: copy.chronicleMilestoneFounding,
      member: milestones.earliest,
      detail: formatDate(milestones.earliest.joinedAt, lang),
    },
    milestones.newest &&
      milestones.newest.id !== milestones.earliest?.id && {
        key: 'newest',
        kicker: copy.chronicleMilestoneNewest,
        member: milestones.newest,
        detail: formatDate(milestones.newest.joinedAt, lang),
      },
    milestones.topSpeaker && {
      key: 'speaker',
      kicker: copy.chronicleMilestoneSpeaker,
      member: milestones.topSpeaker,
      detail: copy.msgsCount(
        milestones.topSpeaker.messagesTotal ??
          milestones.topSpeaker.messagesMonth ??
          milestones.topSpeaker.messagesWeek ??
          milestones.topSpeaker.messagesToday ??
          0,
      ),
    },
    milestones.topVoice && {
      key: 'voice',
      kicker: copy.chronicleMilestoneVoice,
      member: milestones.topVoice,
      detail: formatVoiceDuration(
        milestones.topVoice.voiceMinutesTotal ??
          milestones.topVoice.voiceMinutesMonth ??
          milestones.topVoice.voiceMinutesWeek ??
          milestones.topVoice.voiceMinutesToday ??
          0,
        lang,
      ),
    },
  ].filter(Boolean) as Array<{
    key: string;
    kicker: string;
    member: SyndicateMember;
    detail: string;
  }>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="py-6"
    >
      <div className="border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-neutral-950 text-balance dark:text-white sm:text-3xl">
              {copy.chronicleHeading}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.chronicleSubheading}
            </p>
          </div>
        </div>

        {/* 4-column museum KPI strip */}
        <dl className="mt-4 grid grid-cols-2 border-y border-neutral-200/95 py-3.5 dark:border-neutral-800 sm:mt-5 sm:grid-cols-4 sm:divide-x sm:divide-neutral-200/95 sm:py-4 sm:dark:divide-neutral-800">
          <div className="border-e border-b border-neutral-200/80 px-2 pb-3 text-center dark:border-neutral-800/80 sm:border-e-0 sm:border-b-0 sm:px-3 sm:pb-0">
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.chronicleFoundedLabel}
            </dt>
            <dd className="mt-1 font-display text-xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-2xl">
              {formatDate(createdAtIso, lang)}
            </dd>
            <dd className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
              {copy.daysTenureLabel(getDaysSince(createdAtIso))}
            </dd>
          </div>

          <div className="border-b border-neutral-200/80 px-2 pb-3 text-center dark:border-neutral-800/80 sm:border-b-0 sm:px-3 sm:pb-0">
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.chronicleSwornLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={members.length} />
            </dd>
          </div>

          <div className="border-e border-neutral-200/80 px-2 pt-3 text-center dark:border-neutral-800/80 sm:border-e-0 sm:px-3 sm:pt-0">
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.chronicleAvgTenureLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={avgTenureDays} />
              <span className="ms-1 font-mono text-xs font-normal text-neutral-600 dark:text-neutral-400">
                {lang === 'ar' ? 'ي' : 'd'}
              </span>
            </dd>
          </div>

          <div className="px-2 pt-3 text-center sm:px-3 sm:pt-0">
            <dt className="font-mono text-[9.5px] leading-tight tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.chronicleTotalActivityLabel}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={Math.round(totalMessages)} />
            </dd>
            {totalVoiceMins > 0 && (
              <dd className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                {totalVoiceMins >= 60
                  ? formatVoiceHoursSummary(totalVoiceMins, lang)
                  : formatVoiceDuration(totalVoiceMins, lang)}{' '}
                {lang === 'ar' ? 'فويس' : 'VC'}
              </dd>
            )}
          </div>
        </dl>
      </div>

      {/* Key Family Milestones */}
      {milestoneCards.length > 0 && (
        <section
          aria-label="Milestones"
          className="grid grid-cols-1 gap-3 border-b border-neutral-200 py-5 dark:border-neutral-800 sm:grid-cols-2"
        >
          {milestoneCards.map((item) => (
            <motion.button
              key={item.key}
              type="button"
              onClick={() => {
                triggerHaptic(7);
                soundEngine.playCredentialStamp();
                onInspectCredential(item.member);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') soundEngine.playHoverTick();
              }}
              whileHover={prefersReducedMotion ? undefined : { y: -1.5 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="group flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200/90 bg-neutral-950/[0.015] px-3.5 py-3 text-start shadow-xs transition-colors hover:border-neutral-950/60 hover:bg-neutral-950/[0.035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-800 dark:bg-white/[0.015] dark:hover:border-white/50 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white"
            >
              <div className="flex min-w-0 items-center gap-3">
                {item.member.avatarUrl ? (
                  <img
                    src={item.member.avatarUrl}
                    alt={item.member.displayName}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display text-sm font-semibold text-white dark:border-neutral-300 dark:bg-white dark:text-neutral-950"
                  >
                    {getInitials(item.member.displayName)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                    {item.kicker}
                  </p>
                  <p
                    dir="auto"
                    className="mt-0.5 truncate font-display text-lg font-semibold text-neutral-950 dark:text-white"
                  >
                    {item.member.displayName}
                  </p>
                  <p className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                    {item.member.primaryRole} · {item.detail}
                  </p>
                </div>
              </div>

              <Award
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-neutral-400 transition-colors group-hover:text-neutral-950 dark:text-neutral-600 dark:group-hover:text-white"
              />
            </motion.button>
          ))}
        </section>
      )}

      {/* Rank Ledger Breakdown */}
      {rankBreakdown.length > 1 && (
        <section
          aria-label={copy.chronicleRankBreakdownHeading}
          className="border-b border-neutral-200 py-5 dark:border-neutral-800"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3.5">
            <h3 className="font-mono text-[10.5px] tracking-[0.16em] text-neutral-700 uppercase dark:text-neutral-300">
              {copy.chronicleRankBreakdownHeading}
            </h3>
            <span className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
              {copy.chronicleRankBreakdownHint}
            </span>
          </div>

          <div className="space-y-2.5">
            {rankBreakdown.map((tier, idx) => (
              <button
                key={tier.role}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  soundEngine.playBrassDetent(1);
                  onFilterRole?.(tier.role);
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') soundEngine.playHoverTick();
                }}
                className="group block w-full cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
              >
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span
                    dir="auto"
                    className="truncate font-display text-base font-semibold text-neutral-900 transition-colors group-hover:text-neutral-950 dark:text-neutral-100 dark:group-hover:text-white"
                  >
                    {tier.role}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400">
                    {tier.count} · {tier.sharePct}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[1px] bg-neutral-200/80 dark:bg-neutral-800/80">
                  <motion.div
                    initial={prefersReducedMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: 0.55,
                      delay: Math.min(idx * 0.05, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      width: `${tier.barPct}%`,
                      transformOrigin: isRtl ? 'right' : 'left',
                    }}
                    className="h-full bg-neutral-900 transition-colors group-hover:bg-neutral-950 dark:bg-neutral-300 dark:group-hover:bg-white"
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Family Honors & Distinctions Hall */}
      {members.length > 0 && (
        <section
          aria-label={copy.chronicleHonorsHeading}
          className="border-b border-neutral-200 py-5 dark:border-neutral-800"
        >
          <div className="pb-3.5">
            <h3 className="font-mono text-[10.5px] tracking-[0.16em] text-neutral-700 uppercase dark:text-neutral-300">
              {copy.chronicleHonorsHeading}
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.chronicleHonorsSubheading}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {honorsHall.map((honor) => (
              <div
                key={honor.id}
                className="flex flex-col justify-between gap-2.5 rounded-[2px] border border-neutral-200/90 bg-neutral-950/[0.012] p-3.5 dark:border-neutral-800 dark:bg-white/[0.015]"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                      {honor.title}
                    </h4>
                    <span className="shrink-0 font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                      {honor.holders.length} · {honor.sharePct}%
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-neutral-600 dark:text-neutral-400">
                    {honor.desc}
                  </p>
                </div>

                {honor.holders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-neutral-200/70 pt-2 dark:border-neutral-800/70">
                    <span className="me-1 font-mono text-[9px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                      {copy.honorHoldersLabel}:
                    </span>
                    {honor.holders.slice(0, 4).map((holder) => (
                      <button
                        key={holder.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          soundEngine.playCredentialStamp();
                          onInspectCredential(holder);
                        }}
                        className="cursor-pointer font-mono text-[10px] text-neutral-800 underline decoration-neutral-300 underline-offset-4 transition-colors hover:text-neutral-950 hover:decoration-neutral-950 dark:text-neutral-200 dark:decoration-neutral-700 dark:hover:text-white dark:hover:decoration-white"
                      >
                        {holder.displayName}
                      </button>
                    ))}
                    {honor.holders.length > 4 && (
                      <span className="font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        +{honor.holders.length - 4}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Chronological Induction Timeline */}
      <div className="pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <h3 className="font-mono text-[10.5px] tracking-[0.16em] text-neutral-700 uppercase dark:text-neutral-300">
            {copy.chronicleTimelineHeading}
          </h3>

          <div
            role="tablist"
            aria-label="Chronicle order"
            className="dock-tray"
          >
            {(
              [
                { id: 'oldest', label: copy.chronicleSortOldest },
                { id: 'newest', label: copy.chronicleSortNewest },
              ] as const
            ).map((opt, idx) => {
              const selected = order === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    if (order !== opt.id) {
                      triggerHaptic(5);
                      soundEngine.playBrassDetent(idx);
                      setOrder(opt.id);
                    }
                  }}
                  className={`dock-key cursor-pointer px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap shrink-0 ${
                    selected
                      ? 'text-white dark:text-neutral-950'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="chronicle-order-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="dock-key-pill-active absolute inset-0"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {chronologicalMembers.length === 0 ? (
          <div className="mx-auto max-w-md py-12 text-center">
            <h4 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
              {copy.chronicleEmptyTitle}
            </h4>
            <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.chronicleEmptyHint}
            </p>
          </div>
        ) : (
          <ol className="relative space-y-0 border-s border-neutral-300/90 ps-5 dark:border-neutral-800 sm:ms-3 sm:ps-7">
            {chronologicalMembers.map(({ member, inductionNumber, daysInFamily }, idx) => {
              const isCopied = copiedId === member.id;
              return (
                <motion.li
                  key={member.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: isRtl ? 8 : -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: Math.min(idx * 0.025, 0.35),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="group relative border-b border-neutral-200/80 py-3.5 last:border-b-0 dark:border-neutral-800/80 sm:py-4"
                >
                  {/* Timeline node marker */}
                  <span
                    aria-hidden="true"
                    className={`absolute top-5 h-2 w-2 rounded-full border border-neutral-950 bg-white transition-transform group-hover:scale-125 dark:border-white dark:bg-neutral-950 ${
                      isRtl ? '-right-[24.5px] sm:-right-[32.5px]' : '-left-[24.5px] sm:-left-[32.5px]'
                    }`}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {member.avatarUrl ? (
                        <img
                          src={member.avatarUrl}
                          alt={member.displayName}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display text-xs font-semibold text-white dark:border-neutral-300 dark:bg-white dark:text-neutral-950"
                        >
                          {getInitials(member.displayName)}
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-mono text-[10px] tracking-[0.12em] text-neutral-500 uppercase tabular-nums dark:text-neutral-500">
                            {copy.chronicleInductionIndex(inductionNumber)}
                          </span>
                          <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                            ·
                          </span>
                          <span className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                            {formatDate(member.joinedAt, lang)}
                          </span>
                        </div>
                        <h4
                          dir="auto"
                          className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white sm:text-xl"
                        >
                          {member.displayName}
                        </h4>
                        <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                          <span dir="auto" className="font-medium uppercase">
                            {member.primaryRole}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {copy.daysTenureLabel(daysInFamily)}
                          </span>
                          {member.inVoice && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono text-neutral-950 dark:text-white">
                                <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>{member.voiceChannelName || copy.inVoiceBadge}</span>
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(7);
                          soundEngine.playCredentialStamp();
                          onInspectCredential(member);
                        }}
                        className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                      >
                        <Award className="h-3 w-3" aria-hidden="true" />
                        <span>{copy.issueCredentialLabel}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onCopyMember({ id: member.id, username: member.username })}
                        aria-label={copy.copyUsernameHint}
                        title={copy.copyUsernameHint}
                        className="btn-keycap h-[34px] w-[34px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
                      >
                        {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        )}
      </div>
    </motion.div>
  );
}
