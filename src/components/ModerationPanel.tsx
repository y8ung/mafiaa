import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Ban,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Copy,
  Download,
  Edit3,
  Hash,
  HeadphoneOff,
  Headphones,
  Link2,
  Lock,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Palette,
  PhoneOff,
  Pin,
  PinOff,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Slash,
  Sliders,
  Sparkles,
  Square,
  StickyNote,
  Tag,
  Trash2,
  Unlock,
  UserCog,
  UserMinus,
  UserX,
  Volume2,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type {
  CustomRuleItem,
  DiscordChannelMessageItem,
  DiscordNativeAuditItem,
  ModAuditAction,
  ModOverviewPayload,
  SyndicateMember,
} from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { soundEngine } from '../utils/soundEngine';
import { AnimatedCounter } from './AnimatedCounter';
import { BotDispatchPanel } from './BotDispatchPanel';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

type ModSubView = 'actions' | 'dispatch' | 'rooms' | 'server' | 'blacklist' | 'audit';
type TargetStatusFilter = 'all' | 'in_vc' | 'muted' | 'timed_out' | 'strikes';
type AuditFilterCategory =
  | 'all'
  | 'voice'
  | 'timeout'
  | 'expel'
  | 'roles_nick'
  | 'strikes'
  | 'decree'
  | 'bot'
  | 'server';
type BatchActionKind =
  | 'mute'
  | 'unmute'
  | 'timeout_10m'
  | 'timeout_1h'
  | 'kick'
  | 'ban_blacklist'
  | 'role_add'
  | 'role_remove';

