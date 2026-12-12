import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  Ban,
  Clock,
  HeadphoneOff,
  Headphones,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Slash,
  UserMinus,
  UserX,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { ModOverviewPayload, SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { AnimatedCounter } from './AnimatedCounter';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

type ModSubView = 'actions' | 'blacklist' | 'audit';

interface ModerationPanelProps {
  lang: Language;
  members: SyndicateMember[];
  initialTargetId?: string | null;
  onClearInitialTarget?: () => void;
  onRefreshRoster: () => void;
}

function isValidSnowflake(id: string): boolean {
  return /^\d{17,20}$/.test(id.trim());
}

function formatModTimestamp(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ModerationPanel({
  lang,
  members,
  initialTargetId = null,
  onClearInitialTarget,
  onRefreshRoster,
}: ModerationPanelProps) {
  const copy = getCopy(lang);
  const [subView, setSubView] = useState<ModSubView>('actions');
  const [overview, setOverview] = useState<ModOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Target selection
  const [memberSearch, setMemberSearch] = useState('');
  const [directIdInput, setDirectIdInput] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [reason, setReason] = useState('');
  const [purgeDays, setPurgeDays] = useState<0 | 1 | 7>(1);
  const [banWithBlacklist, setBanWithBlacklist] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<'kick' | 'ban' | null>(null);

  // Blacklist add form
  const [blId, setBlId] = useState('');
  const [blName, setBlName] = useState('');
  const [blReason, setBlReason] = useState('');
  const [blBanNow, setBlBanNow] = useState(true);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/mod/overview', { credentials: 'include' });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Unable to load moderation overview.');
      }
      const data = (await res.json()) as ModOverviewPayload;
      setOverview(data);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load moderation overview.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (initialTargetId && isValidSnowflake(initialTargetId)) {
      setSelectedTargetId(initialTargetId);
      setSubView('actions');
      setPendingConfirm(null);
      onClearInitialTarget?.();
    } else if (!selectedTargetId && members.length > 0) {
      const nonOwner = members.find((m) => m.id !== overview?.ownerId) ?? members[0];
      if (nonOwner) setSelectedTargetId(nonOwner.id);
    }
  }, [initialTargetId, members, onClearInitialTarget, overview?.ownerId, selectedTargetId]);

  const sortedMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const states = overview?.memberModStates ?? {};
    const filtered = members.filter((m) => {
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.id.includes(q) ||
        m.primaryRole.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const aVc = Boolean(states[a.id]?.inVoice || a.inVoice);
      const bVc = Boolean(states[b.id]?.inVoice || b.inVoice);
      if (aVc !== bVc) return aVc ? -1 : 1;
      const aTo = Boolean(states[a.id]?.communicationDisabledUntil);
      const bTo = Boolean(states[b.id]?.communicationDisabledUntil);
      if (aTo !== bTo) return aTo ? -1 : 1;
      return a.rankOrder - b.rankOrder;
    });
  }, [memberSearch, members, overview?.memberModStates]);

  const targetMember = useMemo(
    () => members.find((m) => m.id === selectedTargetId) ?? null,
    [members, selectedTargetId],
  );

  const targetState = selectedTargetId ? overview?.memberModStates[selectedTargetId] : undefined;
  const isTargetOwner = Boolean(
    overview?.ownerId && selectedTargetId && overview.ownerId === selectedTargetId,
  );
  const inVoice = Boolean(targetState?.inVoice || targetMember?.inVoice);
  const voiceChannel = targetState?.voiceChannelName ?? targetMember?.voiceChannelName ?? null;
  const isMuted = Boolean(targetState?.serverMuted);
  const isDeafened = Boolean(targetState?.serverDeafened);
  const timeoutUntil = targetState?.communicationDisabledUntil ?? null;
  const isBlacklisted = Boolean(
    targetState?.isBlacklisted ||
      overview?.blacklist.some((entry) => entry.userId === selectedTargetId),
  );

  const liveVoiceCount = useMemo(
    () =>
      Object.values(overview?.memberModStates ?? {}).filter((s) => s.inVoice).length ||
      members.filter((m) => m.inVoice).length,
    [members, overview?.memberModStates],
  );

  const timedOutCount = useMemo(
    () =>
      Object.values(overview?.memberModStates ?? {}).filter((s) =>
        Boolean(s.communicationDisabledUntil),
      ).length,
    [overview?.memberModStates],
  );

  const executeModRequest = async (
    actionKey: string,
    url: string,
    method: 'POST' | 'DELETE',
    body: unknown,
    successText: string,
    heavySound = false,
    shouldRefreshRoster = false,
  ) => {
    setBusyAction(actionKey);
    setFeedback(null);
    try {
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Moderation command failed.');
      }
      triggerHaptic(heavySound ? 14 : 8);
      soundEngine.playGavelStrike(heavySound);
      setFeedback({ kind: 'ok', text: successText });
      setPendingConfirm(null);
      await loadOverview();
      if (shouldRefreshRoster) {
        onRefreshRoster();
      }
    } catch (err) {
      soundEngine.playTapDetent();
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Moderation command failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleVoiceToggle = (kind: 'mute' | 'deafen', nextValue: boolean) => {
    if (!selectedTargetId) return;
    void executeModRequest(
      `voice-${kind}`,
      `/api/mod/member/${selectedTargetId}/voice`,
      'POST',
      { [kind]: nextValue, reason: reason.trim() || undefined },
      kind === 'mute'
        ? nextValue
          ? `${copy.modVoiceMute} — OK`
          : `${copy.modVoiceUnmute} — OK`
        : nextValue
          ? `${copy.modVoiceDeafen} — OK`
          : `${copy.modVoiceUndeafen} — OK`,
      false,
      false,
    );
  };

  const handleTimeout = (minutes: number | null) => {
    if (!selectedTargetId) return;
    void executeModRequest(
      `timeout-${minutes ?? 'clear'}`,
      `/api/mod/member/${selectedTargetId}/timeout`,
      'POST',
      { minutes, reason: reason.trim() || undefined },
      minutes ? `${copy.modTimeoutGroupLabel}: ${minutes}m — OK` : `${copy.modTimeoutClear} — OK`,
      minutes !== null && minutes >= 1440,
      false,
    );
  };

  const handleKick = () => {
    if (!selectedTargetId) return;
    void executeModRequest(
      'kick',
      `/api/mod/member/${selectedTargetId}/kick`,
      'POST',
      { reason: reason.trim() || undefined },
      `${copy.modKickLabel} — OK`,
      true,
      true,
    );
  };

  const handleBan = () => {
    if (!selectedTargetId) return;
    void executeModRequest(
      'ban',
      `/api/mod/member/${selectedTargetId}/ban`,
      'POST',
      {
        reason: reason.trim() || undefined,
        deleteMessageDays: purgeDays,
        addToBlacklist: banWithBlacklist,
        targetDisplayName: targetMember?.displayName,
        targetUsername: targetMember?.username,
      },
      `${copy.modBanLabel} — OK`,
      true,
      true,
    );
  };

  const handleAddBlacklist = (e: FormEvent) => {
    e.preventDefault();
    const id = blId.trim();
    if (!isValidSnowflake(id)) {
      setFeedback({
        kind: 'err',
        text: lang === 'ar' ? 'أدخل معرّف ديسكورد صحيح (17-20 رقماً).' : 'Enter a valid 17–20 digit Discord User ID.',
      });
      return;
    }
    void executeModRequest(
      'blacklist-add',
      '/api/mod/blacklist',
      'POST',
      {
        userId: id,
        displayName: blName.trim() || undefined,
        reason: blReason.trim() || undefined,
        banNow: blBanNow,
      },
      `${copy.modBlacklistAddBtn} — OK`,
      true,
      true,
    ).then(() => {
      setBlId('');
      setBlName('');
      setBlReason('');
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="py-6"
    >
      {/* Header + Overview Counters */}
      <div className="border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-neutral-600 uppercase dark:text-neutral-400">
              <Shield className="h-3 w-3" aria-hidden="true" />
              <span>{copy.modDeskLabel}</span>
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
              {copy.modHeading}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.modSubheading}
            </p>
          </div>

          <PhysicalButton
            onClick={() => {
              soundEngine.playPageTurn();
              void loadOverview();
            }}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 self-start border border-neutral-300 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950 sm:self-auto"
          >
            <RefreshCw className={`relative z-10 h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span className="relative z-10">{copy.modRefreshLabel}</span>
          </PhysicalButton>
        </div>

        {overview && !overview.botConfigured && (
          <div className="mt-4 flex items-start gap-2.5 border border-neutral-300 bg-neutral-100/80 px-3.5 py-2.5 text-xs text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900/70 dark:text-neutral-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{copy.modBotMissingWarning}</span>
          </div>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-y-4 border-y border-neutral-200/95 py-3.5 dark:border-neutral-800 sm:mt-5 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-neutral-200/95 sm:py-4 sm:dark:divide-neutral-800">
          <div className="px-2 text-center sm:px-3">
            <dt className="font-mono text-[9.5px] tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.modMetricLiveVoice}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={liveVoiceCount} />
            </dd>
          </div>
          <div className="px-2 text-center sm:px-3">
            <dt className="font-mono text-[9.5px] tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.modMetricTimedOut}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={timedOutCount} />
            </dd>
          </div>
          <div className="px-2 text-center sm:px-3">
            <dt className="font-mono text-[9.5px] tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.modMetricBans}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={overview?.bans.length ?? 0} />
            </dd>
          </div>
          <div className="px-2 text-center sm:px-3">
            <dt className="font-mono text-[9.5px] tracking-[0.1em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px]">
              {copy.modMetricBlacklist}
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
              <AnimatedCounter value={overview?.blacklist.length ?? 0} />
            </dd>
          </div>
        </dl>

        {/* Sub-view Tabs */}
        <div
          role="tablist"
          aria-label="Moderation workspace"
          className="mt-4 flex flex-wrap items-center gap-5"
        >
          {(
            [
              { id: 'actions', label: copy.modSubActions },
              {
                id: 'blacklist',
                label: `${copy.modSubBlacklist} (${overview?.blacklist.length ?? 0})`,
              },
              { id: 'audit', label: `${copy.modSubAudit} (${overview?.auditLog.length ?? 0})` },
            ] as const
          ).map((tab, idx) => {
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (subView !== tab.id) {
                    triggerHaptic(5);
                    soundEngine.playBrassDetent(idx);
                    setSubView(tab.id);
                    setFeedback(null);
                  }
                }}
                className={`relative inline-flex min-h-[38px] cursor-pointer items-center px-0.5 font-mono text-[11px] tracking-[0.14em] uppercase whitespace-nowrap transition-colors ${
                  active
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {active && (
                  <motion.span
                    layoutId="mod-subview-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute right-0 bottom-1 left-0 h-px bg-neutral-950 dark:bg-white"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-4 border px-3.5 py-2.5 font-mono text-[11px] ${
            feedback.kind === 'ok'
              ? 'border-neutral-400 bg-neutral-100/80 text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900/70 dark:text-white'
              : 'border-neutral-900 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sub-view 1: Member Moderation Actions Desk */}
      {subView === 'actions' && (
        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left column: Target Picker */}
          <div className="space-y-3 lg:col-span-5">
            <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modSelectTargetHeading}
            </h3>

            <label className="flex items-center border border-neutral-300 px-3 py-2 focus-within:border-neutral-950 dark:border-neutral-800 dark:focus-within:border-white">
              <Search className="me-2 h-3.5 w-3.5 shrink-0 text-neutral-500" />
              <input
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder={copy.modSearchMembersPlaceholder}
                className="w-full bg-transparent text-xs text-neutral-950 placeholder:text-neutral-500 focus:outline-none dark:text-white"
              />
            </label>

            {/* Quick direct ID target */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isValidSnowflake(directIdInput)) {
                  setSelectedTargetId(directIdInput.trim());
                  setPendingConfirm(null);
                  soundEngine.playTapDetent();
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={directIdInput}
                onChange={(e) => setDirectIdInput(e.target.value)}
                placeholder={copy.modDirectIdPlaceholder}
                dir="ltr"
                className="min-w-0 flex-1 border border-neutral-300 bg-transparent px-3 py-2 font-mono text-[11px] text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-800 dark:text-white dark:focus:border-white"
              />
              <button
                type="submit"
                disabled={!isValidSnowflake(directIdInput)}
                className="shrink-0 cursor-pointer border border-neutral-300 px-3 py-2 font-mono text-[10px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
              >
                {copy.modUseIdButton}
              </button>
            </form>

            <ul className="max-h-[360px] divide-y divide-neutral-200 overflow-y-auto border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {sortedMembers.map((m) => {
                const selected = m.id === selectedTargetId;
                const st = overview?.memberModStates[m.id];
                const vc = Boolean(st?.inVoice || m.inVoice);
                const muted = Boolean(st?.serverMuted);
                const deaf = Boolean(st?.serverDeafened);
                const timedOut = Boolean(st?.communicationDisabledUntil);
                const bl = Boolean(st?.isBlacklisted);

                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setSelectedTargetId(m.id);
                        setPendingConfirm(null);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-start transition-colors ${
                        selected
                          ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                          : 'hover:bg-neutral-950/[0.04] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p dir="auto" className="truncate font-display text-base font-semibold">
                          {m.displayName}
                        </p>
                        <p
                          className={`truncate font-mono text-[10px] ${
                            selected
                              ? 'text-neutral-300 dark:text-neutral-700'
                              : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          @{m.username} · {m.primaryRole}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase">
                        {vc && <Mic className="h-3 w-3" aria-label={copy.inVoiceBadge} />}
                        {muted && <MicOff className="h-3 w-3" aria-label={copy.modStatusMuted} />}
                        {deaf && <HeadphoneOff className="h-3 w-3" aria-label={copy.modStatusDeafened} />}
                        {timedOut && <Clock className="h-3 w-3" aria-label={copy.modMetricTimedOut} />}
                        {bl && <Slash className="h-3 w-3" aria-label={copy.modStatusBlacklisted} />}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right column: Target Moderation Console */}
          <div className="space-y-5 border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5 lg:col-span-7">
            {selectedTargetId ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
                  <div className="min-w-0">
                    <h3
                      dir="auto"
                      className="truncate font-display text-2xl font-semibold text-neutral-950 dark:text-white"
                    >
                      {targetMember?.displayName ?? selectedTargetId}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                      {targetMember && <span>@{targetMember.username}</span>}
                      {targetMember && <span aria-hidden="true">·</span>}
                      <span>{selectedTargetId}</span>
                      {isMuted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-neutral-950 dark:text-white">
                            {copy.modStatusMuted}
                          </span>
                        </>
                      )}
                      {isDeafened && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-neutral-950 dark:text-white">
                            {copy.modStatusDeafened}
                          </span>
                        </>
                      )}
                      {isBlacklisted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-neutral-950 dark:text-white">
                            {copy.modStatusBlacklisted}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Audit Reason */}
                <label className="block space-y-1.5">
                  <span className="block font-mono text-[10px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.modReasonLabel}
                  </span>
                  <input
                    type="text"
                    maxLength={280}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={copy.modReasonPlaceholder}
                    className="w-full border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                </label>

                {/* Voice Mute / Deafen Controls */}
                <div className="space-y-2.5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                      {copy.modVoiceGroupLabel}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                      {inVoice
                        ? copy.modVoiceStatusInVc(voiceChannel || copy.inVoiceBadge)
                        : copy.modVoiceStatusOffline}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle('mute', true)}
                      aria-pressed={isMuted}
                      className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border px-2.5 py-2 font-mono text-[10.5px] tracking-wider uppercase transition-colors disabled:opacity-45 ${
                        isMuted
                          ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                          : 'border-neutral-300 text-neutral-800 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white'
                      }`}
                    >
                      <MicOff className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceMute}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle('mute', false)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border border-neutral-300 px-2.5 py-2 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 disabled:opacity-45 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceUnmute}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle('deafen', true)}
                      aria-pressed={isDeafened}
                      className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border px-2.5 py-2 font-mono text-[10.5px] tracking-wider uppercase transition-colors disabled:opacity-45 ${
                        isDeafened
                          ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                          : 'border-neutral-300 text-neutral-800 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white'
                      }`}
                    >
                      <HeadphoneOff className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceDeafen}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle('deafen', false)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border border-neutral-300 px-2.5 py-2 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 disabled:opacity-45 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceUndeafen}</span>
                    </button>
                  </div>
                </div>

                {/* Timeout Controls */}
                <div className="space-y-2.5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                      {copy.modTimeoutGroupLabel}
                    </span>
                    {timeoutUntil && (
                      <span className="font-mono text-[10px] text-neutral-800 tabular-nums dark:text-neutral-200">
                        {copy.modTimedOutUntil(formatModTimestamp(timeoutUntil, lang))}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { mins: 5, label: copy.modTimeout5m },
                        { mins: 10, label: copy.modTimeout10m },
                        { mins: 60, label: copy.modTimeout1h },
                        { mins: 1440, label: copy.modTimeout1d },
                        { mins: 10080, label: copy.modTimeout7d },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.mins}
                        type="button"
                        disabled={busyAction !== null || isTargetOwner}
                        onClick={() => handleTimeout(preset.mins)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                      >
                        <Clock className="h-3 w-3" />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleTimeout(null)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-neutral-600 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white"
                    >
                      <span>{copy.modTimeoutClear}</span>
                    </button>
                  </div>
                </div>

                {/* Kick & Ban Controls */}
                <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <span className="block font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                    {copy.modBanishGroupLabel}
                  </span>

                  {isTargetOwner ? (
                    <p className="border border-neutral-200 px-3 py-2 font-mono text-[10.5px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                      {copy.modProtectedOwnerLabel}
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 font-mono text-[10.5px]">
                          <span className="text-neutral-600 uppercase dark:text-neutral-400">
                            {copy.modPurgeLabel}:
                          </span>
                          {(
                            [
                              { days: 0, label: copy.modPurgeNone },
                              { days: 1, label: copy.modPurge1d },
                              { days: 7, label: copy.modPurge7d },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.days}
                              type="button"
                              onClick={() => setPurgeDays(opt.days)}
                              className={`cursor-pointer border px-2 py-1 uppercase transition-colors ${
                                purgeDays === opt.days
                                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                  : 'border-neutral-300 text-neutral-700 dark:border-neutral-700 dark:text-neutral-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                          <input
                            type="checkbox"
                            checked={banWithBlacklist}
                            onChange={(e) => setBanWithBlacklist(e.target.checked)}
                            className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                          />
                          <span>{copy.modAlsoBlacklistLabel}</span>
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        {pendingConfirm === 'kick' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={handleKick}
                              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider text-white uppercase dark:border-white dark:bg-white dark:text-neutral-950"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              <span>{copy.modConfirmKickLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="inline-flex min-h-[38px] cursor-pointer items-center border border-neutral-300 px-3 py-2 font-mono text-[10.5px] uppercase dark:border-neutral-700"
                            >
                              {copy.modCancelLabel}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => {
                              soundEngine.playTapDetent();
                              setPendingConfirm('kick');
                            }}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3.5 py-2 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            <span>{copy.modKickLabel}</span>
                          </button>
                        )}

                        {pendingConfirm === 'ban' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={handleBan}
                              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider text-white uppercase dark:border-white dark:bg-white dark:text-neutral-950"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{copy.modConfirmBanLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="inline-flex min-h-[38px] cursor-pointer items-center border border-neutral-300 px-3 py-2 font-mono text-[10.5px] uppercase dark:border-neutral-700"
                            >
                              {copy.modCancelLabel}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => {
                              soundEngine.playTapDetent();
                              setPendingConfirm('ban');
                            }}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-900 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            <span>{copy.modBanLabel}</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Sub-view 2: Permanent Blacklist & Active Server Bans */}
      {subView === 'blacklist' && (
        <div className="mt-5 space-y-6">
          <form
            onSubmit={handleAddBlacklist}
            className="space-y-3 border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
          >
            <h3 className="font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
              {copy.modBlacklistAddHeading}
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                dir="ltr"
                value={blId}
                onChange={(e) => setBlId(e.target.value)}
                placeholder={copy.modBlacklistIdPlaceholder}
                className="border border-neutral-300 bg-transparent px-3 py-2 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
              <input
                type="text"
                maxLength={64}
                value={blName}
                onChange={(e) => setBlName(e.target.value)}
                placeholder={copy.modBlacklistNamePlaceholder}
                className="border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
              <input
                type="text"
                maxLength={280}
                value={blReason}
                onChange={(e) => setBlReason(e.target.value)}
                placeholder={copy.modBlacklistReasonPlaceholder}
                className="border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={blBanNow}
                  onChange={(e) => setBlBanNow(e.target.checked)}
                  className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                />
                <span>{copy.modBlacklistBanNowLabel}</span>
              </label>
              <PhysicalButton
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider text-white uppercase transition-opacity hover:opacity-90 disabled:opacity-45 dark:border-white dark:bg-white dark:text-neutral-950"
              >
                <Slash className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{copy.modBlacklistAddBtn}</span>
              </PhysicalButton>
            </div>
          </form>

          {/* Blacklist Table */}
          <div>
            <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modBlacklistListHeading}
            </h3>
            {overview && overview.blacklist.length > 0 ? (
              <ul className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.blacklist.map((entry) => (
                  <li
                    key={entry.userId}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p dir="auto" className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                        {entry.displayName || entry.username || entry.userId}
                      </p>
                      <p className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                        <span>{entry.userId}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{entry.reason}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatModTimestamp(entry.addedAt, lang)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void executeModRequest(
                            `bl-rem-${entry.userId}`,
                            `/api/mod/blacklist/${entry.userId}`,
                            'DELETE',
                            {},
                            `${copy.modBlacklistRemoveBtn} — OK`,
                            false,
                            false,
                          )
                        }
                        className="cursor-pointer border border-neutral-300 px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-neutral-700 uppercase hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                      >
                        {copy.modBlacklistRemoveBtn}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void executeModRequest(
                            `bl-unban-${entry.userId}`,
                            `/api/mod/blacklist/${entry.userId}?unban=1`,
                            'DELETE',
                            { alsoUnban: true },
                            `${copy.modBlacklistUnbanRemoveBtn} — OK`,
                            false,
                            false,
                          )
                        }
                        className="cursor-pointer border border-neutral-900 px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-neutral-950 uppercase hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                      >
                        {copy.modBlacklistUnbanRemoveBtn}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modBlacklistEmpty}
              </p>
            )}
          </div>

          {/* Active Discord Server Bans */}
          <div>
            <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modServerBansHeading}
            </h3>
            {overview?.bansError ? (
              <p className="border border-neutral-200 px-4 py-4 font-mono text-[11px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {overview.bansError}
              </p>
            ) : overview && overview.bans.length > 0 ? (
              <ul className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.bans.map((ban) => (
                  <li
                    key={ban.userId}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p dir="auto" className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                        {ban.displayName}
                      </p>
                      <p className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-400">
                        @{ban.username} · {ban.userId}
                        {ban.reason ? ` · ${ban.reason}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void executeModRequest(
                          `unban-${ban.userId}`,
                          `/api/mod/ban/${ban.userId}`,
                          'DELETE',
                          { reason: reason.trim() || undefined },
                          `${copy.modUnbanBtn} — OK`,
                          false,
                          false,
                        )
                      }
                      className="shrink-0 cursor-pointer border border-neutral-900 px-3 py-1.5 font-mono text-[10px] tracking-wider text-neutral-950 uppercase hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                    >
                      {copy.modUnbanBtn}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modServerBansEmpty}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 3: Moderation Audit Log */}
      {subView === 'audit' && (
        <div className="mt-5">
          <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
            {copy.modAuditHeading}
          </h3>
          {overview && overview.auditLog.length > 0 ? (
            <ul className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {overview.auditLog.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-medium uppercase text-neutral-950 dark:text-white">
                      <span>{entry.action.replace('_', ' ')}</span>
                      <span aria-hidden="true"> · </span>
                      <span dir="auto" className="normal-case font-display text-base">
                        {entry.targetName}
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400"> ({entry.targetId})</span>
                    </p>
                    <p className="font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
                      <span>{entry.actorName}</span>
                      {entry.detail ? ` · ${entry.detail}` : ''}
                      {entry.reason ? ` · "${entry.reason}"` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                    {formatModTimestamp(entry.createdAt, lang)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border border-neutral-200 px-4 py-8 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
              {copy.modAuditEmpty}
            </p>
          )}
        </div>
      )}
    </motion.div>
  );
}
