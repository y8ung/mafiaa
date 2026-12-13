import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Ban,
  CheckSquare,
  Clock,
  Download,
  HeadphoneOff,
  Headphones,
  Megaphone,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Slash,
  Square,
  Tag,
  UserCog,
  UserMinus,
  UserX,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { ModAuditAction, ModOverviewPayload, SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { AnimatedCounter } from './AnimatedCounter';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

type ModSubView = 'actions' | 'rooms' | 'blacklist' | 'audit';
type AuditFilterCategory = 'all' | 'voice' | 'timeout' | 'expel' | 'roles_nick' | 'strikes' | 'decree';
type BatchActionKind = 'mute' | 'unmute' | 'timeout_10m' | 'timeout_1h' | 'kick' | 'ban_blacklist';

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

function matchesAuditCategory(action: ModAuditAction, filter: AuditFilterCategory): boolean {
  if (filter === 'all') return true;
  if (filter === 'voice') {
    return (
      action === 'mute' ||
      action === 'unmute' ||
      action === 'deafen' ||
      action === 'undeafen' ||
      action === 'vc_disconnect' ||
      action === 'vc_move' ||
      action === 'vc_room_mute' ||
      action === 'vc_room_unmute'
    );
  }
  if (filter === 'timeout') return action === 'timeout' || action === 'untimeout';
  if (filter === 'expel') {
    return (
      action === 'kick' ||
      action === 'ban' ||
      action === 'unban' ||
      action === 'blacklist_add' ||
      action === 'blacklist_remove' ||
      action === 'batch_action'
    );
  }
  if (filter === 'roles_nick') {
    return action === 'nick_change' || action === 'role_add' || action === 'role_remove';
  }
  if (filter === 'strikes') return action === 'warning_add' || action === 'warning_remove';
  if (filter === 'decree') return action === 'announcement_set' || action === 'announcement_clear';
  return true;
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

  // Target selection & single-member actions
  const [memberSearch, setMemberSearch] = useState('');
  const [directIdInput, setDirectIdInput] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [reason, setReason] = useState('');
  const [purgeDays, setPurgeDays] = useState<0 | 1 | 7>(1);
  const [banWithBlacklist, setBanWithBlacklist] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<'kick' | 'ban' | null>(null);

  // New Actions Desk controls: VC move, Nickname, Warnings/Strikes, Batch mode
  const [moveChannelId, setMoveChannelId] = useState('');
  const [nickInput, setNickInput] = useState('');
  const [warnSeverity, setWarnSeverity] = useState<'notice' | 'strike' | 'final'>('strike');
  const [warnReason, setWarnReason] = useState('');
  const [batchMode, setBatchMode] = useState(false);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [pendingBatchDanger, setPendingBatchDanger] = useState<'kick' | 'ban_blacklist' | null>(null);

  // Decree editor
  const [decreeTitle, setDecreeTitle] = useState('');
  const [decreeBody, setDecreeBody] = useState('');
  const [decreeHydrated, setDecreeHydrated] = useState(false);

  // Audit filters
  const [auditFilter, setAuditFilter] = useState<AuditFilterCategory>('all');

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

  useEffect(() => {
    const m = members.find((item) => item.id === selectedTargetId);
    setNickInput(m?.nickname ?? '');
  }, [members, selectedTargetId]);

  useEffect(() => {
    if (!overview || decreeHydrated) return;
    if (overview.announcement) {
      setDecreeTitle(overview.announcement.title);
      setDecreeBody(overview.announcement.body);
    }
    setDecreeHydrated(true);
  }, [decreeHydrated, overview]);

  useEffect(() => {
    if (!moveChannelId && overview && overview.voiceChannels.length > 0) {
      setMoveChannelId(overview.voiceChannels[0].id);
    }
  }, [moveChannelId, overview]);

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

  const targetWarnings = useMemo(
    () => (overview?.warnings ?? []).filter((w) => w.userId === selectedTargetId),
    [overview?.warnings, selectedTargetId],
  );
  const targetWarningCount = targetState?.warningCount ?? targetWarnings.length;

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

  const voiceRooms = useMemo(() => {
    const memberById = new Map(members.map((m) => [m.id, m]));
    const roomsMap = new Map<
      string,
      {
        channelId: string | null;
        channelName: string;
        occupants: Array<{
          userId: string;
          displayName: string;
          username: string;
          serverMuted: boolean;
          serverDeafened: boolean;
          isOwner: boolean;
        }>;
      }
    >();

    for (const ch of overview?.voiceChannels ?? []) {
      roomsMap.set(ch.id, {
        channelId: ch.id,
        channelName: ch.name,
        occupants: [],
      });
    }

    for (const [userId, state] of Object.entries(overview?.memberModStates ?? {})) {
      if (!state.inVoice) continue;
      const member = memberById.get(userId);
      const chId = state.voiceChannelId || null;
      const key = chId || `name:${state.voiceChannelName || 'Voice'}`;
      let room = roomsMap.get(key);
      if (!room) {
        room = {
          channelId: chId,
          channelName: state.voiceChannelName || copy.inVoiceBadge,
          occupants: [],
        };
        roomsMap.set(key, room);
      }
      room.occupants.push({
        userId,
        displayName: member?.displayName ?? userId,
        username: member?.username ?? userId,
        serverMuted: state.serverMuted,
        serverDeafened: state.serverDeafened,
        isOwner: Boolean(overview?.ownerId && overview.ownerId === userId),
      });
    }

    return Array.from(roomsMap.values()).sort((a, b) => {
      if (a.occupants.length !== b.occupants.length) return b.occupants.length - a.occupants.length;
      return a.channelName.localeCompare(b.channelName);
    });
  }, [copy.inVoiceBadge, members, overview?.memberModStates, overview?.ownerId, overview?.voiceChannels]);

  const filteredAuditEntries = useMemo(
    () =>
      (overview?.auditLog ?? []).filter((entry) =>
        matchesAuditCategory(entry.action, auditFilter),
      ),
    [auditFilter, overview?.auditLog],
  );

  const executeModRequest = async (
    actionKey: string,
    url: string,
    method: 'POST' | 'DELETE',
    body: unknown,
    successText: string,
    heavySound = false,
    shouldRefreshRoster = false,
  ): Promise<boolean> => {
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
      setPendingBatchDanger(null);
      await loadOverview();
      if (shouldRefreshRoster) {
        onRefreshRoster();
      }
      return true;
    } catch (err) {
      soundEngine.playTapDetent();
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Moderation command failed.',
      });
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handleVoiceToggle = (
    userId: string,
    kind: 'mute' | 'deafen',
    nextValue: boolean,
  ) => {
    if (!userId) return;
    void executeModRequest(
      `voice-${userId}-${kind}`,
      `/api/mod/member/${userId}/voice`,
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

  const handleVcControl = (userId: string, action: 'disconnect' | 'move', destChannelId?: string) => {
    if (!userId) return;
    const ch = overview?.voiceChannels.find((c) => c.id === destChannelId);
    void executeModRequest(
      `vc-${userId}-${action}`,
      `/api/mod/member/${userId}/vc-control`,
      'POST',
      {
        action,
        channelId: destChannelId,
        channelName: ch?.name,
        reason: reason.trim() || undefined,
      },
      action === 'disconnect' ? `${copy.modVcDisconnectBtn} — OK` : `${copy.modVcMoveBtn} — OK`,
      false,
      true,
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

  const handleNicknameSave = (clear = false) => {
    if (!selectedTargetId) return;
    const nextNick = clear ? '' : nickInput.trim();
    void executeModRequest(
      clear ? 'nick-clear' : 'nick-save',
      `/api/mod/member/${selectedTargetId}/nickname`,
      'POST',
      { nickname: nextNick, reason: reason.trim() || undefined },
      clear ? `${copy.modNickClearBtn} — OK` : `${copy.modNickSaveBtn} — OK`,
      false,
      true,
    );
  };

  const handleRoleToggle = (roleId: string, roleName: string, currentlyHas: boolean) => {
    if (!selectedTargetId) return;
    void executeModRequest(
      `role-${roleId}`,
      `/api/mod/member/${selectedTargetId}/role`,
      'POST',
      { roleId, roleName, assign: !currentlyHas, reason: reason.trim() || undefined },
      `${!currentlyHas ? '+' : '-'} ${roleName} — OK`,
      false,
      true,
    );
  };

  const handleIssueWarning = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId || !warnReason.trim()) return;
    const ok = await executeModRequest(
      'warning-add',
      `/api/mod/member/${selectedTargetId}/warning`,
      'POST',
      {
        severity: warnSeverity,
        reason: warnReason.trim(),
        displayName: targetMember?.displayName,
      },
      `${copy.modWarnIssueBtn} — OK`,
      warnSeverity === 'final',
      false,
    );
    if (ok) {
      setWarnReason('');
    }
  };

  const handleRevokeWarning = (warningId: string) => {
    void executeModRequest(
      `warning-del-${warningId}`,
      `/api/mod/warning/${encodeURIComponent(warningId)}`,
      'DELETE',
      {},
      `${copy.modWarnRevokeBtn} — OK`,
      false,
      false,
    );
  };

  const toggleBatchMember = (memberId: string) => {
    soundEngine.playTapDetent();
    setSelectedBatchIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
    setPendingBatchDanger(null);
  };

  const handleBatchAction = async (action: BatchActionKind) => {
    if (selectedBatchIds.length === 0) return;
    const isDestructive = action === 'kick' || action === 'ban_blacklist';
    const ok = await executeModRequest(
      `batch-${action}`,
      '/api/mod/batch',
      'POST',
      {
        userIds: selectedBatchIds,
        action,
        reason: reason.trim() || undefined,
      },
      `${copy.modBatchHeading} — OK`,
      isDestructive,
      isDestructive,
    );
    if (ok && isDestructive) {
      setSelectedBatchIds([]);
    }
  };

  const handleRoomMuteSweep = (channelId: string, channelName: string, mute: boolean) => {
    void executeModRequest(
      `room-${channelId}-${mute ? 'mute' : 'unmute'}`,
      `/api/mod/voice-room/${channelId}/mute`,
      'POST',
      { mute, channelName, reason: reason.trim() || undefined },
      `${channelName}: ${mute ? copy.modRoomMuteAll : copy.modRoomUnmuteAll} — OK`,
      false,
      false,
    );
  };

  const handleSaveDecree = async (e: FormEvent) => {
    e.preventDefault();
    if (!decreeTitle.trim() && !decreeBody.trim()) return;
    await executeModRequest(
      'decree-save',
      '/api/mod/announcement',
      'POST',
      { title: decreeTitle.trim(), body: decreeBody.trim() },
      `${copy.modDecreePublishBtn} — OK`,
      false,
      true,
    );
  };

  const handleClearDecree = async () => {
    const ok = await executeModRequest(
      'decree-clear',
      '/api/mod/announcement',
      'POST',
      { clear: true },
      `${copy.modDecreeClearBtn} — OK`,
      false,
      true,
    );
    if (ok) {
      setDecreeTitle('');
      setDecreeBody('');
    }
  };

  const handleExportAuditJson = () => {
    if (!overview) return;
    soundEngine.playCopyChime();
    const payload = {
      exportedAt: new Date().toISOString(),
      guildId: overview.guildId,
      auditLog: overview.auditLog,
      warnings: overview.warnings,
      blacklist: overview.blacklist,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mafiaregistry-audit-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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

  const handleAddBlacklist = async (e: FormEvent) => {
    e.preventDefault();
    const id = blId.trim();
    if (!isValidSnowflake(id)) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'ar'
            ? 'أدخل معرّف ديسكورد صحيح (17-20 رقماً).'
            : 'Enter a valid 17–20 digit Discord User ID.',
      });
      return;
    }
    const ok = await executeModRequest(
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
    );
    if (ok) {
      setBlId('');
      setBlName('');
      setBlReason('');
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
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 self-start border border-neutral-300 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950 sm:self-auto"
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
                id: 'rooms',
                label:
                  liveVoiceCount > 0
                    ? `${copy.modSubRooms} (${liveVoiceCount})`
                    : copy.modSubRooms,
              },
              {
                id: 'blacklist',
                label: `${copy.modSubBlacklist} (${overview?.blacklist.length ?? 0})`,
              },
              {
                id: 'audit',
                label: `${copy.modSubAudit} (${overview?.auditLog.length ?? 0})`,
              },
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
                className={`relative inline-flex min-h-[38px] shrink-0 cursor-pointer items-center px-0.5 font-mono text-[11px] tracking-[0.14em] uppercase whitespace-nowrap transition-colors ${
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
          {/* Left column: Target Picker + Batch Toggle */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                {copy.modSelectTargetHeading}
              </h3>
              <div className="flex items-center gap-2">
                {batchMode && selectedBatchIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBatchIds([]);
                      setPendingBatchDanger(null);
                    }}
                    className="cursor-pointer font-mono text-[10px] tracking-wider text-neutral-600 uppercase underline underline-offset-4 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                  >
                    {copy.modBatchClearLabel} ({selectedBatchIds.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTapDetent();
                    setBatchMode((prev) => !prev);
                    setPendingBatchDanger(null);
                  }}
                  aria-pressed={batchMode}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors ${
                    batchMode
                      ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                      : 'border-neutral-300 text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white'
                  }`}
                >
                  {batchMode ? (
                    <CheckSquare className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Square className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{copy.modBatchToggleLabel}</span>
                </button>
              </div>
            </div>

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
                className="shrink-0 cursor-pointer border border-neutral-300 px-3 py-2 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
              >
                {copy.modUseIdButton}
              </button>
            </form>

            <ul className="max-h-[460px] divide-y divide-neutral-200 overflow-y-auto border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {sortedMembers.map((m) => {
                const selected = m.id === selectedTargetId;
                const isOwnerMember = Boolean(overview?.ownerId && overview.ownerId === m.id);
                const checked = selectedBatchIds.includes(m.id);
                const st = overview?.memberModStates[m.id];
                const vc = Boolean(st?.inVoice || m.inVoice);
                const muted = Boolean(st?.serverMuted);
                const deaf = Boolean(st?.serverDeafened);
                const timedOut = Boolean(st?.communicationDisabledUntil);
                const bl = Boolean(st?.isBlacklisted);
                const strikes = st?.warningCount ?? 0;

                return (
                  <li key={m.id} className="flex items-stretch">
                    {batchMode && (
                      <button
                        type="button"
                        disabled={isOwnerMember}
                        onClick={() => toggleBatchMember(m.id)}
                        aria-label={`Select ${m.displayName}`}
                        className="flex shrink-0 cursor-pointer items-center justify-center border-e border-neutral-200 px-2.5 text-neutral-700 transition-colors hover:bg-neutral-950/[0.04] disabled:cursor-not-allowed disabled:opacity-30 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-white/[0.04]"
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-neutral-950 dark:text-white" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setSelectedTargetId(m.id);
                        setPendingConfirm(null);
                      }}
                      className={`flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-start transition-colors ${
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
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] tabular-nums uppercase">
                        {strikes > 0 && (
                          <span title={copy.modWarnCountBadge(strikes)} className="font-semibold">
                            !{strikes}
                          </span>
                        )}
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

          {/* Right column: Batch Workspace (if active) + Target Moderation Console */}
          <div className="space-y-5 border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5 lg:col-span-7">
            {/* Batch Multi-Member Enforcement Bar */}
            {batchMode && selectedBatchIds.length > 0 && (
              <div className="space-y-3 border border-neutral-900 bg-neutral-950/[0.03] p-3.5 dark:border-neutral-400 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                    {copy.modBatchHeading} · {copy.modBatchSelectedCount(selectedBatchIds.length)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBatchIds([]);
                      setPendingBatchDanger(null);
                    }}
                    className="cursor-pointer font-mono text-[10px] tracking-wider text-neutral-600 uppercase underline underline-offset-4 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                  >
                    {copy.modBatchClearLabel}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('mute')}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-45 dark:border-neutral-700 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                  >
                    <MicOff className="h-3 w-3" />
                    <span>{copy.modBatchMute}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('unmute')}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-45 dark:border-neutral-700 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                  >
                    <Mic className="h-3 w-3" />
                    <span>{copy.modBatchUnmute}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('timeout_10m')}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-45 dark:border-neutral-700 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                  >
                    <Clock className="h-3 w-3" />
                    <span>{copy.modBatchTimeout10m}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('timeout_1h')}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-45 dark:border-neutral-700 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                  >
                    <Clock className="h-3 w-3" />
                    <span>{copy.modBatchTimeout1h}</span>
                  </button>

                  {pendingBatchDanger ? (
                    <>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleBatchAction(pendingBatchDanger)}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3 py-1 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap text-white uppercase dark:border-white dark:bg-white dark:text-neutral-950"
                      >
                        <Ban className="h-3 w-3" />
                        <span>{copy.modBatchConfirmDanger}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingBatchDanger(null)}
                        className="inline-flex min-h-[34px] cursor-pointer items-center border border-neutral-300 px-2.5 py-1 font-mono text-[10px] whitespace-nowrap uppercase dark:border-neutral-700"
                      >
                        {copy.modCancelLabel}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setPendingBatchDanger('kick');
                        }}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors hover:border-neutral-950 dark:border-neutral-700 dark:hover:border-white"
                      >
                        <UserMinus className="h-3 w-3" />
                        <span>{copy.modBatchKick}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setPendingBatchDanger('ban_blacklist');
                        }}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-neutral-900 px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                      >
                        <UserX className="h-3 w-3" />
                        <span>{copy.modBatchBanBlacklist}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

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
                      {targetWarningCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-neutral-950 dark:text-white">
                            {copy.modWarnCountBadge(targetWarningCount)}
                          </span>
                        </>
                      )}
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

                {targetWarningCount >= 3 && !isTargetOwner && (
                  <div className="flex items-start gap-2 border border-neutral-900 bg-neutral-950/[0.04] px-3 py-2 font-mono text-[10.5px] text-neutral-950 dark:border-neutral-300 dark:bg-white/[0.04] dark:text-white">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.modWarnThresholdAlert(targetWarningCount)}</span>
                  </div>
                )}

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

                {/* Voice Mute / Deafen / Disconnect / Move Controls */}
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
                      onClick={() => handleVoiceToggle(selectedTargetId, 'mute', true)}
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
                      onClick={() => handleVoiceToggle(selectedTargetId, 'mute', false)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border border-neutral-300 px-2.5 py-2 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 disabled:opacity-45 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceUnmute}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle(selectedTargetId, 'deafen', true)}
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
                      onClick={() => handleVoiceToggle(selectedTargetId, 'deafen', false)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border border-neutral-300 px-2.5 py-2 font-mono text-[10.5px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 disabled:opacity-45 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceUndeafen}</span>
                    </button>
                  </div>

                  {/* Disconnect & Move VC Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyAction !== null || !inVoice}
                      onClick={() => handleVcControl(selectedTargetId, 'disconnect')}
                      className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                      <span>{copy.modVcDisconnectBtn}</span>
                    </button>

                    {overview && overview.voiceChannels.length > 0 && (
                      <div className="flex min-w-[220px] flex-1 items-center gap-2">
                        <select
                          aria-label={copy.modVcMoveLabel}
                          value={moveChannelId}
                          onChange={(e) => setMoveChannelId(e.target.value)}
                          className="min-h-[36px] min-w-0 flex-1 border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-[10.5px] text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
                        >
                          <option value="">{copy.modVcMovePlaceholder}</option>
                          {overview.voiceChannels.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {ch.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyAction !== null || !inVoice || !isValidSnowflake(moveChannelId)}
                          onClick={() => handleVcControl(selectedTargetId, 'move', moveChannelId)}
                          className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                        >
                          <ArrowRightLeft className="h-3 w-3" />
                          <span>{copy.modVcMoveBtn}</span>
                        </button>
                      </div>
                    )}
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
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                      >
                        <Clock className="h-3 w-3" />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleTimeout(null)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap text-neutral-600 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white"
                    >
                      <span>{copy.modTimeoutClear}</span>
                    </button>
                  </div>
                </div>

                {/* Server Nickname & Discord Roles */}
                <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                    <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.modNickGroupLabel}</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      maxLength={32}
                      value={nickInput}
                      onChange={(e) => setNickInput(e.target.value)}
                      placeholder={copy.modNickPlaceholder}
                      className="min-w-[180px] flex-1 border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null || !nickInput.trim()}
                      onClick={() => handleNicknameSave(false)}
                      className="shrink-0 cursor-pointer border border-neutral-300 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
                    >
                      {copy.modNickSaveBtn}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleNicknameSave(true)}
                      className="shrink-0 cursor-pointer border border-neutral-300 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-600 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white"
                    >
                      {copy.modNickClearBtn}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                      <Tag className="h-3 w-3" aria-hidden="true" />
                      <span>{copy.modRolesGroupLabel}</span>
                    </span>
                    {overview && overview.roles.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {overview.roles.slice(0, 20).map((role) => {
                          const hasRole = Boolean(targetMember?.roles.includes(role.name));
                          return (
                            <button
                              key={role.id}
                              type="button"
                              disabled={busyAction !== null || (isTargetOwner && hasRole)}
                              onClick={() => handleRoleToggle(role.id, role.name, hasRole)}
                              aria-pressed={hasRole}
                              className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 font-mono text-[10px] tracking-wide whitespace-nowrap transition-colors disabled:opacity-40 ${
                                hasRole
                                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                  : 'border-neutral-300 text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white'
                              }`}
                            >
                              <span>{hasRole ? '✓' : '+'}</span>
                              <span>{role.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                        {copy.modRolesEmpty}
                      </p>
                    )}
                  </div>
                </div>

                {/* Member Strikes & Warnings */}
                <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                      {copy.modWarnGroupLabel}
                    </span>
                    {targetWarningCount > 0 && (
                      <span className="font-mono text-[10px] font-semibold text-neutral-800 tabular-nums uppercase dark:text-neutral-200">
                        {copy.modWarnCountBadge(targetWarningCount)}
                      </span>
                    )}
                  </div>

                  {!isTargetOwner && (
                    <form onSubmit={(e) => void handleIssueWarning(e)} className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'notice', label: copy.modWarnSeverityNotice },
                            { id: 'strike', label: copy.modWarnSeverityStrike },
                            { id: 'final', label: copy.modWarnSeverityFinal },
                          ] as const
                        ).map((sev) => (
                          <button
                            key={sev.id}
                            type="button"
                            onClick={() => setWarnSeverity(sev.id)}
                            className={`cursor-pointer border px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors ${
                              warnSeverity === sev.id
                                ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                : 'border-neutral-300 text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white'
                            }`}
                          >
                            {sev.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          maxLength={280}
                          value={warnReason}
                          onChange={(e) => setWarnReason(e.target.value)}
                          placeholder={copy.modWarnReasonPlaceholder}
                          className="min-w-[200px] flex-1 border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                        />
                        <button
                          type="submit"
                          disabled={busyAction !== null || !warnReason.trim()}
                          className="shrink-0 cursor-pointer border border-neutral-900 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                        >
                          {copy.modWarnIssueBtn}
                        </button>
                      </div>
                    </form>
                  )}

                  {targetWarnings.length > 0 && (
                    <ul className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                      {targetWarnings.map((w) => (
                        <li
                          key={w.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-[10px] font-semibold uppercase text-neutral-900 dark:text-neutral-100">
                              <span>
                                {w.severity === 'notice'
                                  ? copy.modWarnSeverityNotice
                                  : w.severity === 'final'
                                    ? copy.modWarnSeverityFinal
                                    : copy.modWarnSeverityStrike}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-normal text-neutral-500 tabular-nums dark:text-neutral-400">
                                {formatModTimestamp(w.issuedAt, lang)}
                              </span>
                            </p>
                            <p dir="auto" className="text-neutral-800 dark:text-neutral-200">
                              {w.reason}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleRevokeWarning(w.id)}
                            className="shrink-0 cursor-pointer border border-neutral-300 px-2 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap text-neutral-600 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white"
                          >
                            {copy.modWarnRevokeBtn}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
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
                              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap text-white uppercase dark:border-white dark:bg-white dark:text-neutral-950"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              <span>{copy.modConfirmKickLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="inline-flex min-h-[38px] cursor-pointer items-center border border-neutral-300 px-3 py-2 font-mono text-[10.5px] whitespace-nowrap uppercase dark:border-neutral-700"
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
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3.5 py-2 font-mono text-[10.5px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white"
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
                              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap text-white uppercase dark:border-white dark:bg-white dark:text-neutral-950"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{copy.modConfirmBanLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="inline-flex min-h-[38px] cursor-pointer items-center border border-neutral-300 px-3 py-2 font-mono text-[10.5px] whitespace-nowrap uppercase dark:border-neutral-700"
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
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-900 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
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

      {/* Sub-view 2: Live Voice Rooms & Official Scroll Decree */}
      {subView === 'rooms' && (
        <div className="mt-5 space-y-6">
          {/* Official Scroll Decree Editor */}
          <form
            onSubmit={(e) => void handleSaveDecree(e)}
            className="space-y-3 border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modDecreeHeading}</span>
              </div>
              {overview?.announcement && (
                <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                  {formatModTimestamp(overview.announcement.updatedAt, lang)}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">{copy.modDecreeHint}</p>

            <input
              type="text"
              maxLength={120}
              value={decreeTitle}
              onChange={(e) => setDecreeTitle(e.target.value)}
              placeholder={copy.modDecreeTitlePlaceholder}
              className="w-full border border-neutral-300 bg-transparent px-3 py-2 text-xs font-medium text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
            />
            <textarea
              rows={2}
              maxLength={400}
              value={decreeBody}
              onChange={(e) => setDecreeBody(e.target.value)}
              placeholder={copy.modDecreeBodyPlaceholder}
              className="w-full resize-y border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {overview?.announcement ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleClearDecree()}
                  className="cursor-pointer border border-neutral-300 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-45 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                >
                  {copy.modDecreeClearBtn}
                </button>
              ) : (
                <span />
              )}
              <PhysicalButton
                type="submit"
                disabled={busyAction !== null || (!decreeTitle.trim() && !decreeBody.trim())}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap text-white uppercase transition-opacity hover:opacity-90 disabled:opacity-45 dark:border-white dark:bg-white dark:text-neutral-950"
              >
                <Megaphone className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{copy.modDecreePublishBtn}</span>
              </PhysicalButton>
            </div>
          </form>

          {/* Live Voice Room Sweeps */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modRoomsHeading}</span>
            </h3>

            {voiceRooms.length > 0 ? (
              <div className="space-y-3">
                {voiceRooms.map((room) => (
                  <div
                    key={room.channelId ?? room.channelName}
                    className="border border-neutral-200 dark:border-neutral-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-2.5 dark:border-neutral-800">
                      <div className="flex items-center gap-2">
                        <Mic className="h-3.5 w-3.5 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
                        <span className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                          {room.channelName}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                          · {copy.modRoomActiveCount(room.occupants.length)}
                        </span>
                      </div>

                      {room.channelId && room.occupants.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              handleRoomMuteSweep(room.channelId!, room.channelName, true)
                            }
                            className="inline-flex cursor-pointer items-center gap-1 border border-neutral-900 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                          >
                            <MicOff className="h-3 w-3" />
                            <span>{copy.modRoomMuteAll}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              handleRoomMuteSweep(room.channelId!, room.channelName, false)
                            }
                            className="inline-flex cursor-pointer items-center gap-1 border border-neutral-300 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                          >
                            <Mic className="h-3 w-3" />
                            <span>{copy.modRoomUnmuteAll}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {room.occupants.length > 0 && (
                      <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                        {room.occupants.map((occ) => (
                          <li
                            key={occ.userId}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playTapDetent();
                                setSelectedTargetId(occ.userId);
                                setSubView('actions');
                              }}
                              className="cursor-pointer text-start hover:underline"
                            >
                              <p dir="auto" className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                                {occ.displayName}
                              </p>
                              <p className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                                @{occ.username}
                              </p>
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  handleVoiceToggle(occ.userId, 'mute', !occ.serverMuted)
                                }
                                className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase transition-colors ${
                                  occ.serverMuted
                                    ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                    : 'border-neutral-300 text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white'
                                }`}
                              >
                                <MicOff className="h-3 w-3" />
                                <span>{occ.serverMuted ? copy.modVoiceUnmute : copy.modVoiceMute}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  handleVoiceToggle(occ.userId, 'deafen', !occ.serverDeafened)
                                }
                                className={`inline-flex cursor-pointer items-center gap-1 border px-2 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase transition-colors ${
                                  occ.serverDeafened
                                    ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                    : 'border-neutral-300 text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white'
                                }`}
                              >
                                <HeadphoneOff className="h-3 w-3" />
                                <span>
                                  {occ.serverDeafened ? copy.modVoiceUndeafen : copy.modVoiceDeafen}
                                </span>
                              </button>
                              {!occ.isOwner && (
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() => handleVcControl(occ.userId, 'disconnect')}
                                  className="inline-flex cursor-pointer items-center gap-1 border border-neutral-300 px-2 py-1 font-mono text-[9.5px] whitespace-nowrap text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                                >
                                  <PhoneOff className="h-3 w-3" />
                                  <span>{copy.modVcDisconnectBtn}</span>
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="border border-neutral-200 px-4 py-8 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modRoomsEmpty}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 3: Permanent Blacklist & Active Server Bans */}
      {subView === 'blacklist' && (
        <div className="mt-5 space-y-6">
          <form
            onSubmit={(e) => void handleAddBlacklist(e)}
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
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-neutral-950 bg-neutral-950 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap text-white uppercase transition-opacity hover:opacity-90 disabled:opacity-45 dark:border-white dark:bg-white dark:text-neutral-950"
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
                        className="cursor-pointer border border-neutral-300 px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-700 uppercase hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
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
                        className="cursor-pointer border border-neutral-900 px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-950 uppercase hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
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
                      className="shrink-0 cursor-pointer border border-neutral-900 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-950 uppercase hover:bg-neutral-950 hover:text-white dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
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

      {/* Sub-view 4: Moderation Audit Log & Active Strikes Ledger */}
      {subView === 'audit' && (
        <div className="mt-5 space-y-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                {copy.modAuditHeading}
              </h3>
              <button
                type="button"
                disabled={!overview}
                onClick={handleExportAuditJson}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
              >
                <Download className="h-3 w-3" />
                <span>{copy.modAuditExportJson}</span>
              </button>
            </div>

            {/* Category filter strip */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: copy.modAuditFilterAll },
                  { id: 'voice', label: copy.modAuditFilterVoice },
                  { id: 'timeout', label: copy.modAuditFilterTimeout },
                  { id: 'expel', label: copy.modAuditFilterExpel },
                  { id: 'roles_nick', label: copy.modAuditFilterRolesNick },
                  { id: 'strikes', label: copy.modAuditFilterStrikes },
                  { id: 'decree', label: copy.modAuditFilterDecree },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playTapDetent();
                    setAuditFilter(cat.id);
                  }}
                  className={`cursor-pointer border px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase transition-colors ${
                    auditFilter === cat.id
                      ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                      : 'border-neutral-300 text-neutral-600 hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {filteredAuditEntries.length > 0 ? (
              <ul className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {filteredAuditEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-medium uppercase text-neutral-950 dark:text-white">
                        <span>{entry.action.replace(/_/g, ' ')}</span>
                        <span aria-hidden="true"> · </span>
                        <span dir="auto" className="font-display text-base normal-case">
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

          {/* Active Member Strikes Ledger */}
          <div>
            <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modStrikesLedgerHeading}
            </h3>
            {overview && overview.warnings.length > 0 ? (
              <ul className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.warnings.map((w) => (
                  <li
                    key={w.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10.5px] uppercase text-neutral-950 dark:text-white">
                        <span className="font-semibold">
                          {w.severity === 'notice'
                            ? copy.modWarnSeverityNotice
                            : w.severity === 'final'
                              ? copy.modWarnSeverityFinal
                              : copy.modWarnSeverityStrike}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTapDetent();
                            setSelectedTargetId(w.userId);
                            setSubView('actions');
                          }}
                          className="cursor-pointer font-display text-base normal-case underline decoration-neutral-400 underline-offset-4 hover:decoration-neutral-950 dark:decoration-neutral-600 dark:hover:decoration-white"
                        >
                          {w.displayName || w.username || w.userId}
                        </button>
                        <span className="text-neutral-500 tabular-nums dark:text-neutral-400">
                          {' '}
                          ({w.userId})
                        </span>
                      </p>
                      <p dir="auto" className="mt-0.5 text-xs text-neutral-800 dark:text-neutral-200">
                        {w.reason}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {w.issuedBy} · {formatModTimestamp(w.issuedAt, lang)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleRevokeWarning(w.id)}
                      className="shrink-0 cursor-pointer border border-neutral-300 px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                    >
                      {copy.modWarnRevokeBtn}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modStrikesLedgerEmpty}
              </p>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