function defaultEventStartValue(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function roleIntToHex(color: number): string {
  if (!color || color <= 0) return '#525252';
  return `#${color.toString(16).padStart(6, '0')}`;
}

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

function formatSlowmodeLabel(seconds: number, offLabel: string): string {
  if (!seconds || seconds <= 0) return offLabel;
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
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
      action === 'vc_room_unmute' ||
      action === 'vc_room_disconnect'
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
    return (
      action === 'nick_change' ||
      action === 'role_add' ||
      action === 'role_remove' ||
      action === 'temp_role'
    );
  }
  if (filter === 'strikes') return action === 'warning_add' || action === 'warning_remove';
  if (filter === 'decree') return action === 'announcement_set' || action === 'announcement_clear';
  if (filter === 'bot') {
    return (
      action === 'bot_message' ||
      action === 'bot_embed' ||
      action === 'bot_poll' ||
      action === 'bot_dm' ||
      action === 'bot_broadcast' ||
      action === 'bot_schedule' ||
      action === 'bot_react' ||
      action === 'thread_create' ||
      action === 'bot_nick' ||
      action === 'bot_welcome_config' ||
      action === 'bot_responder' ||
      action === 'bot_reaction_role' ||
      action === 'bot_sticky' ||
      action === 'message_edit' ||
      action === 'message_delete' ||
      action === 'message_pin' ||
      action === 'channel_purge' ||
      action === 'channel_lock' ||
      action === 'channel_topic' ||
      action === 'channel_create' ||
      action === 'channel_delete' ||
      action === 'invite_create' ||
      action === 'invite_revoke'
    );
  }
  if (filter === 'server') {
    return (
      action === 'sync_pull' ||
      action === 'channel_slowmode' ||
      action === 'rules_update' ||
      action === 'staff_note_add' ||
      action === 'staff_note_remove' ||
      action === 'role_create' ||
      action === 'role_update' ||
      action === 'role_delete' ||
      action === 'event_create' ||
      action === 'event_delete' ||
      action === 'raid_lockdown' ||
      action === 'guild_update' ||
      action === 'automod_rule' ||
      action === 'emoji_manage' ||
      action === 'webhook_manage' ||
      action === 'prune_members'
    );
  }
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
  const [targetFilter, setTargetFilter] = useState<TargetStatusFilter>('all');
  const [directIdInput, setDirectIdInput] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [reason, setReason] = useState('');
  const [purgeDays, setPurgeDays] = useState<0 | 1 | 7>(1);
  const [banWithBlacklist, setBanWithBlacklist] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<'kick' | 'ban' | null>(null);
  const [customTimeoutMins, setCustomTimeoutMins] = useState('');
  const [copiedTargetReport, setCopiedTargetReport] = useState(false);
  const [copiedMention, setCopiedMention] = useState(false);

  // New Actions Desk controls: VC move, Nickname, Warnings/Strikes, Private Staff Notes, Batch mode
  const [moveChannelId, setMoveChannelId] = useState('');
  const [nickInput, setNickInput] = useState('');
  const [warnSeverity, setWarnSeverity] = useState<'notice' | 'strike' | 'final'>('strike');
  const [warnReason, setWarnReason] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [batchMode, setBatchMode] = useState(false);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [batchRoleId, setBatchRoleId] = useState('');
  const [pendingBatchDanger, setPendingBatchDanger] = useState<'kick' | 'ban_blacklist' | null>(null);

  // Decree editor
  const [decreeTitle, setDecreeTitle] = useState('');
  const [decreeBody, setDecreeBody] = useState('');
  const [decreeHydrated, setDecreeHydrated] = useState(false);

  // Live Family Rules editor
  const [rulesDraft, setRulesDraft] = useState<CustomRuleItem[]>(() =>
    copy.rulesList.map((r) => ({ ...r })),
  );
  const [rulesDirty, setRulesDirty] = useState(false);

  // Audit filters + native Discord log
  const [auditFilter, setAuditFilter] = useState<AuditFilterCategory>('all');
  const [auditSource, setAuditSource] = useState<'panel' | 'discord'>('panel');
  const [discordAuditItems, setDiscordAuditItems] = useState<DiscordNativeAuditItem[]>([]);
  const [loadingDiscordAudit, setLoadingDiscordAudit] = useState(false);

  // Blacklist add form
  const [blId, setBlId] = useState('');
  const [blName, setBlName] = useState('');
  const [blReason, setBlReason] = useState('');
  const [blBanNow, setBlBanNow] = useState(true);

  // Bot DM, VC room disconnect confirm, Channel Inspector & Invite Generator
  const [dmText, setDmText] = useState('');
  const [dmAsEmbed, setDmAsEmbed] = useState(true);
  const [confirmRoomDisconnect, setConfirmRoomDisconnect] = useState<string | null>(null);
  const [inspectorChannelId, setInspectorChannelId] = useState('');
  const [inspectorMessages, setInspectorMessages] = useState<DiscordChannelMessageItem[]>([]);
  const [loadingInspector, setLoadingInspector] = useState(false);
  const [purgeCount, setPurgeCount] = useState('10');
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [editingTopicChannelId, setEditingTopicChannelId] = useState<string | null>(null);
  const [topicInput, setTopicInput] = useState('');
  const [inviteChannelId, setInviteChannelId] = useState('');
  const [inviteMaxUses, setInviteMaxUses] = useState('0');
  const [inviteMaxAge, setInviteMaxAge] = useState('86400');
  const [generatedInvite, setGeneratedInvite] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Channel Creator, Role Studio & Guild Scheduled Events
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelType, setNewChannelType] = useState<0 | 2>(0);
  const [newChannelTopic, setNewChannelTopic] = useState('');
  const [confirmDeleteChannelId, setConfirmDeleteChannelId] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#525252');
  const [newRoleHoist, setNewRoleHoist] = useState(false);
  const [newRoleMentionable, setNewRoleMentionable] = useState(false);
  const [editingRole, setEditingRole] = useState<{
    id: string;
    name: string;
    colorHex: string;
  } | null>(null);
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState<string | null>(null);
  const [newEventType, setNewEventType] = useState<'voice' | 'external'>('voice');
  const [newEventName, setNewEventName] = useState('');
  const [newEventDesc, setNewEventDesc] = useState('');
  const [newEventChannelId, setNewEventChannelId] = useState('');
  const [newEventLocation, setNewEventLocation] = useState('');
  const [newEventStart, setNewEventStart] = useState(defaultEventStartValue);

  // Timed Temp Roles, Raid Lockdown, Governance, AutoMod, Emojis, Webhooks & Prune
  const [tempRoleId, setTempRoleId] = useState('');
  const [tempRoleHours, setTempRoleHours] = useState<1 | 6 | 24 | 72 | 168>(24);
  const [confirmRaidLockdown, setConfirmRaidLockdown] = useState(false);
  const [govName, setGovName] = useState('');
  const [govVerifyLevel, setGovVerifyLevel] = useState(1);
  const [govNotifyLevel, setGovNotifyLevel] = useState(1);
  const [govContentFilter, setGovContentFilter] = useState(1);
  const [govHydrated, setGovHydrated] = useState(false);
  const [autoModMode, setAutoModMode] = useState<'keyword' | 'mention_spam'>('keyword');
  const [autoModName, setAutoModName] = useState('');
  const [autoModKeywords, setAutoModKeywords] = useState('');
  const [autoModMentionLimit, setAutoModMentionLimit] = useState('6');
  const [autoModTimeoutSeconds, setAutoModTimeoutSeconds] = useState('0');
  const [autoModAlertChannelId, setAutoModAlertChannelId] = useState('');
  const [emojiName, setEmojiName] = useState('');
  const [emojiImageUrl, setEmojiImageUrl] = useState('');
  const [confirmDeleteEmojiId, setConfirmDeleteEmojiId] = useState<string | null>(null);
  const [webhookChannelId, setWebhookChannelId] = useState('');
  const [webhookName, setWebhookName] = useState('');
  const [webhookTestText, setWebhookTestText] = useState<Record<string, string>>({});
  const [pruneDays, setPruneDays] = useState<7 | 14 | 30>(30);
  const [prunePreviewCount, setPrunePreviewCount] = useState<number | null>(null);
  const [loadingPrunePreview, setLoadingPrunePreview] = useState(false);
  const [confirmPrune, setConfirmPrune] = useState(false);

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
    if (!overview) return;
    if (!moveChannelId && overview.voiceChannels.length > 0) {
      setMoveChannelId(overview.voiceChannels[0].id);
    }
    if (!newEventChannelId && overview.voiceChannels.length > 0) {
      setNewEventChannelId(overview.voiceChannels[0].id);
    }
    if (!batchRoleId && overview.roles.length > 0) {
      setBatchRoleId(overview.roles[0].id);
    }
    if (!tempRoleId && overview.roles.length > 0) {
      setTempRoleId(overview.roles[0].id);
    }
  }, [batchRoleId, moveChannelId, newEventChannelId, overview, tempRoleId]);

  useEffect(() => {
    if (!overview?.guildGovernance || govHydrated) return;
    setGovName(overview.guildGovernance.name);
    setGovVerifyLevel(overview.guildGovernance.verificationLevel);
    setGovNotifyLevel(overview.guildGovernance.defaultMessageNotifications);
    setGovContentFilter(overview.guildGovernance.explicitContentFilter);
    setGovHydrated(true);
  }, [govHydrated, overview?.guildGovernance]);

  useEffect(() => {
    if (overview && overview.textChannels.length > 0) {
      if (!inspectorChannelId) {
        setInspectorChannelId(overview.textChannels[0].id);
      }
      if (!inviteChannelId) {
        setInviteChannelId(overview.textChannels[0].id);
      }
      if (!webhookChannelId) {
        setWebhookChannelId(overview.textChannels[0].id);
      }
    }
  }, [inspectorChannelId, inviteChannelId, overview, webhookChannelId]);

  useEffect(() => {
    if (rulesDirty) return;
    if (overview?.customRules && overview.customRules.length > 0) {
      setRulesDraft(overview.customRules.map((r) => ({ ...r })));
    } else {
      setRulesDraft(copy.rulesList.map((r) => ({ ...r })));
    }
  }, [copy.rulesList, overview?.customRules, rulesDirty]);

  const sortedMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const states = overview?.memberModStates ?? {};
    const filtered = members.filter((m) => {
      const st = states[m.id];
      const vc = Boolean(st?.inVoice || m.inVoice);
      const muted = Boolean(st?.serverMuted || st?.serverDeafened);
      const timedOut = Boolean(st?.communicationDisabledUntil);
      const strikes = st?.warningCount ?? 0;

      if (targetFilter === 'in_vc' && !vc) return false;
      if (targetFilter === 'muted' && !muted) return false;
      if (targetFilter === 'timed_out' && !timedOut) return false;
      if (targetFilter === 'strikes' && strikes <= 0) return false;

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
  }, [memberSearch, members, overview?.memberModStates, targetFilter]);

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

  const targetNotes = useMemo(
    () => (overview?.staffNotes ?? []).filter((n) => n.userId === selectedTargetId),
    [overview?.staffNotes, selectedTargetId],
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
    method: 'POST' | 'PATCH' | 'DELETE',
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
    if ((action === 'role_add' || action === 'role_remove') && !batchRoleId) return;
    const isDestructive = action === 'kick' || action === 'ban_blacklist';
    const isRoleUpdate = action === 'role_add' || action === 'role_remove';
    const ok = await executeModRequest(
      `batch-${action}`,
      '/api/mod/batch',
      'POST',
      {
        userIds: selectedBatchIds,
        action,
        roleId: isRoleUpdate ? batchRoleId : undefined,
        reason: reason.trim() || undefined,
      },
      `${copy.modBatchHeading} — OK`,
      isDestructive,
      isDestructive || isRoleUpdate,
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

  const handleExportFullSnapshot = () => {
    if (!overview) return;
    soundEngine.playCopyChime();
    triggerHaptic(8);
    const snapshot = {
      exportedAt: new Date().toISOString(),
      guildId: overview.guildId,
      memberCount: members.length,
      members: members.map((m) => ({
        id: m.id,
        displayName: m.displayName,
        username: m.username,
        primaryRole: m.primaryRole,
        joinedAt: m.joinedAt,
        messagesTotal: m.messagesTotal ?? 0,
        voiceMinutesTotal: m.voiceMinutesTotal ?? 0,
      })),
      announcement: overview.announcement ?? null,
      customRules: overview.customRules ?? [],
      bans: overview.bans,
      blacklist: overview.blacklist,
      warnings: overview.warnings,
      staffNotes: overview.staffNotes ?? [],
      auditLog: overview.auditLog,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mafiaregistry-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyTargetReport = async () => {
    if (!selectedTargetId) return;
    const lines: string[] = [
      `MafiaRegistry Moderation Report · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
      `Member: ${targetMember?.displayName ?? selectedTargetId}${targetMember ? ` (@${targetMember.username})` : ''}`,
      `Discord ID: ${selectedTargetId}`,
    ];
    if (targetMember) {
      lines.push(
        `Rank: ${targetMember.primaryRole} | Messages: ${(targetMember.messagesTotal ?? 0).toLocaleString()} | Voice: ${formatVoiceDuration(targetMember.voiceMinutesTotal ?? 0, lang)}`,
      );
    }
    const flags: string[] = [];
    if (inVoice) flags.push(`In Voice (${voiceChannel || copy.inVoiceBadge})`);
    if (isMuted) flags.push(copy.modStatusMuted);
    if (isDeafened) flags.push(copy.modStatusDeafened);
    if (timeoutUntil) flags.push(`Timed Out until ${timeoutUntil}`);
    if (isBlacklisted) flags.push(copy.modStatusBlacklisted);
    if (flags.length > 0) {
      lines.push(`Status: ${flags.join(' | ')}`);
    }
    lines.push(`Active Strikes (${targetWarningCount}):`);
    if (targetWarnings.length === 0) {
      lines.push('  - None');
    } else {
      for (const w of targetWarnings) {
        lines.push(`  - [${w.severity.toUpperCase()}] ${w.reason} (${w.issuedAt.slice(0, 10)})`);
      }
    }
    if (targetNotes.length > 0) {
      lines.push(`Staff Notes (${targetNotes.length}):`);
      for (const n of targetNotes) {
        lines.push(`  - ${n.note} (${n.createdAt.slice(0, 10)})`);
      }
    }
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    soundEngine.playCopyChime();
    triggerHaptic(6);
    setCopiedTargetReport(true);
    window.setTimeout(() => setCopiedTargetReport(false), 1800);
  };

  const handleCustomTimeoutSubmit = (e: FormEvent) => {
    e.preventDefault();
    const mins = Number.parseInt(customTimeoutMins.trim(), 10);
    if (!Number.isFinite(mins) || mins < 1 || mins > 40320) return;
    handleTimeout(mins);
    setCustomTimeoutMins('');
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

  const handleAddStaffNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId || !noteInput.trim()) return;
    const ok = await executeModRequest(
      'note-add',
      `/api/mod/member/${selectedTargetId}/note`,
      'POST',
      { note: noteInput.trim(), displayName: targetMember?.displayName },
      `${copy.modNoteAddBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setNoteInput('');
    }
  };

  const handleRemoveStaffNote = (noteId: string) => {
    void executeModRequest(
      `note-del-${noteId}`,
      `/api/mod/note/${encodeURIComponent(noteId)}`,
      'DELETE',
      {},
      `${copy.modNoteDeleteBtn} — OK`,
      false,
      false,
    );
  };

  const handleForceDiscordSync = () => {
    void executeModRequest(
      'sync-now',
      '/api/mod/sync-now',
      'POST',
      {},
      `${copy.modSyncNowBtn} — OK`,
      false,
      true,
    );
  };

  const handleChannelSlowmode = (channelId: string, channelName: string, seconds: number) => {
    void executeModRequest(
      `slowmode-${channelId}-${seconds}`,
      `/api/mod/channel/${channelId}/slowmode`,
      'POST',
      { seconds, channelName, reason: reason.trim() || undefined },
      `#${channelName}: ${formatSlowmodeLabel(seconds, copy.modSlowmodeOff)} — OK`,
      false,
      false,
    );
  };

  const handleSaveRules = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = rulesDraft
      .map((r, i) => ({
        id: r.id?.trim() || `rule-${i + 1}`,
        title: r.title.trim(),
        summary: r.summary.trim(),
        detail: r.detail.trim(),
      }))
      .filter((r) => r.title || r.summary);
    if (cleaned.length === 0) return;
    const ok = await executeModRequest(
      'rules-save',
      '/api/mod/rules',
      'POST',
      { rules: cleaned },
      `${copy.modRulesSaveBtn} — OK`,
      false,
      true,
    );
    if (ok) {
      setRulesDirty(false);
    }
  };

  const handleResetRules = async () => {
    const ok = await executeModRequest(
      'rules-reset',
      '/api/mod/rules',
      'POST',
      { reset: true },
      `${copy.modRulesResetBtn} — OK`,
      false,
      true,
    );
    if (ok) {
      setRulesDirty(false);
      setRulesDraft(copy.rulesList.map((r) => ({ ...r })));
    }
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

  const handleSendDirectDm = async (e: FormEvent) => {
    e.preventDefault();
    const text = dmText.trim();
    if (!selectedTargetId || !text) return;
    const payload = dmAsEmbed
      ? {
          userId: selectedTargetId,
          embed: {
            title: targetMember?.displayName
              ? `MafiaRegistry · ${targetMember.displayName}`
              : 'MafiaRegistry Official Notice',
            description: text,
            colorHex: '#171717',
            footerText: 'MafiaRegistry · Staff Desk',
            timestamp: true,
          },
        }
      : {
          userId: selectedTargetId,
          content: text,
        };
    const ok = await executeModRequest(
      'bot-dm',
      '/api/mod/bot/dm',
      'POST',
      payload,
      `${copy.modDmSendBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setDmText('');
    }
  };

  const handleRoomDisconnectSweep = async (channelId: string, channelName: string) => {
    const ok = await executeModRequest(
      `room-dc-${channelId}`,
      `/api/mod/voice-room/${channelId}/disconnect`,
      'POST',
      { channelName, reason: reason.trim() || undefined },
      `#${channelName} — ${copy.modRoomDisconnectAll} — OK`,
      true,
      true,
    );
    if (ok) {
      setConfirmRoomDisconnect(null);
    }
  };

  const handleToggleChannelLock = (channelId: string, channelName: string, nextLocked: boolean) => {
    void executeModRequest(
      `lock-${channelId}`,
      `/api/mod/channel/${channelId}/lock`,
      'POST',
      { locked: nextLocked, channelName, reason: reason.trim() || undefined },
      `#${channelName}: ${nextLocked ? copy.modChannelLockBtn : copy.modChannelUnlockBtn} — OK`,
      true,
      false,
    );
  };

  const handleSaveChannelTopic = async (channelId: string, channelName: string) => {
    const ok = await executeModRequest(
      `topic-${channelId}`,
      `/api/mod/channel/${channelId}/topic`,
      'POST',
      { topic: topicInput.trim(), channelName },
      `#${channelName}: ${copy.modChannelSaveTopicBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setEditingTopicChannelId(null);
    }
  };

  const handleLoadChannelMessages = async (targetChannelId?: string) => {
    const chId = targetChannelId || inspectorChannelId;
    if (!chId) return;
    setLoadingInspector(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/mod/channel/${chId}/messages?limit=25`, {
        credentials: 'include',
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        messages?: DiscordChannelMessageItem[];
      };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load channel messages.');
      }
      soundEngine.playTapDetent();
      setInspectorMessages(data.messages ?? []);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load channel messages.',
      });
    } finally {
      setLoadingInspector(false);
    }
  };

  const handleBulkPurge = async () => {
    if (!inspectorChannelId) return;
    const count = Number.parseInt(purgeCount.trim(), 10);
    if (!Number.isFinite(count) || count < 2 || count > 100) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'ar'
            ? 'أدخل عدداً بين 2 و 100 رسالة.'
            : 'Enter a purge count between 2 and 100 messages.',
      });
      return;
    }
    const chName =
      overview?.textChannels.find((c) => c.id === inspectorChannelId)?.name ?? inspectorChannelId;
    const ok = await executeModRequest(
      `purge-${inspectorChannelId}`,
      `/api/mod/channel/${inspectorChannelId}/purge`,
      'POST',
      { count, channelName: chName, reason: reason.trim() || undefined },
      `#${chName}: ${copy.modChannelPurgeBtn} (${count}) — OK`,
      true,
      false,
    );
    if (ok) {
      setConfirmPurge(false);
      await handleLoadChannelMessages(inspectorChannelId);
    }
  };

  const handleInspectorPinToggle = async (msg: DiscordChannelMessageItem) => {
    if (!inspectorChannelId) return;
    const chName =
      overview?.textChannels.find((c) => c.id === inspectorChannelId)?.name ?? inspectorChannelId;
    const ok = await executeModRequest(
      `pin-insp-${msg.id}`,
      `/api/mod/bot/message/${inspectorChannelId}/${msg.id}/pin`,
      'POST',
      { pinned: !msg.pinned, channelName: chName },
      `${!msg.pinned ? copy.modDispatchPinBtn : copy.modDispatchUnpinBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setInspectorMessages((prev) =>
        prev.map((item) => (item.id === msg.id ? { ...item, pinned: !msg.pinned } : item)),
      );
    }
  };

  const handleInspectorDeleteMsg = async (msg: DiscordChannelMessageItem) => {
    if (!inspectorChannelId) return;
    const chName =
      overview?.textChannels.find((c) => c.id === inspectorChannelId)?.name ?? inspectorChannelId;
    const ok = await executeModRequest(
      `del-insp-${msg.id}`,
      `/api/mod/bot/message/${inspectorChannelId}/${msg.id}`,
      'DELETE',
      { channelName: chName },
      `${copy.modDispatchDeleteBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setInspectorMessages((prev) => prev.filter((item) => item.id !== msg.id));
    }
  };

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteChannelId) return;
    const chName =
      overview?.textChannels.find((c) => c.id === inviteChannelId)?.name ?? inviteChannelId;
    setBusyAction('create-invite');
    setFeedback(null);
    try {
      const res = await fetch(`/api/mod/channel/${inviteChannelId}/invite`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maxUses: Number.parseInt(inviteMaxUses, 10) || 0,
          maxAge: Number.parseInt(inviteMaxAge, 10) || 0,
          channelName: chName,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        invite?: { url: string };
      };
      if (!res.ok || !data.invite?.url) {
        throw new Error(data.error || 'Failed to generate invite.');
      }
      soundEngine.playGavelStrike(false);
      triggerHaptic(8);
      setGeneratedInvite(data.invite.url);
      setCopiedInvite(false);
      setFeedback({ kind: 'ok', text: `#${chName}: ${copy.modInviteGenBtn} — OK` });
      await loadOverview();
    } catch (err) {
      soundEngine.playTapDetent();
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate invite.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyMention = async () => {
    if (!selectedTargetId) return;
    const mention = `<@${selectedTargetId}>`;
    try {
      await navigator.clipboard.writeText(mention);
    } catch {
      const el = document.createElement('textarea');
      el.value = mention;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    soundEngine.playCopyChime();
    setCopiedMention(true);
    window.setTimeout(() => setCopiedMention(false), 1800);
  };

  const handleInspectorReact = async (msg: DiscordChannelMessageItem, emoji: string) => {
    if (!inspectorChannelId) return;
    await executeModRequest(
      `insp-react-${msg.id}-${emoji}`,
      `/api/mod/bot/message/${inspectorChannelId}/${msg.id}/react`,
      'POST',
      { emoji },
      `${emoji} — OK`,
      false,
      false,
    );
  };

  const handleCreateChannel = async (e: FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    const ok = await executeModRequest(
      'create-channel',
      '/api/mod/channel',
      'POST',
      {
        name: newChannelName.trim(),
        type: newChannelType,
        topic: newChannelType === 0 ? newChannelTopic.trim() || undefined : undefined,
        reason: reason.trim() || undefined,
      },
      `${copy.modCreateChannelBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setNewChannelName('');
      setNewChannelTopic('');
    }
  };

  const handleDeleteChannel = async (channelId: string, channelName: string) => {
    const ok = await executeModRequest(
      `del-ch-${channelId}`,
      `/api/mod/channel/${channelId}`,
      'DELETE',
      { channelName, reason: reason.trim() || undefined },
      `#${channelName}: ${copy.modChannelDeleteBtn} — OK`,
      true,
      false,
    );
    if (ok) {
      setConfirmDeleteChannelId(null);
    }
  };

  const handleRevokeInvite = (code: string) => {
    void executeModRequest(
      `revoke-inv-${code}`,
      `/api/mod/invite/${encodeURIComponent(code)}`,
      'DELETE',
      { reason: reason.trim() || undefined },
      `${copy.modInviteRevokeBtn} (${code}) — OK`,
      false,
      false,
    );
  };

  const handleCreateRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    const ok = await executeModRequest(
      'create-role',
      '/api/mod/role',
      'POST',
      {
        name: newRoleName.trim(),
        colorHex: newRoleColor,
        hoist: newRoleHoist,
        mentionable: newRoleMentionable,
        reason: reason.trim() || undefined,
      },
      `${copy.modRoleCreateBtn} — OK`,
      false,
      true,
    );
    if (ok) {
      setNewRoleName('');
    }
  };

  const handleSaveRoleEdit = async () => {
    if (!editingRole || !editingRole.name.trim()) return;
    const ok = await executeModRequest(
      `edit-role-${editingRole.id}`,
      `/api/mod/role/${editingRole.id}`,
      'PATCH',
      {
        name: editingRole.name.trim(),
        colorHex: editingRole.colorHex,
        reason: reason.trim() || undefined,
      },
      `${editingRole.name.trim()} — OK`,
      false,
      true,
    );
    if (ok) {
      setEditingRole(null);
    }
  };

  const handleDeleteRole = async (roleId: string, roleName: string) => {
    const ok = await executeModRequest(
      `del-role-${roleId}`,
      `/api/mod/role/${roleId}`,
      'DELETE',
      { roleName, reason: reason.trim() || undefined },
      `${roleName}: ${copy.modRoleDeleteBtn} — OK`,
      true,
      true,
    );
    if (ok) {
      setConfirmDeleteRoleId(null);
    }
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEventName.trim()) return;
    const ts = new Date(newEventStart);
    if (Number.isNaN(ts.getTime())) {
      setFeedback({
        kind: 'err',
        text: lang === 'ar' ? 'تاريخ ووقت الفعالية غير صالح.' : 'Invalid event date and time.',
      });
      return;
    }
    const ok = await executeModRequest(
      'create-event',
      '/api/mod/event',
      'POST',
      {
        entityType: newEventType,
        name: newEventName.trim(),
        description: newEventDesc.trim() || undefined,
        scheduledStartTime: ts.toISOString(),
        channelId: newEventType === 'voice' ? newEventChannelId : undefined,
        location: newEventType === 'external' ? newEventLocation.trim() : undefined,
      },
      `${copy.modEventCreateBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setNewEventName('');
      setNewEventDesc('');
      setNewEventLocation('');
      setNewEventStart(defaultEventStartValue());
    }
  };

  const handleDeleteEvent = (eventId: string, eventName: string) => {
    void executeModRequest(
      `del-event-${eventId}`,
      `/api/mod/event/${eventId}`,
      'DELETE',
      { name: eventName },
      `${eventName} — OK`,
      false,
      false,
    );
  };

  const handleLoadDiscordAudit = async () => {
    setLoadingDiscordAudit(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/mod/discord-audit-log?limit=35', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        entries?: DiscordNativeAuditItem[];
      };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to fetch Discord server audit log.');
      }
      soundEngine.playTapDetent();
      setDiscordAuditItems(data.entries ?? []);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to fetch Discord server audit log.',
      });
    } finally {
      setLoadingDiscordAudit(false);
    }
  };

  const handleAssignTempRole = () => {
    if (!selectedTargetId || !tempRoleId) return;
    void executeModRequest(
      `temp-role-${tempRoleId}`,
      `/api/mod/member/${selectedTargetId}/temp-role`,
      'POST',
      { roleId: tempRoleId, hours: tempRoleHours },
      `${copy.modTempRoleAssignBtn} (${tempRoleHours}h) — OK`,
      false,
      true,
    );
  };

  const handleRevokeTempRole = (id: string, roleName: string) => {
    void executeModRequest(
      `revoke-temp-${id}`,
      `/api/mod/temp-role/${encodeURIComponent(id)}`,
      'DELETE',
      {},
      `${roleName}: ${copy.modTempRoleRevokeBtn} — OK`,
      false,
      true,
    );
  };

  const handleRaidLockdown = async (locked: boolean) => {
    const ok = await executeModRequest(
      locked ? 'raid-lock' : 'raid-unlock',
      '/api/mod/raid-lockdown',
      'POST',
      { locked, reason: reason.trim() || undefined },
      locked ? `${copy.modRaidLockAllBtn} — OK` : `${copy.modRaidUnlockAllBtn} — OK`,
      true,
      false,
    );
    if (ok) {
      setConfirmRaidLockdown(false);
    }
  };

  const handleSaveGovernance = async (e: FormEvent) => {
    e.preventDefault();
    if (!govName.trim()) return;
    const ok = await executeModRequest(
      'save-gov',
      '/api/mod/guild/profile',
      'POST',
      {
        name: govName.trim(),
        verificationLevel: govVerifyLevel,
        defaultMessageNotifications: govNotifyLevel,
        explicitContentFilter: govContentFilter,
      },
      `${copy.modGovernanceSaveBtn} — OK`,
      false,
      true,
    );
    if (ok) {
      setGovHydrated(false);
    }
  };

  const handleCreateAutoMod = async (e: FormEvent) => {
    e.preventDefault();
    if (!autoModName.trim()) return;
    const ok = await executeModRequest(
      'create-automod',
      '/api/mod/automod',
      'POST',
      {
        name: autoModName.trim(),
        mode: autoModMode,
        keywordsText: autoModMode === 'keyword' ? autoModKeywords : undefined,
        mentionLimit:
          autoModMode === 'mention_spam' ? Number(autoModMentionLimit) || 6 : undefined,
        timeoutSeconds: Number(autoModTimeoutSeconds) || 0,
        alertChannelId: autoModAlertChannelId || undefined,
      },
      `${copy.modAutoModCreateBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setAutoModName('');
      setAutoModKeywords('');
    }
  };

  const handleToggleAutoMod = (ruleId: string, name: string, enabled: boolean) => {
    void executeModRequest(
      `toggle-automod-${ruleId}`,
      `/api/mod/automod/${encodeURIComponent(ruleId)}/toggle`,
      'POST',
      { enabled, name },
      `${name} — ${enabled ? copy.modAutoModEnableBtn : copy.modAutoModPauseBtn}`,
      false,
      false,
    );
  };

  const handleDeleteAutoMod = (ruleId: string, name: string) => {
    void executeModRequest(
      `del-automod-${ruleId}`,
      `/api/mod/automod/${encodeURIComponent(ruleId)}`,
      'DELETE',
      { name },
      `${name} — OK`,
      true,
      false,
    );
  };

  const handleUploadEmoji = async (e: FormEvent) => {
    e.preventDefault();
    if (!emojiName.trim() || !emojiImageUrl.trim()) return;
    const ok = await executeModRequest(
      'upload-emoji',
      '/api/mod/emoji',
      'POST',
      { name: emojiName.trim(), imageUrl: emojiImageUrl.trim() },
      `:${emojiName.trim()}: — OK`,
      false,
      false,
    );
    if (ok) {
      setEmojiName('');
      setEmojiImageUrl('');
    }
  };

  const handleDeleteEmoji = async (emojiId: string, name: string) => {
    const ok = await executeModRequest(
      `del-emoji-${emojiId}`,
      `/api/mod/emoji/${encodeURIComponent(emojiId)}`,
      'DELETE',
      { name },
      `:${name}: — OK`,
      true,
      false,
    );
    if (ok) {
      setConfirmDeleteEmojiId(null);
    }
  };

  const handleCreateWebhook = async (e: FormEvent) => {
    e.preventDefault();
    if (!webhookChannelId || !webhookName.trim()) return;
    const ok = await executeModRequest(
      'create-webhook',
      '/api/mod/webhook',
      'POST',
      { channelId: webhookChannelId, name: webhookName.trim() },
      `${copy.modWebhookCreateBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setWebhookName('');
    }
  };

  const handleTestWebhook = async (webhookId: string, name: string) => {
    const content = (webhookTestText[webhookId] ?? '').trim();
    const ok = await executeModRequest(
      `test-wh-${webhookId}`,
      `/api/mod/webhook/${encodeURIComponent(webhookId)}/test`,
      'POST',
      { content, name },
      `${copy.modWebhookTestBtn}: ${name} — OK`,
      false,
      false,
    );
    if (ok) {
      setWebhookTestText((prev) => ({ ...prev, [webhookId]: '' }));
    }
  };

  const handleDeleteWebhook = (webhookId: string, name: string) => {
    void executeModRequest(
      `del-wh-${webhookId}`,
      `/api/mod/webhook/${encodeURIComponent(webhookId)}`,
      'DELETE',
      { name },
      `${name} — OK`,
      true,
      false,
    );
  };

  const handlePreviewPrune = async () => {
    setLoadingPrunePreview(true);
    setFeedback(null);
    setConfirmPrune(false);
    try {
      const res = await fetch(`/api/mod/prune-preview?days=${pruneDays}`, {
        credentials: 'include',
      });
      const data = (await res.json().catch(() => ({}))) as { count?: number; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to preview inactive member prune.');
      }
      soundEngine.playTapDetent();
      setPrunePreviewCount(typeof data.count === 'number' ? data.count : 0);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to preview inactive member prune.',
      });
    } finally {
      setLoadingPrunePreview(false);
    }
  };

  const handleExecutePrune = async () => {
    const ok = await executeModRequest(
      'exec-prune',
      '/api/mod/prune',
      'POST',
      { days: pruneDays, reason: reason.trim() || undefined },
      `${copy.modPruneExecuteBtn} (${pruneDays}d) — OK`,
      true,
      true,
    );
    if (ok) {
      setConfirmPrune(false);
      setPrunePreviewCount(null);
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

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <PhysicalButton
              onClick={handleForceDiscordSync}
              disabled={busyAction !== null}
              className="btn-keycap-primary min-h-[38px] shrink-0 cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
            >
              <RefreshCw
                className={`relative z-10 h-3 w-3 ${busyAction === 'sync-now' ? 'animate-spin' : ''}`}
              />
              <span className="relative z-10">{copy.modSyncNowBtn}</span>
            </PhysicalButton>

            <PhysicalButton
              onClick={handleExportFullSnapshot}
              disabled={!overview}
              className="btn-keycap min-h-[38px] shrink-0 cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
            >
              <Download className="relative z-10 h-3 w-3" />
              <span className="relative z-10">{copy.modExportSnapshotBtn}</span>
            </PhysicalButton>

            <PhysicalButton
              onClick={() => {
                soundEngine.playPageTurn();
                void loadOverview();
              }}
              className="btn-keycap min-h-[38px] shrink-0 cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
            >
              <RefreshCw className={`relative z-10 h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span className="relative z-10">{copy.modRefreshLabel}</span>
            </PhysicalButton>
          </div>
        </div>

        {overview && !overview.botConfigured && (
          <div className="mt-4 flex items-start gap-2.5 rounded-[2px] border border-neutral-300 bg-neutral-100/80 px-3.5 py-2.5 text-xs text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900/70 dark:text-neutral-200">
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

        {/* Sub-view Dock Tabs */}
        <div className="mt-4">
          <div
            role="tablist"
            aria-label="Moderation workspace"
            className="dock-tray max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap"
          >
            {(
              [
                { id: 'actions', label: copy.modSubActions },
                { id: 'dispatch', label: copy.modSubDispatch },
                {
                  id: 'rooms',
                  label:
                    liveVoiceCount > 0
                      ? `${copy.modSubRooms} (${liveVoiceCount})`
                      : copy.modSubRooms,
                },
                { id: 'server', label: copy.modSubServer },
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
                  className={`dock-key min-h-[34px] shrink-0 cursor-pointer px-3 py-1.5 font-mono text-[10.5px] font-medium tracking-[0.1em] uppercase whitespace-nowrap ${
                    active
                      ? 'text-[#faf9f5] dark:text-neutral-950'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mod-subview-pill"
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
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-4 rounded-[2px] border px-3.5 py-2.5 font-mono text-[11px] ${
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
          {/* Left column: Target Picker + Status Filters + Batch Toggle */}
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
                    className="btn-keycap px-2 py-1 font-mono text-[10px] tracking-wider uppercase"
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
                  className={`cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                    batchMode ? 'btn-keycap-active' : 'btn-keycap'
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

            <label className="flex items-center rounded-[2px] border border-neutral-300 px-3 py-2 focus-within:border-neutral-950 dark:border-neutral-800 dark:focus-within:border-white">
              <Search className="me-2 h-3.5 w-3.5 shrink-0 text-neutral-500" />
              <input
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder={copy.modSearchMembersPlaceholder}
                className="w-full bg-transparent text-xs text-neutral-950 placeholder:text-neutral-500 focus:outline-none dark:text-white"
              />
            </label>

            {/* Quick Target Status Filter Strip */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: copy.modTargetFilterAll },
                  { id: 'in_vc', label: copy.modTargetFilterVc },
                  { id: 'muted', label: copy.modTargetFilterMuted },
                  { id: 'timed_out', label: copy.modTargetFilterTimedOut },
                  { id: 'strikes', label: copy.modTargetFilterStrikes },
                ] as const
              ).map((chip) => {
                const active = targetFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setTargetFilter(chip.id);
                    }}
                    className={`cursor-pointer px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                      active ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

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
                className="min-w-0 flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 font-mono text-[11px] text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-800 dark:text-white dark:focus:border-white"
              />
              <button
                type="submit"
                disabled={!isValidSnowflake(directIdInput)}
                className="btn-keycap shrink-0 cursor-pointer px-3 py-2 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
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
          <div className="space-y-5 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5 lg:col-span-7">
            {/* Batch Multi-Member Enforcement Bar */}
            {batchMode && selectedBatchIds.length > 0 && (
              <div className="space-y-3 rounded-[3px] border border-neutral-900 bg-neutral-950/[0.03] p-3.5 dark:border-neutral-400 dark:bg-white/[0.03]">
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
                    className="btn-keycap px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase"
                  >
                    {copy.modBatchClearLabel}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('mute')}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <MicOff className="h-3 w-3" />
                    <span>{copy.modBatchMute}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('unmute')}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Mic className="h-3 w-3" />
                    <span>{copy.modBatchUnmute}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('timeout_10m')}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Clock className="h-3 w-3" />
                    <span>{copy.modBatchTimeout10m}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleBatchAction('timeout_1h')}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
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
                        className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                      >
                        <Ban className="h-3 w-3" />
                        <span>{copy.modBatchConfirmDanger}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingBatchDanger(null)}
                        className="btn-keycap min-h-[34px] cursor-pointer px-2.5 py-1 font-mono text-[10px] whitespace-nowrap uppercase"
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
                        className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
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
                        className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                      >
                        <UserX className="h-3 w-3" />
                        <span>{copy.modBatchBanBlacklist}</span>
                      </button>
                    </>
                  )}
                </div>

                {overview && overview.roles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-2.5 dark:border-neutral-800">
                    <span className="font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                      {copy.modBatchRoleLabel}:
                    </span>
                    <select
                      value={batchRoleId}
                      onChange={(e) => setBatchRoleId(e.target.value)}
                      className="min-h-[32px] min-w-0 flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2 py-1 font-mono text-[11px] text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white sm:min-w-[140px]"
                    >
                      {overview.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction !== null || !batchRoleId}
                      onClick={() => void handleBatchAction('role_add')}
                      className="btn-keycap-primary min-h-[32px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{copy.modBatchRoleAddBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null || !batchRoleId}
                      onClick={() => void handleBatchAction('role_remove')}
                      className="btn-keycap min-h-[32px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                    >
                      <span>{copy.modBatchRoleRemoveBtn}</span>
                    </button>
                  </div>
                )}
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
                      {targetMember && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {copy.msgsCount(targetMember.messagesTotal ?? 0)}
                          </span>
                          {(targetMember.voiceMinutesTotal ?? 0) > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {formatVoiceDuration(targetMember.voiceMinutesTotal ?? 0, lang)}
                              </span>
                            </>
                          )}
                        </>
                      )}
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

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyMention();
                      }}
                      className={`min-h-[34px] shrink-0 cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                        copiedMention ? 'btn-keycap-active' : 'btn-keycap'
                      }`}
                    >
                      {copiedMention ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Hash className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedMention ? copy.copiedLabel : copy.modCopyMentionBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyTargetReport();
                      }}
                      className={`min-h-[34px] shrink-0 cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                        copiedTargetReport ? 'btn-keycap-active' : 'btn-keycap'
                      }`}
                    >
                      {copiedTargetReport ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedTargetReport ? copy.modCopyReportDone : copy.modCopyReportBtn}</span>
                    </button>
                  </div>
                </div>

                {targetWarningCount >= 3 && !isTargetOwner && (
                  <div className="flex items-start gap-2 rounded-[2px] border border-neutral-900 bg-neutral-950/[0.04] px-3 py-2 font-mono text-[10.5px] text-neutral-950 dark:border-neutral-300 dark:bg-white/[0.04] dark:text-white">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.modWarnThresholdAlert(targetWarningCount)}</span>
                  </div>
                )}

                {/* Audit Reason */}
                <div className="space-y-2">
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
                      className="w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-500 uppercase dark:text-neutral-400">
                      {copy.modReasonPresetsLabel}:
                    </span>
                    {copy.modReasonPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          soundEngine.playTapDetent();
                          triggerHaptic(5);
                          setReason(preset);
                        }}
                        className={`min-h-[26px] cursor-pointer px-2 py-0.5 font-mono text-[9.5px] tracking-wider uppercase ${
                          reason.trim() === preset ? 'btn-keycap-active' : 'btn-keycap'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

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
                      className={`min-h-[38px] cursor-pointer gap-1.5 px-2.5 py-2 font-mono text-[10.5px] tracking-wider uppercase ${
                        isMuted ? 'btn-keycap-active' : 'btn-keycap'
                      }`}
                    >
                      <MicOff className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceMute}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle(selectedTargetId, 'mute', false)}
                      className="btn-keycap min-h-[38px] cursor-pointer gap-1.5 px-2.5 py-2 font-mono text-[10.5px] tracking-wider uppercase"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceUnmute}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle(selectedTargetId, 'deafen', true)}
                      aria-pressed={isDeafened}
                      className={`min-h-[38px] cursor-pointer gap-1.5 px-2.5 py-2 font-mono text-[10.5px] tracking-wider uppercase ${
                        isDeafened ? 'btn-keycap-active' : 'btn-keycap'
                      }`}
                    >
                      <HeadphoneOff className="h-3.5 w-3.5" />
                      <span>{copy.modVoiceDeafen}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleVoiceToggle(selectedTargetId, 'deafen', false)}
                      className="btn-keycap min-h-[38px] cursor-pointer gap-1.5 px-2.5 py-2 font-mono text-[10.5px] tracking-wider uppercase"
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
                      className="btn-keycap-danger min-h-[36px] shrink-0 cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                      <span>{copy.modVcDisconnectBtn}</span>
                    </button>

                    {overview && overview.voiceChannels.length > 0 && (
                      <div className="flex min-w-0 w-full flex-1 items-center gap-2 sm:w-auto sm:min-w-[220px]">
                        <select
                          aria-label={copy.modVcMoveLabel}
                          value={moveChannelId}
                          onChange={(e) => setMoveChannelId(e.target.value)}
                          className="min-h-[36px] min-w-0 flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-[10.5px] text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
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
                          className="btn-keycap min-h-[36px] shrink-0 cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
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
                        className="btn-keycap min-h-[36px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Clock className="h-3 w-3" />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleTimeout(null)}
                      className="btn-keycap min-h-[36px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
                    >
                      <span>{copy.modTimeoutClear}</span>
                    </button>

                    <form onSubmit={handleCustomTimeoutSubmit} className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={40320}
                        step={1}
                        inputMode="numeric"
                        value={customTimeoutMins}
                        onChange={(e) => setCustomTimeoutMins(e.target.value)}
                        placeholder={copy.modCustomTimeoutPlaceholder}
                        disabled={busyAction !== null || isTargetOwner}
                        className="min-h-[36px] w-20 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 font-mono text-[10.5px] text-neutral-950 tabular-nums placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                      />
                      <button
                        type="submit"
                        disabled={
                          busyAction !== null ||
                          isTargetOwner ||
                          !customTimeoutMins.trim() ||
                          Number.parseInt(customTimeoutMins.trim(), 10) < 1 ||
                          Number.parseInt(customTimeoutMins.trim(), 10) > 40320
                        }
                        className="btn-keycap min-h-[36px] cursor-pointer gap-1 px-2.5 py-1.5 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Clock className="h-3 w-3" />
                        <span>{copy.modCustomTimeoutBtn}</span>
                      </button>
                    </form>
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
                      className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:w-auto sm:min-w-[180px]"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null || !nickInput.trim()}
                      onClick={() => handleNicknameSave(false)}
                      className="btn-keycap-primary min-h-[36px] shrink-0 cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                    >
                      {copy.modNickSaveBtn}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleNicknameSave(true)}
                      className="btn-keycap min-h-[36px] shrink-0 cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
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
                              className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wide whitespace-nowrap ${
                                hasRole ? 'btn-keycap-active' : 'btn-keycap'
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

                  {/* Timed Temporary Role Assignment */}
                  {overview && overview.roles.length > 0 && !isTargetOwner && (
                    <div className="space-y-2.5 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-neutral-700 uppercase dark:text-neutral-300">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{copy.modTempRoleHeading}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={tempRoleId}
                          onChange={(e) => setTempRoleId(e.target.value)}
                          className="min-h-[34px] min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 font-mono text-[11px] text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white sm:w-auto sm:min-w-[150px]"
                        >
                          {overview.roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        {([1, 6, 24, 72, 168] as const).map((hrs) => (
                          <button
                            key={hrs}
                            type="button"
                            onClick={() => setTempRoleHours(hrs)}
                            className={`min-h-[34px] cursor-pointer px-2 py-1 font-mono text-[10px] tabular-nums ${
                              tempRoleHours === hrs ? 'btn-keycap-active' : 'btn-keycap'
                            }`}
                          >
                            {hrs >= 24 ? `${hrs / 24}d` : `${hrs}h`}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={busyAction !== null || !tempRoleId}
                          onClick={handleAssignTempRole}
                          className="btn-keycap-primary min-h-[34px] cursor-pointer gap-1 px-3 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                        >
                          <Plus className="h-3 w-3" />
                          <span>{copy.modTempRoleAssignBtn}</span>
                        </button>
                      </div>

                      {overview.tempRoles.length > 0 && (
                        <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                          {overview.tempRoles.map((tr) => (
                            <li
                              key={tr.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                            >
                              <div className="min-w-0 font-mono text-[10px]">
                                <span className="font-semibold text-neutral-950 dark:text-white">
                                  {tr.roleName}
                                </span>
                                <span className="text-neutral-500 dark:text-neutral-400">
                                  {' · '}
                                  {tr.displayName}
                                  {' · '}
                                  {copy.modTempRoleExpiresPrefix}{' '}
                                  <span className="tabular-nums">
                                    {formatModTimestamp(tr.expiresAt, lang)}
                                  </span>
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => handleRevokeTempRole(tr.id, tr.roleName)}
                                className="btn-keycap-danger cursor-pointer px-2 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase"
                              >
                                {copy.modTempRoleRevokeBtn}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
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
                            className={`cursor-pointer px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                              warnSeverity === sev.id ? 'btn-keycap-active' : 'btn-keycap'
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
                          className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:w-auto sm:min-w-[200px]"
                        />
                        <button
                          type="submit"
                          disabled={busyAction !== null || !warnReason.trim()}
                          className="btn-keycap-primary min-h-[36px] shrink-0 cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                        >
                          {copy.modWarnIssueBtn}
                        </button>
                      </div>
                    </form>
                  )}

                  {targetWarnings.length > 0 && (
                    <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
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
                            className="btn-keycap shrink-0 cursor-pointer px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                          >
                            {copy.modWarnRevokeBtn}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Private Staff Notes */}
                <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                    <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.modNotesGroupLabel}</span>
                  </div>

                  <form onSubmit={(e) => void handleAddStaffNote(e)} className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      maxLength={400}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder={copy.modNotePlaceholder}
                      className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:w-auto sm:min-w-[200px]"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null || !noteInput.trim()}
                      className="btn-keycap-primary min-h-[36px] shrink-0 cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                    >
                      {copy.modNoteAddBtn}
                    </button>
                  </form>

                  {targetNotes.length > 0 && (
                    <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                      {targetNotes.map((n) => (
                        <li
                          key={n.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                              {n.authorName} · {formatModTimestamp(n.createdAt, lang)}
                            </p>
                            <p dir="auto" className="text-neutral-800 dark:text-neutral-200">
                              {n.note}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleRemoveStaffNote(n.id)}
                            className="btn-keycap-danger shrink-0 cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>{copy.modNoteDeleteBtn}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Direct Bot Message (DM) */}
                <div className="space-y-2.5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.modDmGroupLabel}</span>
                  </span>

                  <form onSubmit={(e) => void handleSendDirectDm(e)} className="space-y-2">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={dmText}
                      onChange={(e) => setDmText(e.target.value)}
                      placeholder={copy.modDmPlaceholder}
                      className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                        <input
                          type="checkbox"
                          checked={dmAsEmbed}
                          onChange={(e) => setDmAsEmbed(e.target.checked)}
                          className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                        />
                        <span>{copy.modDmWrapEmbedLabel}</span>
                      </label>
                      <button
                        type="submit"
                        disabled={busyAction !== null || !dmText.trim()}
                        className="btn-keycap-primary min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Send className="h-3 w-3" />
                        <span>{copy.modDmSendBtn}</span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Kick & Ban Controls */}
                <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <span className="block font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-900 uppercase dark:text-neutral-200">
                    {copy.modBanishGroupLabel}
                  </span>

                  {isTargetOwner ? (
                    <p className="rounded-[2px] border border-neutral-200 px-3 py-2 font-mono text-[10.5px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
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
                              className={`cursor-pointer px-2.5 py-1 uppercase ${
                                purgeDays === opt.days ? 'btn-keycap-active' : 'btn-keycap'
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
                              className="btn-keycap-danger min-h-[38px] cursor-pointer gap-1.5 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              <span>{copy.modConfirmKickLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="btn-keycap min-h-[38px] cursor-pointer px-3 py-2 font-mono text-[10.5px] whitespace-nowrap uppercase"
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
                            className="btn-keycap-danger min-h-[38px] cursor-pointer gap-1.5 px-3.5 py-2 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase"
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
                              className="btn-keycap-danger min-h-[38px] cursor-pointer gap-1.5 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{copy.modConfirmBanLabel}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirm(null)}
                              className="btn-keycap min-h-[38px] cursor-pointer px-3 py-2 font-mono text-[10.5px] whitespace-nowrap uppercase"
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
                            className="btn-keycap-danger min-h-[38px] cursor-pointer gap-1.5 px-3.5 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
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

      {/* Sub-view 1.5: Bot Dispatch & Embed Studio */}
      {subView === 'dispatch' && (
        <BotDispatchPanel
          lang={lang}
          botNickname={overview?.botNickname ?? null}
          textChannels={overview?.textChannels ?? []}
          roles={overview?.roles ?? []}
          dispatches={overview?.botDispatches ?? []}
          templates={overview?.botTemplates ?? []}
          scheduledDispatches={overview?.scheduledDispatches ?? []}
          autoResponders={overview?.autoResponders ?? []}
          reactionRolePanels={overview?.reactionRolePanels ?? []}
          stickyMessages={overview?.stickyMessages ?? []}
          welcomeConfig={
            overview?.welcomeConfig ?? {
              enabled: false,
              channelId: '',
              channelName: '',
              autoRoleId: null,
              title: '',
              message: '',
              colorHex: '#171717',
              updatedAt: null,
              updatedBy: null,
            }
          }
          busyAction={busyAction}
          executeModRequest={executeModRequest}
        />
      )}

      {/* Sub-view 2: Live Voice Rooms & Official Scroll Decree */}
      {subView === 'rooms' && (
        <div className="mt-5 space-y-6">
          {/* Official Scroll Decree Editor */}
          <form
            onSubmit={(e) => void handleSaveDecree(e)}
            className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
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
              className="w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs font-medium text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
            />
            <textarea
              rows={2}
              maxLength={400}
              value={decreeBody}
              onChange={(e) => setDecreeBody(e.target.value)}
              placeholder={copy.modDecreeBodyPlaceholder}
              className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {overview?.announcement ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleClearDecree()}
                  className="btn-keycap-danger min-h-[36px] cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  {copy.modDecreeClearBtn}
                </button>
              ) : (
                <span />
              )}
              <PhysicalButton
                type="submit"
                disabled={busyAction !== null || (!decreeTitle.trim() && !decreeBody.trim())}
                className="btn-keycap-primary min-h-[38px] cursor-pointer gap-1.5 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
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
                    className="rounded-[3px] border border-neutral-200 dark:border-neutral-800"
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
                            className="btn-keycap-primary cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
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
                            className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                          >
                            <Mic className="h-3 w-3" />
                            <span>{copy.modRoomUnmuteAll}</span>
                          </button>
                          {confirmRoomDisconnect === room.channelId ? (
                            <>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void handleRoomDisconnectSweep(room.channelId!, room.channelName)
                                }
                                className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                              >
                                <PhoneOff className="h-3 w-3" />
                                <span>{copy.modRoomDisconnectAll}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRoomDisconnect(null)}
                                className="btn-keycap cursor-pointer px-2 py-1 font-mono text-[10px] whitespace-nowrap uppercase"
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
                                setConfirmRoomDisconnect(room.channelId!);
                              }}
                              className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                            >
                              <PhoneOff className="h-3 w-3" />
                              <span>{copy.modRoomDisconnectAll}</span>
                            </button>
                          )}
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
                                className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase ${
                                  occ.serverMuted ? 'btn-keycap-active' : 'btn-keycap'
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
                                className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase ${
                                  occ.serverDeafened ? 'btn-keycap-active' : 'btn-keycap'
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
                                  className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase"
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
              <p className="rounded-[3px] border border-neutral-200 px-4 py-8 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modRoomsEmpty}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 3: Server Lockdown, Governance, AutoMod, Emojis, Channels, Roles, Events & Rules */}
      {subView === 'server' && (
        <div className="mt-5 space-y-6">
          {/* Emergency Raid Lockdown Banner */}
          {(() => {
            const totalText = overview?.textChannels.length ?? 0;
            const lockedText = overview?.textChannels.filter((c) => c.locked).length ?? 0;
            return (
              <section className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.modRaidLockdownHeading}</span>
                    </div>
                    <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                      {copy.modRaidLockdownSubheading}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-neutral-300 px-2.5 py-1 font-mono text-[10px] text-neutral-700 tabular-nums uppercase dark:border-neutral-700 dark:text-neutral-300">
                      {copy.modRaidLockdownStatusLabel(lockedText, totalText)}
                    </span>
                    {confirmRaidLockdown ? (
                      <>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleRaidLockdown(true)}
                          className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                        >
                          <Lock className="h-3 w-3" />
                          <span>{copy.modRaidLockConfirmBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRaidLockdown(false)}
                          className="btn-keycap min-h-[34px] cursor-pointer px-2.5 py-1.5 font-mono text-[10px] uppercase"
                        >
                          {copy.modCancelLabel}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction !== null || totalText === 0}
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setConfirmRaidLockdown(true);
                        }}
                        className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Lock className="h-3 w-3" />
                        <span>{copy.modRaidLockAllBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyAction !== null || lockedText === 0}
                      onClick={() => void handleRaidLockdown(false)}
                      className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                    >
                      <Unlock className="h-3 w-3" />
                      <span>{copy.modRaidUnlockAllBtn}</span>
                    </button>
                  </div>
                </div>
              </section>
            );
          })()}

          {/* Server Governance & Security Levels */}
          <form
            onSubmit={(e) => void handleSaveGovernance(e)}
            className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
          >
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modGovernanceHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modGovernanceSubheading}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modGovernanceNameLabel}
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={govName}
                  onChange={(e) => setGovName(e.target.value)}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modGovernanceVerifyLabel}
                </span>
                <select
                  value={govVerifyLevel}
                  onChange={(e) => setGovVerifyLevel(Number(e.target.value))}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  {copy.modGovernanceVerifyLevels.map((lvl, idx) => (
                    <option key={idx} value={idx}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modGovernanceNotifyLabel}
                </span>
                <select
                  value={govNotifyLevel}
                  onChange={(e) => setGovNotifyLevel(Number(e.target.value))}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  <option value={0}>{copy.modGovernanceNotifyAll}</option>
                  <option value={1}>{copy.modGovernanceNotifyMentions}</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modGovernanceFilterLabel}
                </span>
                <select
                  value={govContentFilter}
                  onChange={(e) => setGovContentFilter(Number(e.target.value))}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  {copy.modGovernanceFilterLevels.map((lvl, idx) => (
                    <option key={idx} value={idx}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex justify-end">
              <PhysicalButton
                type="submit"
                disabled={busyAction !== null || !govName.trim()}
                className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-4 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
              >
                <Shield className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{copy.modGovernanceSaveBtn}</span>
              </PhysicalButton>
            </div>
          </form>

          {/* Native Discord AutoMod Shield Studio */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modAutoModHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modAutoModSubheading}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleCreateAutoMod(e)}
              className="space-y-2.5 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800"
            >
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAutoModMode('keyword')}
                  className={`min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] uppercase ${
                    autoModMode === 'keyword' ? 'btn-keycap-active' : 'btn-keycap'
                  }`}
                >
                  {copy.modAutoModModeKeyword}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoModMode('mention_spam')}
                  className={`min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] uppercase ${
                    autoModMode === 'mention_spam' ? 'btn-keycap-active' : 'btn-keycap'
                  }`}
                >
                  {copy.modAutoModModeMentionSpam}
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  maxLength={100}
                  value={autoModName}
                  onChange={(e) => setAutoModName(e.target.value)}
                  placeholder={copy.modAutoModNamePlaceholder}
                  className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                />
                <select
                  value={autoModTimeoutSeconds}
                  onChange={(e) => setAutoModTimeoutSeconds(e.target.value)}
                  className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  <option value="0">{copy.modAutoModTimeoutNone}</option>
                  <option value="60">{copy.modAutoModTimeoutLabel}: 60s</option>
                  <option value="300">{copy.modAutoModTimeoutLabel}: 5m</option>
                  <option value="600">{copy.modAutoModTimeoutLabel}: 10m</option>
                  <option value="3600">{copy.modAutoModTimeoutLabel}: 1h</option>
                </select>
                <select
                  value={autoModAlertChannelId}
                  onChange={(e) => setAutoModAlertChannelId(e.target.value)}
                  className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  <option value="">{copy.modAutoModAlertChannelNone}</option>
                  {overview?.textChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))}
                </select>
              </div>

              {autoModMode === 'keyword' ? (
                <textarea
                  rows={2}
                  maxLength={1200}
                  value={autoModKeywords}
                  onChange={(e) => setAutoModKeywords(e.target.value)}
                  placeholder={copy.modAutoModKeywordsPlaceholder}
                  className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                />
              ) : (
                <label className="flex items-center gap-2 font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
                  <span>{copy.modAutoModMentionLimitLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    dir="ltr"
                    value={autoModMentionLimit}
                    onChange={(e) => setAutoModMentionLimit(e.target.value)}
                    className="min-h-[34px] w-20 rounded-[2px] border border-neutral-300 bg-transparent px-2 py-1 font-mono text-xs text-neutral-950 tabular-nums focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                  />
                </label>
              )}

              <div className="flex justify-end">
                <PhysicalButton
                  type="submit"
                  disabled={
                    busyAction !== null ||
                    !autoModName.trim() ||
                    (autoModMode === 'keyword' && !autoModKeywords.trim())
                  }
                  className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                >
                  <Plus className="relative z-10 h-3 w-3" />
                  <span className="relative z-10">{copy.modAutoModCreateBtn}</span>
                </PhysicalButton>
              </div>
            </form>

            {overview && overview.autoModRules.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.autoModRules.map((rule) => (
                  <li
                    key={rule.id}
                    className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-neutral-950 dark:text-white">
                        <span>{rule.name}</span>
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {' · '}
                          {rule.triggerType === 5
                            ? copy.modAutoModModeMentionSpam
                            : copy.modAutoModModeKeyword}
                          {rule.mentionTotalLimit ? ` (${rule.mentionTotalLimit})` : ''}
                          {rule.timeoutSeconds ? ` · ${rule.timeoutSeconds}s` : ''}
                        </span>
                      </p>
                      {rule.keywordFilter.length > 0 && (
                        <p className="truncate font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                          {rule.keywordFilter.slice(0, 8).join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleToggleAutoMod(rule.id, rule.name, !rule.enabled)}
                        className={`cursor-pointer px-2.5 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase ${
                          rule.enabled ? 'btn-keycap-active' : 'btn-keycap'
                        }`}
                      >
                        {rule.enabled ? copy.modAutoModPauseBtn : copy.modAutoModEnableBtn}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleDeleteAutoMod(rule.id, rule.name)}
                        className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modAutoModEmpty}
              </p>
            )}
          </section>

          {/* Custom Server Emojis Studio */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modEmojiHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modEmojiSubheading}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleUploadEmoji(e)}
              className="grid gap-2.5 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800 sm:grid-cols-12"
            >
              <input
                type="text"
                maxLength={32}
                dir="ltr"
                value={emojiName}
                onChange={(e) => setEmojiName(e.target.value)}
                placeholder={copy.modEmojiNamePlaceholder}
                className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-4"
              />
              <input
                type="url"
                maxLength={512}
                dir="ltr"
                value={emojiImageUrl}
                onChange={(e) => setEmojiImageUrl(e.target.value)}
                placeholder={copy.modEmojiUrlPlaceholder}
                className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-6"
              />
              <button
                type="submit"
                disabled={busyAction !== null || !emojiName.trim() || !emojiImageUrl.trim()}
                className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase sm:col-span-2"
              >
                <Plus className="h-3 w-3" />
                <span>{copy.modEmojiUploadBtn}</span>
              </button>
            </form>

            {overview && overview.emojis.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {overview.emojis.map((em) => (
                  <div
                    key={em.id}
                    className="flex items-center justify-between gap-2 rounded-[2px] border border-neutral-200 px-3 py-2 dark:border-neutral-800"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={em.imageUrl}
                        alt={em.name}
                        loading="lazy"
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                      <span dir="ltr" className="truncate font-mono text-xs text-neutral-950 dark:text-white">
                        :{em.name}:
                      </span>
                    </div>
                    {confirmDeleteEmojiId === em.id ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleDeleteEmoji(em.id, em.name)}
                          className="btn-keycap-danger cursor-pointer px-2 py-1 font-mono text-[9.5px] uppercase"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEmojiId(null)}
                          className="btn-keycap cursor-pointer px-2 py-1 font-mono text-[9.5px] uppercase"
                        >
                          {copy.modCancelLabel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => setConfirmDeleteEmojiId(em.id)}
                        className="btn-keycap-danger shrink-0 cursor-pointer px-2 py-1 font-mono text-[9.5px] uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modEmojiEmpty}
              </p>
            )}
          </section>

          {/* Channel Webhooks Studio */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modWebhookHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modWebhookSubheading}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleCreateWebhook(e)}
              className="grid gap-2.5 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800 sm:grid-cols-12"
            >
              <select
                value={webhookChannelId}
                onChange={(e) => setWebhookChannelId(e.target.value)}
                className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white sm:col-span-4"
              >
                {overview?.textChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={80}
                value={webhookName}
                onChange={(e) => setWebhookName(e.target.value)}
                placeholder={copy.modWebhookNamePlaceholder}
                className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-5"
              />
              <button
                type="submit"
                disabled={busyAction !== null || !webhookChannelId || !webhookName.trim()}
                className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase sm:col-span-3"
              >
                <Plus className="h-3 w-3" />
                <span>{copy.modWebhookCreateBtn}</span>
              </button>
            </form>

            {overview && overview.webhooks.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.webhooks.map((wh) => (
                  <li key={wh.id} className="space-y-2 px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-medium text-neutral-950 dark:text-white">
                          <span>{wh.name}</span>
                          <span className="text-neutral-500 dark:text-neutral-400">
                            {' · #'}
                            {wh.channelName}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleDeleteWebhook(wh.id, wh.name)}
                        className="btn-keycap-danger shrink-0 cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={400}
                        value={webhookTestText[wh.id] ?? ''}
                        onChange={(e) =>
                          setWebhookTestText((prev) => ({ ...prev, [wh.id]: e.target.value }))
                        }
                        placeholder={copy.modWebhookTestPlaceholder}
                        className="min-h-[32px] min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[180px]"
                      />
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleTestWebhook(wh.id, wh.name)}
                        className="btn-keycap min-h-[32px] cursor-pointer gap-1 px-3 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Send className="h-3 w-3" />
                        <span>{copy.modWebhookTestBtn}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modWebhookEmpty}
              </p>
            )}
          </section>

          {/* Inactive Member Prune Preview & Cleanup */}
          <section className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modPruneHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modPruneSubheading}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {([7, 14, 30] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setPruneDays(d);
                      setPrunePreviewCount(null);
                      setConfirmPrune(false);
                    }}
                    className={`min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] tabular-nums uppercase ${
                      pruneDays === d ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    {copy.modPruneDaysLabel(d)}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={loadingPrunePreview || busyAction !== null}
                  onClick={() => void handlePreviewPrune()}
                  className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingPrunePreview ? 'animate-spin' : ''}`} />
                  <span>{copy.modPruneCheckBtn}</span>
                </button>
                {prunePreviewCount !== null && (
                  <span className="border border-neutral-300 px-2.5 py-1 font-mono text-[10px] font-medium text-neutral-950 tabular-nums dark:border-neutral-700 dark:text-white">
                    {copy.modPrunePreviewResult(prunePreviewCount, pruneDays)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {confirmPrune ? (
                  <>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleExecutePrune()}
                      className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                    >
                      <UserMinus className="h-3 w-3" />
                      <span>{copy.modPruneConfirmBtn(prunePreviewCount)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPrune(false)}
                      className="btn-keycap min-h-[34px] cursor-pointer px-2.5 py-1.5 font-mono text-[10px] uppercase"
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
                      setConfirmPrune(true);
                    }}
                    className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <UserMinus className="h-3 w-3" />
                    <span>{copy.modPruneExecuteBtn}</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Discord Channel Creator & Matrix (Slowmode, Lock, Topic, Delete) */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modSlowmodeHeading}</span>
            </div>

            {/* Create Discord Channel Form */}
            <form
              onSubmit={(e) => void handleCreateChannel(e)}
              className="space-y-2.5 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800"
            >
              <span className="block font-mono text-[10px] font-medium tracking-[0.14em] text-neutral-700 uppercase dark:text-neutral-300">
                {copy.modCreateChannelHeading}
              </span>
              <div className="grid gap-2 sm:grid-cols-12">
                <div className="flex gap-1.5 sm:col-span-4">
                  <button
                    type="button"
                    onClick={() => setNewChannelType(0)}
                    className={`min-h-[34px] flex-1 cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] uppercase ${
                      newChannelType === 0 ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Hash className="h-3 w-3" />
                    <span>{copy.modCreateChannelTextType}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewChannelType(2)}
                    className={`min-h-[34px] flex-1 cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] uppercase ${
                      newChannelType === 2 ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>{copy.modCreateChannelVoiceType}</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={96}
                  dir="ltr"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder={copy.modCreateChannelNamePlaceholder}
                  className="min-h-[34px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-4"
                />
                {newChannelType === 0 ? (
                  <input
                    type="text"
                    maxLength={256}
                    value={newChannelTopic}
                    onChange={(e) => setNewChannelTopic(e.target.value)}
                    placeholder={copy.modChannelTopicPlaceholder}
                    className="min-h-[34px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-4"
                  />
                ) : (
                  <div className="hidden sm:col-span-4 sm:block" />
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busyAction !== null || !newChannelName.trim()}
                  className="btn-keycap-primary min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  <Plus className="h-3 w-3" />
                  <span>{copy.modCreateChannelBtn}</span>
                </button>
              </div>
            </form>

            {overview && overview.textChannels.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.textChannels.slice(0, 18).map((ch) => {
                  const editingThisTopic = editingTopicChannelId === ch.id;
                  return (
                    <li key={ch.id} className="space-y-2.5 px-3.5 py-3">
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span dir="ltr" className="truncate font-mono text-xs font-medium text-neutral-950 dark:text-white">
                              #{ch.name}
                            </span>
                            <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                              · {formatSlowmodeLabel(ch.rateLimitPerUser, copy.modSlowmodeOff)}
                            </span>
                            {ch.locked && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-neutral-950 dark:text-white">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                <span>{copy.modChannelLockedStatus}</span>
                              </span>
                            )}
                          </div>
                          {ch.topic && (
                            <p dir="auto" className="mt-0.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                              {ch.topic}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {([0, 5, 15, 30, 60, 300] as const).map((sec) => {
                            const active = ch.rateLimitPerUser === sec;
                            return (
                              <button
                                key={sec}
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => handleChannelSlowmode(ch.id, ch.name, sec)}
                                className={`cursor-pointer px-2.5 py-1 font-mono text-[10px] tabular-nums uppercase ${
                                  active ? 'btn-keycap-active' : 'btn-keycap'
                                }`}
                              >
                                {formatSlowmodeLabel(sec, copy.modSlowmodeOff)}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleToggleChannelLock(ch.id, ch.name, !ch.locked)}
                            className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                              ch.locked ? 'btn-keycap-active' : 'btn-keycap-danger'
                            }`}
                          >
                            {ch.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                            <span>{ch.locked ? copy.modChannelUnlockBtn : copy.modChannelLockBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playTapDetent();
                              if (editingThisTopic) {
                                setEditingTopicChannelId(null);
                              } else {
                                setEditingTopicChannelId(ch.id);
                                setTopicInput(ch.topic ?? '');
                              }
                            }}
                            className="btn-keycap cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] uppercase"
                            aria-label={`Edit #${ch.name} topic`}
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectorChannelId(ch.id);
                              void handleLoadChannelMessages(ch.id);
                            }}
                            className="btn-keycap cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] uppercase"
                            aria-label={`Inspect #${ch.name} messages`}
                          >
                            <MessageSquare className="h-3 w-3" />
                          </button>
                          {confirmDeleteChannelId === ch.id ? (
                            <>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleDeleteChannel(ch.id, ch.name)}
                                className="btn-keycap-danger cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] font-medium uppercase"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>{copy.modChannelDeleteBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteChannelId(null)}
                                className="btn-keycap cursor-pointer px-2 py-1 font-mono text-[10px] uppercase"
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
                                setConfirmDeleteChannelId(ch.id);
                              }}
                              className="btn-keycap-danger cursor-pointer gap-1 px-2 py-1 font-mono text-[10px] uppercase"
                              aria-label={`Delete #${ch.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {editingThisTopic && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            maxLength={1024}
                            value={topicInput}
                            onChange={(e) => setTopicInput(e.target.value)}
                            placeholder={copy.modChannelTopicPlaceholder}
                            className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[180px]"
                          />
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleSaveChannelTopic(ch.id, ch.name)}
                            className="btn-keycap-primary cursor-pointer px-3 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                          >
                            {copy.modChannelSaveTopicBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTopicChannelId(null)}
                            className="btn-keycap cursor-pointer px-2.5 py-1 font-mono text-[10px] uppercase"
                          >
                            {copy.modCancelLabel}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modSlowmodeEmpty}
              </p>
            )}
          </section>

          {/* Channel Message Inspector & Bulk Purge */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modChannelInspectorHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modChannelInspectorSubheading}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={inspectorChannelId}
                onChange={(e) => {
                  setInspectorChannelId(e.target.value);
                  setConfirmPurge(false);
                }}
                className="min-h-[36px] min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white sm:w-auto sm:min-w-[160px] sm:max-w-xs"
              >
                {overview && overview.textChannels.length > 0 ? (
                  overview.textChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))
                ) : (
                  <option value="">{copy.modSlowmodeEmpty}</option>
                )}
              </select>

              <button
                type="button"
                disabled={loadingInspector || !inspectorChannelId}
                onClick={() => void handleLoadChannelMessages()}
                className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
              >
                <RefreshCw className={`h-3 w-3 ${loadingInspector ? 'animate-spin' : ''}`} />
                <span>{copy.modChannelLoadMsgsBtn}</span>
              </button>

              <div className="flex flex-wrap items-center gap-1.5 sm:border-s sm:border-neutral-200 sm:ps-2.5 sm:dark:border-neutral-800">
                {(['10', '25', '50'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPurgeCount(preset)}
                    className={`cursor-pointer px-2 py-1 font-mono text-[10px] tabular-nums ${
                      purgeCount === preset ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
                <input
                  type="number"
                  min={2}
                  max={100}
                  dir="ltr"
                  value={purgeCount}
                  onChange={(e) => {
                    setPurgeCount(e.target.value);
                    setConfirmPurge(false);
                  }}
                  placeholder={copy.modChannelPurgeCountPlaceholder}
                  className="min-h-[34px] w-16 rounded-[2px] border border-neutral-300 bg-transparent px-2 py-1 font-mono text-xs tabular-nums text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                />
                {confirmPurge ? (
                  <>
                    <button
                      type="button"
                      disabled={busyAction !== null || !inspectorChannelId}
                      onClick={() => void handleBulkPurge()}
                      className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{copy.modChannelPurgeBtn} ({purgeCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPurge(false)}
                      className="btn-keycap min-h-[34px] cursor-pointer px-2 py-1 font-mono text-[10px] uppercase"
                    >
                      {copy.modCancelLabel}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction !== null || !inspectorChannelId}
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setConfirmPurge(true);
                    }}
                    className="btn-keycap-danger min-h-[34px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{copy.modChannelPurgeBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {inspectorMessages.length > 0 && (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {inspectorMessages.map((msg) => (
                  <li
                    key={msg.id}
                    className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10.5px] text-neutral-950 dark:text-white">
                        <span className="font-semibold">{msg.authorName}</span>
                        {msg.isBot && (
                          <span className="ms-1.5 font-mono text-[9px] uppercase text-neutral-500 dark:text-neutral-400">
                            [BOT]
                          </span>
                        )}
                        {msg.pinned && (
                          <span className="ms-1.5 font-mono text-[9px] font-semibold uppercase text-neutral-700 dark:text-neutral-300">
                            · {copy.modDispatchPinBtn}
                          </span>
                        )}
                        <span className="ms-2 text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                          {formatModTimestamp(msg.timestamp, lang)}
                        </span>
                      </p>
                      <p dir="auto" className="mt-0.5 break-words text-xs text-neutral-800 dark:text-neutral-200">
                        {msg.content || (msg.embedTitle ? `[Embed] ${msg.embedTitle}` : '[Attachment / Embed]')}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {(['✅', '🔥'] as const).map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleInspectorReact(msg, emoji)}
                          className="btn-keycap cursor-pointer px-2 py-1 text-xs"
                          title={copy.modDispatchAddReactionBtn}
                        >
                          {emoji}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleInspectorPinToggle(msg)}
                        className="btn-keycap cursor-pointer gap-1 px-2 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase"
                      >
                        {msg.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                        <span>{msg.pinned ? copy.modDispatchUnpinBtn : copy.modDispatchPinBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleInspectorDeleteMsg(msg)}
                        className="btn-keycap-danger cursor-pointer gap-1 px-2 py-1 font-mono text-[9.5px] whitespace-nowrap uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{copy.modDispatchDeleteBtn}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Instant Server Invite Generator */}
          <form
            onSubmit={(e) => void handleCreateInvite(e)}
            className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
          >
            <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modInviteGenHeading}</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modDispatchChannelLabel}
                </span>
                <select
                  value={inviteChannelId}
                  onChange={(e) => setInviteChannelId(e.target.value)}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  {overview?.textChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modInviteMaxUsesLabel}
                </span>
                <select
                  value={inviteMaxUses}
                  onChange={(e) => setInviteMaxUses(e.target.value)}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  <option value="0">Unlimited</option>
                  <option value="1">1</option>
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="100">100</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modInviteMaxAgeLabel}
                </span>
                <select
                  value={inviteMaxAge}
                  onChange={(e) => setInviteMaxAge(e.target.value)}
                  className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                >
                  <option value="1800">30m</option>
                  <option value="3600">1h</option>
                  <option value="21600">6h</option>
                  <option value="86400">24h</option>
                  <option value="604800">7d</option>
                  <option value="0">Never</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {generatedInvite ? (
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[2px] border border-neutral-300 px-3 py-1.5 dark:border-neutral-700">
                  <span dir="ltr" className="min-w-0 flex-1 truncate font-mono text-xs text-neutral-950 dark:text-white">
                    {generatedInvite}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(generatedInvite);
                      soundEngine.playCopyChime();
                      setCopiedInvite(true);
                      window.setTimeout(() => setCopiedInvite(false), 1800);
                    }}
                    className="btn-keycap shrink-0 cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] uppercase"
                  >
                    {copiedInvite ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedInvite ? copy.copiedLabel : copy.modInviteGenBtn}</span>
                  </button>
                </div>
              ) : (
                <span />
              )}

              <PhysicalButton
                type="submit"
                disabled={busyAction !== null || !inviteChannelId}
                className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
              >
                <Link2 className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{copy.modInviteGenBtn}</span>
              </PhysicalButton>
            </div>
          </form>

          {/* Active Server Invites Ledger */}
          <section className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modInvitesActiveHeading}</span>
            </div>

            {overview && overview.invites.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.invites.map((inv) => (
                  <li
                    key={inv.code}
                    className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p dir="ltr" className="truncate font-mono text-xs font-medium text-neutral-950 dark:text-white">
                        {inv.code} · #{inv.channelName}
                      </p>
                      <p className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {inv.inviterName} · {inv.uses}
                        {inv.maxUses && inv.maxUses > 0 ? `/${inv.maxUses}` : ''} uses
                        {inv.expiresAt ? ` · exp ${formatModTimestamp(inv.expiresAt, lang)}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(inv.url);
                          soundEngine.playCopyChime();
                        }}
                        className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] uppercase"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleRevokeInvite(inv.code)}
                        className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{copy.modInviteRevokeBtn}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modInvitesEmpty}
              </p>
            )}
          </section>

          {/* Discord Role Studio */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modRoleStudioHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modRoleStudioSubheading}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleCreateRole(e)}
              className="space-y-2.5 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="color"
                  value={newRoleColor}
                  onChange={(e) => setNewRoleColor(e.target.value)}
                  className="h-9 w-11 cursor-pointer rounded-[2px] border border-neutral-300 bg-transparent p-0.5 dark:border-neutral-700"
                />
                <input
                  type="text"
                  maxLength={96}
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder={copy.modRoleCreateNamePlaceholder}
                  className="min-h-[36px] min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[180px]"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={newRoleHoist}
                    onChange={(e) => setNewRoleHoist(e.target.checked)}
                    className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                  />
                  <span>{copy.modRoleHoistLabel}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={newRoleMentionable}
                    onChange={(e) => setNewRoleMentionable(e.target.checked)}
                    className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                  />
                  <span>{copy.modRoleMentionableLabel}</span>
                </label>
                <button
                  type="submit"
                  disabled={busyAction !== null || !newRoleName.trim()}
                  className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  <Plus className="h-3 w-3" />
                  <span>{copy.modRoleCreateBtn}</span>
                </button>
              </div>
            </form>

            {overview && overview.roles.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.roles.map((r) => {
                  const isEditingThis = editingRole?.id === r.id;
                  const swatchHex = roleIntToHex(r.color);
                  return (
                    <li key={r.id} className="space-y-2 px-3.5 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-neutral-300 dark:border-neutral-700"
                            style={{ backgroundColor: swatchHex }}
                            aria-hidden="true"
                          />
                          <span className="truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                            {r.name}
                          </span>
                          <span dir="ltr" className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                            {swatchHex.toUpperCase()}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playTapDetent();
                              if (isEditingThis) {
                                setEditingRole(null);
                              } else {
                                setEditingRole({
                                  id: r.id,
                                  name: r.name,
                                  colorHex: swatchHex,
                                });
                              }
                            }}
                            className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] uppercase"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          {confirmDeleteRoleId === r.id ? (
                            <>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleDeleteRole(r.id, r.name)}
                                className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>{copy.modRoleDeleteBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRoleId(null)}
                                className="btn-keycap cursor-pointer px-2 py-1 font-mono text-[9.5px] uppercase"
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
                                setConfirmDeleteRoleId(r.id);
                              }}
                              className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] uppercase"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditingThis && editingRole && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="color"
                            value={editingRole.colorHex}
                            onChange={(e) =>
                              setEditingRole((prev) =>
                                prev ? { ...prev, colorHex: e.target.value } : prev,
                              )
                            }
                            className="h-8 w-10 cursor-pointer rounded-[2px] border border-neutral-300 bg-transparent p-0.5 dark:border-neutral-700"
                          />
                          <input
                            type="text"
                            maxLength={96}
                            value={editingRole.name}
                            onChange={(e) =>
                              setEditingRole((prev) =>
                                prev ? { ...prev, name: e.target.value } : prev,
                              )
                            }
                            className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[160px]"
                          />
                          <button
                            type="button"
                            disabled={busyAction !== null || !editingRole.name.trim()}
                            onClick={() => void handleSaveRoleEdit()}
                            className="btn-keycap-primary cursor-pointer px-3 py-1 font-mono text-[10px] tracking-wider uppercase"
                          >
                            {copy.modRoleSaveBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRole(null)}
                            className="btn-keycap cursor-pointer px-2.5 py-1 font-mono text-[10px] uppercase"
                          >
                            {copy.modCancelLabel}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modRolesEmpty}
              </p>
            )}
          </section>

          {/* Discord Server Scheduled Events */}
          <section className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.modEventsHeading}</span>
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                {copy.modEventsSubheading}
              </p>
            </div>

            <form
              onSubmit={(e) => void handleCreateEvent(e)}
              className="space-y-2.5 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800"
            >
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setNewEventType('voice')}
                  className={`min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] uppercase ${
                    newEventType === 'voice' ? 'btn-keycap-active' : 'btn-keycap'
                  }`}
                >
                  {copy.modEventVoiceType}
                </button>
                <button
                  type="button"
                  onClick={() => setNewEventType('external')}
                  className={`min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] uppercase ${
                    newEventType === 'external' ? 'btn-keycap-active' : 'btn-keycap'
                  }`}
                >
                  {copy.modEventExternalType}
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  maxLength={100}
                  value={newEventName}
                  onChange={(e) => setNewEventName(e.target.value)}
                  placeholder={copy.modEventNamePlaceholder}
                  className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                />
                {newEventType === 'voice' ? (
                  <select
                    value={newEventChannelId}
                    onChange={(e) => setNewEventChannelId(e.target.value)}
                    className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                  >
                    {overview?.voiceChannels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    maxLength={100}
                    value={newEventLocation}
                    onChange={(e) => setNewEventLocation(e.target.value)}
                    placeholder={copy.modEventLocationPlaceholder}
                    className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                  />
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="block font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.modEventStartLabel}
                  </span>
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={newEventStart}
                    onChange={(e) => setNewEventStart(e.target.value)}
                    className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="block font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.modEventDescPlaceholder}
                  </span>
                  <input
                    type="text"
                    maxLength={800}
                    value={newEventDesc}
                    onChange={(e) => setNewEventDesc(e.target.value)}
                    placeholder={copy.modEventDescPlaceholder}
                    className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <PhysicalButton
                  type="submit"
                  disabled={
                    busyAction !== null ||
                    !newEventName.trim() ||
                    (newEventType === 'voice' && !newEventChannelId) ||
                    (newEventType === 'external' && !newEventLocation.trim())
                  }
                  className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                >
                  <Sparkles className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{copy.modEventCreateBtn}</span>
                </PhysicalButton>
              </div>
            </form>

            {overview && overview.scheduledEvents.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[2px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {overview.scheduledEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p dir="auto" className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                        {ev.name}
                      </p>
                      <p className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {formatModTimestamp(ev.scheduledStartTime, lang)}
                        {ev.location ? ` · ${ev.location}` : ''}
                        {ev.userCount != null ? ` · ${ev.userCount} interested` : ''}
                      </p>
                      {ev.description && (
                        <p dir="auto" className="mt-0.5 text-xs text-neutral-700 dark:text-neutral-300">
                          {ev.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleDeleteEvent(ev.id, ev.name)}
                      className="btn-keycap-danger shrink-0 cursor-pointer gap-1 px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{copy.modCancelLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[2px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modEventEmpty}
              </p>
            )}
          </section>

          {/* Family Code Editor (Live Public Rules) */}
          <form
            onSubmit={(e) => void handleSaveRules(e)}
            className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.modRulesHeading}</span>
                </div>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                  {copy.modRulesHint}
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction !== null || rulesDraft.length >= 20}
                onClick={() => {
                  soundEngine.playTapDetent();
                  setRulesDirty(true);
                  setRulesDraft((prev) => [
                    ...prev,
                    { id: `rule-${Date.now().toString(36)}`, title: '', summary: '', detail: '' },
                  ]);
                }}
                className="btn-keycap min-h-[34px] shrink-0 cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
              >
                <Plus className="h-3 w-3" />
                <span>{copy.modRulesAddBtn}</span>
              </button>
            </div>

            <div className="space-y-3">
              {rulesDraft.map((rule, idx) => (
                <div
                  key={rule.id || idx}
                  className="space-y-2 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold tracking-wider text-neutral-500 tabular-nums uppercase dark:text-neutral-400">
                      {copy.ruleClausePrefix(idx + 1)}
                    </span>
                    <button
                      type="button"
                      disabled={busyAction !== null || rulesDraft.length <= 1}
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setRulesDirty(true);
                        setRulesDraft((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="btn-keycap-danger cursor-pointer gap-1 px-2 py-1 font-mono text-[9.5px] uppercase"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{copy.modRuleRemoveBtn}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={120}
                    value={rule.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRulesDirty(true);
                      setRulesDraft((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, title: val } : item)),
                      );
                    }}
                    placeholder={copy.modRuleTitlePlaceholder}
                    className="w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs font-medium text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <input
                    type="text"
                    maxLength={220}
                    value={rule.summary}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRulesDirty(true);
                      setRulesDraft((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, summary: val } : item)),
                      );
                    }}
                    placeholder={copy.modRuleSummaryPlaceholder}
                    className="w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={rule.detail}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRulesDirty(true);
                      setRulesDraft((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, detail: val } : item)),
                      );
                    }}
                    placeholder={copy.modRuleDetailPlaceholder}
                    className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleResetRules()}
                className="btn-keycap min-h-[36px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{copy.modRulesResetBtn}</span>
              </button>
              <PhysicalButton
                type="submit"
                disabled={busyAction !== null}
                className="btn-keycap-primary min-h-[38px] cursor-pointer gap-1.5 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
              >
                <BookOpen className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{copy.modRulesSaveBtn}</span>
              </PhysicalButton>
            </div>
          </form>
        </div>
      )}

      {/* Sub-view 4: Permanent Blacklist & Active Server Bans */}
      {subView === 'blacklist' && (
        <div className="mt-5 space-y-6">
          <form
            onSubmit={(e) => void handleAddBlacklist(e)}
            className="space-y-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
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
                className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
              <input
                type="text"
                maxLength={64}
                value={blName}
                onChange={(e) => setBlName(e.target.value)}
                placeholder={copy.modBlacklistNamePlaceholder}
                className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
              <input
                type="text"
                maxLength={280}
                value={blReason}
                onChange={(e) => setBlReason(e.target.value)}
                placeholder={copy.modBlacklistReasonPlaceholder}
                className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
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
                className="btn-keycap-primary min-h-[38px] cursor-pointer gap-1.5 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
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
              <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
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
                        className="btn-keycap cursor-pointer px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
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
                        className="btn-keycap-primary cursor-pointer px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                      >
                        {copy.modBlacklistUnbanRemoveBtn}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[3px] border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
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
              <p className="rounded-[3px] border border-neutral-200 px-4 py-4 font-mono text-[11px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {overview.bansError}
              </p>
            ) : overview && overview.bans.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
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
                      className="btn-keycap-primary shrink-0 cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                    >
                      {copy.modUnbanBtn}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[3px] border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modServerBansEmpty}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 5: Moderation Audit Log & Active Strikes Ledger */}
      {subView === 'audit' && (
        <div className="mt-5 space-y-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modAuditHeading}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setAuditSource('panel');
                    }}
                    className={`cursor-pointer px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                      auditSource === 'panel' ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    {copy.modAuditSourcePanel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setAuditSource('discord');
                      if (discordAuditItems.length === 0) {
                        void handleLoadDiscordAudit();
                      }
                    }}
                    className={`cursor-pointer px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                      auditSource === 'discord' ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    {copy.modAuditSourceDiscord}
                  </button>
                </div>
              </div>

              {auditSource === 'discord' ? (
                <button
                  type="button"
                  disabled={loadingDiscordAudit}
                  onClick={() => void handleLoadDiscordAudit()}
                  className="btn-keycap-primary min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingDiscordAudit ? 'animate-spin' : ''}`} />
                  <span>{copy.modAuditDiscordLoadBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!overview}
                  onClick={handleExportAuditJson}
                  className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  <Download className="h-3 w-3" />
                  <span>{copy.modAuditExportJson}</span>
                </button>
              )}
            </div>

            {auditSource === 'panel' ? (
              <>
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
                      { id: 'bot', label: copy.modAuditFilterBot },
                      { id: 'server', label: copy.modAuditFilterServer },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setAuditFilter(cat.id);
                      }}
                      className={`cursor-pointer px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                        auditFilter === cat.id ? 'btn-keycap-active' : 'btn-keycap'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {filteredAuditEntries.length > 0 ? (
                  <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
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
                  <p className="rounded-[3px] border border-neutral-200 px-4 py-8 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                    {copy.modAuditEmpty}
                  </p>
                )}
              </>
            ) : discordAuditItems.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {discordAuditItems.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-medium uppercase text-neutral-950 dark:text-white">
                        <span>{entry.actionLabel}</span>
                        {entry.targetId && (
                          <span className="text-neutral-500 dark:text-neutral-400"> · {entry.targetId}</span>
                        )}
                      </p>
                      <p className="font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
                        <span>{entry.actorName}</span>
                        {entry.reason ? ` · "${entry.reason}"` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                      {entry.createdAt ? formatModTimestamp(entry.createdAt, lang) : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[3px] border border-neutral-200 px-4 py-8 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {loadingDiscordAudit ? '…' : copy.modAuditEmpty}
              </p>
            )}
          </div>

          {/* Active Member Strikes Ledger */}
          <div>
            <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modStrikesLedgerHeading}
            </h3>
            {overview && overview.warnings.length > 0 ? (
              <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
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
                      className="btn-keycap shrink-0 cursor-pointer px-2.5 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                    >
                      {copy.modWarnRevokeBtn}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[3px] border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                {copy.modStrikesLedgerEmpty}
              </p>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
