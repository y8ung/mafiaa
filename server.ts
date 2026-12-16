import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import {
  BASE_COOKIE_OPTIONS,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_BASE,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSession,
  updateSessionUser,
} from './server/oauthHelpers.ts';
import {
  addBlacklistEntry,
  addBotAutoResponder,
  addBotDispatch,
  addBotTemplate,
  addOrReplaceStickyMessage,
  addReactionRolePanel,
  addScheduledDispatch,
  addStaffNote,
  addTempRoleAssignment,
  addWarningEntry,
  appendModAuditEntry,
  checkPasscodeRateLimit,
  claimInitialAdminPasscode,
  cleanModText,
  cleanMultilineModText,
  clearPasscodeFailures,
  completeScheduledDispatchRun,
  discordAddMessageReaction,
  discordBanMember,
  discordCreateAutoModRule,
  discordCreateChannelInvite,
  discordCreateChannelWebhook,
  discordCreateGuildChannel,
  discordCreateGuildEmoji,
  discordCreateGuildRole,
  discordCreateMessageThread,
  discordCreateScheduledEvent,
  discordDeleteAutoModRule,
  discordDeleteChannel,
  discordDeleteChannelMessage,
  discordDeleteGuildEmoji,
  discordDeleteGuildRole,
  discordDeleteGuildWebhook,
  discordDeleteInvite,
  discordDeleteScheduledEvent,
  discordEditChannelMessage,
  discordExecuteGuildPrune,
  discordExecuteGuildWebhookTest,
  discordFetchAutoModRules,
  discordFetchBotNickname,
  discordFetchChannelMessages,
  discordFetchGuildBans,
  discordFetchGuildEmojis,
  discordFetchGuildGovernance,
  discordFetchGuildInvites,
  discordFetchGuildRoles,
  discordFetchGuildTextChannels,
  discordFetchGuildVoiceChannels,
  discordFetchGuildWebhooks,
  discordFetchNativeAuditLogs,
  discordFetchReactionUsers,
  discordFetchScheduledEvents,
  discordKickMember,
  discordPatchMember,
  discordPreviewGuildPrune,
  discordPurgeChannelMessages,
  discordSendChannelMessage,
  discordSendDirectMessage,
  discordSetBotNickname,
  discordSetChannelLock,
  discordSetChannelSlowmode,
  discordSetChannelTopic,
  discordSetMemberRole,
  discordSetMessagePin,
  discordToggleAutoModRule,
  discordUnbanMember,
  discordUpdateGuildGovernance,
  discordUpdateGuildRole,
  getBlacklistEntries,
  getBotAutoResponders,
  getBotDispatches,
  getBotTemplates,
  getCachedPublicEvents,
  getCustomRules,
  getDiscordBotConfig,
  getGuildOwnerId,
  getModAuditLog,
  getPasscodeAuthCapabilities,
  getReactionRolePanels,
  getReactionRolePanelsInternal,
  getScheduledDispatches,
  getServerAnnouncement,
  getStaffNotes,
  getStickyMessages,
  getTempRoles,
  getWarningEntries,
  getWelcomeConfig,
  isUserBlacklisted,
  isValidDiscordSnowflake,
  loadModerationStores,
  recordBotAutoResponderHit,
  recordPasscodeFailure,
  removeBlacklistEntry,
  removeBotAutoResponder,
  removeBotDispatch,
  removeBotTemplate,
  removeReactionRolePanel,
  removeScheduledDispatch,
  removeStaffNote,
  removeStickyMessage,
  removeTempRoleAssignment,
  removeWarningEntry,
  sanitizeSafeHttpUrl,
  setCustomRules,
  setServerAnnouncement,
  setWelcomeConfig,
  toggleBotAutoResponder,
  toggleReactionRolePanel,
  toggleStickyMessage,
  updateBotDispatch,
  updateReactionRolePanelSync,
  updateStickyMessagePosted,
  verifyDiscordServerMembership,
  verifyDiscordUserAdmin,
  verifyPasscode,
  type BotAutoResponderMatchMode,
  type BotEmbedDraftStored,
  type DiscordEmbedPayload,
  type ScheduledDispatchEntry,
  type ScheduledDispatchRecurrence,
  type ServerAnnouncement,
} from './server/moderation.ts';
import {
  addCommunityCheckIn,
  addCommunitySuggestion,
  addCommunityTribute,
  addMemberSalute,
  castCommunityPollVote,
  createCommunityPoll,
  getPublicCommunityHall,
  loadCommunityStore,
  removeCommunityCheckIn,
  removeCommunityPoll,
  removeCommunitySuggestion,
  removeCommunityTribute,
  setCommunitySuggestionStatus,
  toggleCommunityPollClosed,
  toggleTributePin,
  upvoteCommunitySuggestion,
} from './server/community.ts';

export interface SyndicateMember {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  primaryRole: string;
  roles: string[];
  rankOrder: number;
  joinedAt: string | null;
  status: 'online' | 'idle' | 'dnd' | 'offline' | 'unknown';
  nickname: string | null;
  bio: string | null;
  messagesToday?: number;
  messagesWeek?: number;
  messagesMonth?: number;
  messagesTotal?: number;
  voiceMinutesToday?: number;
  voiceMinutesWeek?: number;
  voiceMinutesMonth?: number;
  voiceMinutesTotal?: number;
  inVoice?: boolean;
  voiceChannelName?: string | null;
  voiceJoinedAt?: string | null;
  lastActiveAt?: string | null;
}

export interface ActivityStats {
  totalMessagesToday: number;
  totalMessagesWeek?: number;
  totalMessagesMonth?: number;
  totalMessagesTotal?: number;
  activeSpeakersToday: number;
  activeSpeakersWeek?: number;
  activeSpeakersMonth?: number;
  activeSpeakersTotal?: number;
  totalVoiceMinutesToday?: number;
  totalVoiceMinutesWeek?: number;
  totalVoiceMinutesMonth?: number;
  totalVoiceMinutesTotal?: number;
  activeInVoiceNow?: number;
  voiceParticipantsToday?: number;
  voiceParticipantsWeek?: number;
  voiceParticipantsMonth?: number;
  voiceParticipantsTotal?: number;
  topActive: Array<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    primaryRole: string;
    messagesToday: number;
    messagesWeek?: number;
    messagesMonth?: number;
    messagesTotal?: number;
    voiceMinutesToday?: number;
    voiceMinutesWeek?: number;
    voiceMinutesMonth?: number;
    voiceMinutesTotal?: number;
    inVoice?: boolean;
    voiceChannelName?: string | null;
    voiceJoinedAt?: string | null;
    lastActiveAt?: string | null;
  }>;
  source: 'discord_messages' | 'bot_webhook' | 'none';
}

export interface RosterPayload {
  guildId: string | null;
  guildName: string;
  guildIconUrl: string | null;
  createdAt?: string | null;
  syncedAt: string | null;
  syncSource: 'discord_api' | 'bot_webhook' | 'none';
  inviteMemberCount?: number | null;
  inviteOnlineCount?: number | null;
  announcement?: ServerAnnouncement | null;
  activityStats?: ActivityStats | null;
  members: SyndicateMember[];
}

interface DiscordRole {
  id: string;
  name: string;
  position: number;
  managed?: boolean;
}

interface DiscordUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  bot?: boolean;
}

interface DiscordMember {
  user?: DiscordUser;
  nick?: string | null;
  roles: string[];
  joined_at?: string | null;
  avatar?: string | null;
  mute?: boolean;
  deaf?: boolean;
  communication_disabled_until?: string | null;
}

interface DiscordGuild {
  id: string;
  name: string;
  icon?: string | null;
  owner_id?: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ROSTER_FILE = path.resolve(DATA_DIR, 'roster.json');
const VOICE_STATS_FILE = path.resolve(DATA_DIR, 'voice-stats.json');
const MESSAGE_STATS_FILE = path.resolve(DATA_DIR, 'message-stats.json');
const PORT = Number(process.env.PORT) || 3000;
const DISCORD_INVITE_CODE = 'zFkbjJKj4';
const DEFAULT_DISCORD_GUILD_ID = '1580323520762744834';

interface StoredMemberVoice {
  totalMinutes: number;
  dailyMinutes: Record<string, number>;
  lastVoiceAt: string | null;
}

interface VoiceStatsStore {
  guildId: string | null;
  updatedAt: string | null;
  members: Record<string, StoredMemberVoice>;
}

interface StoredMemberMessages {
  olderBaselineTotal: number;
  dailyCounts: Record<string, number>;
  lastMessageAt: string | null;
}

interface MessageStatsStore {
  guildId: string | null;
  updatedAt: string | null;
  members: Record<string, StoredMemberMessages>;
}

interface ActiveVoiceSession {
  userId: string;
  channelId: string;
  channelName: string | null;
  originalJoinedAtMs: number;
  lastFlushedAtMs: number;
  serverMuted?: boolean;
  serverDeafened?: boolean;
}

interface MemberModStatusSnapshot {
  communicationDisabledUntil: string | null;
  serverMuted: boolean;
  serverDeafened: boolean;
}

const memberModStatusMap = new Map<string, MemberModStatusSnapshot>();

let voiceStatsStore: VoiceStatsStore = {
  guildId: null,
  updatedAt: null,
  members: {},
};
let messageStatsStore: MessageStatsStore = {
  guildId: null,
  updatedAt: null,
  members: {},
};
const activeVoiceSessions = new Map<string, ActiveVoiceSession>();
const voiceChannelNames = new Map<string, string>();
let voiceWriteTimer: NodeJS.Timeout | null = null;
let voiceGatewayStarted = false;

function utcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function getRecentUtcDayKeys(days: number, nowMs = Date.now()): Set<string> {
  const keys = new Set<string>();
  for (let i = 0; i < days; i++) {
    keys.add(utcDayKey(nowMs - i * 86_400_000));
  }
  return keys;
}

function roundVoiceMinutes(mins: number): number {
  if (!Number.isFinite(mins) || mins <= 0) return 0;
  return Math.round(mins * 10) / 10;
}

async function loadVoiceStats(): Promise<void> {
  try {
    const raw = await fs.readFile(VOICE_STATS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as VoiceStatsStore;
    if (parsed && typeof parsed.members === 'object' && parsed.members !== null) {
      voiceStatsStore = {
        guildId: typeof parsed.guildId === 'string' ? parsed.guildId : null,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        members: parsed.members,
      };
    }
  } catch {
    // No prior voice stats yet
  }
}

async function persistVoiceStatsNow(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = path.resolve(DATA_DIR, `voice-stats.${crypto.randomUUID()}.tmp`);
    if (!tempPath.startsWith(DATA_DIR + path.sep)) return;
    voiceStatsStore.updatedAt = new Date().toISOString();
    await fs.writeFile(tempPath, JSON.stringify(voiceStatsStore, null, 2), 'utf8');
    await fs.rename(tempPath, VOICE_STATS_FILE);
  } catch {
    // Non-fatal persistence error
  }
}

function scheduleVoiceStatsSave(): void {
  if (voiceWriteTimer) return;
  voiceWriteTimer = setTimeout(() => {
    voiceWriteTimer = null;
    void persistVoiceStatsNow();
  }, 1500);
}

async function loadMessageStats(): Promise<void> {
  try {
    const raw = await fs.readFile(MESSAGE_STATS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as MessageStatsStore;
    if (parsed && typeof parsed.members === 'object' && parsed.members !== null) {
      messageStatsStore = {
        guildId: typeof parsed.guildId === 'string' ? parsed.guildId : null,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        members: parsed.members,
      };
    }
  } catch {
    // No prior message stats yet
  }
}

async function persistMessageStatsNow(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = path.resolve(DATA_DIR, `message-stats.${crypto.randomUUID()}.tmp`);
    if (!tempPath.startsWith(DATA_DIR + path.sep)) return;
    messageStatsStore.updatedAt = new Date().toISOString();
    await fs.writeFile(tempPath, JSON.stringify(messageStatsStore, null, 2), 'utf8');
    await fs.rename(tempPath, MESSAGE_STATS_FILE);
  } catch {
    // Non-fatal persistence error
  }
}

function mergeScannedMessages(
  guildId: string,
  scannedByUserDay: Map<string, Map<string, number>>,
  lastActiveByUser: Map<string, string>,
  nowMs = Date.now(),
): void {
  messageStatsStore.guildId = guildId;
  const keepDays = getRecentUtcDayKeys(35, nowMs);

  for (const [userId, dayMap] of scannedByUserDay.entries()) {
    let record = messageStatsStore.members[userId];
    if (!record) {
      record = { olderBaselineTotal: 0, dailyCounts: {}, lastMessageAt: null };
      messageStatsStore.members[userId] = record;
    }

    for (const [dayKey, count] of dayMap.entries()) {
      if (keepDays.has(dayKey)) {
        record.dailyCounts[dayKey] = Math.max(record.dailyCounts[dayKey] ?? 0, count);
      }
    }

    const lastMsg = lastActiveByUser.get(userId);
    if (lastMsg) {
      const prevMs = record.lastMessageAt ? Date.parse(record.lastMessageAt) : 0;
      const nextMs = Date.parse(lastMsg);
      if (Number.isFinite(nextMs) && (!Number.isFinite(prevMs) || nextMs > prevMs)) {
        record.lastMessageAt = lastMsg;
      }
    }
  }

  for (const record of Object.values(messageStatsStore.members)) {
    for (const [dayKey, count] of Object.entries(record.dailyCounts)) {
      if (!keepDays.has(dayKey)) {
        if (Number.isFinite(count) && count > 0) {
          record.olderBaselineTotal = (record.olderBaselineTotal || 0) + count;
        }
        delete record.dailyCounts[dayKey];
      }
    }
  }
}

function getMemberMessageSnapshot(userId: string, nowMs = Date.now()): {
  messagesToday: number;
  messagesWeek: number;
  messagesMonth: number;
  messagesTotal: number;
  lastMessageAt: string | null;
} {
  const todayKey = utcDayKey(nowMs);
  const weekKeys = getRecentUtcDayKeys(7, nowMs);
  const monthKeys = getRecentUtcDayKeys(30, nowMs);
  const stored = messageStatsStore.members[userId];
  if (!stored) {
    return {
      messagesToday: 0,
      messagesWeek: 0,
      messagesMonth: 0,
      messagesTotal: 0,
      lastMessageAt: null,
    };
  }

  const todayCount = stored.dailyCounts[todayKey] ?? 0;
  let weekCount = 0;
  let monthCount = 0;
  let allBucketSum = 0;

  for (const [day, count] of Object.entries(stored.dailyCounts)) {
    if (!Number.isFinite(count) || count <= 0) continue;
    allBucketSum += count;
    if (weekKeys.has(day)) weekCount += count;
    if (monthKeys.has(day)) monthCount += count;
  }

  return {
    messagesToday: todayCount,
    messagesWeek: weekCount,
    messagesMonth: monthCount,
    messagesTotal: (stored.olderBaselineTotal || 0) + allBucketSum,
    lastMessageAt: stored.lastMessageAt ?? null,
  };
}

function creditVoiceDuration(userId: string, startMs: number, endMs: number): void {
  if (!userId || endMs <= startMs) return;
  let record = voiceStatsStore.members[userId];
  if (!record) {
    record = { totalMinutes: 0, dailyMinutes: {}, lastVoiceAt: null };
    voiceStatsStore.members[userId] = record;
  }

  let cursor = startMs;
  while (cursor < endMs) {
    const dayKey = utcDayKey(cursor);
    const nextMidnight = Date.parse(`${dayKey}T00:00:00.000Z`) + 86_400_000;
    const segmentEnd = Math.min(endMs, nextMidnight);
    const deltaMins = (segmentEnd - cursor) / 60_000;
    if (deltaMins > 0) {
      record.totalMinutes = (record.totalMinutes || 0) + deltaMins;
      record.dailyMinutes[dayKey] = (record.dailyMinutes[dayKey] || 0) + deltaMins;
    }
    cursor = segmentEnd;
  }

  record.lastVoiceAt = new Date(endMs).toISOString();

  // Keep daily buckets trimmed to 35 days so Weekly (7d) & Monthly (30d) remain exact
  const keepDays = getRecentUtcDayKeys(35, endMs);
  for (const key of Object.keys(record.dailyMinutes)) {
    if (!keepDays.has(key)) {
      delete record.dailyMinutes[key];
    }
  }
}

function flushActiveVoiceSessions(nowMs = Date.now(), persist = false): void {
  let changed = false;
  for (const session of activeVoiceSessions.values()) {
    if (nowMs > session.lastFlushedAtMs) {
      creditVoiceDuration(session.userId, session.lastFlushedAtMs, nowMs);
      session.lastFlushedAtMs = nowMs;
      changed = true;
    }
  }
  if (changed && persist) {
    scheduleVoiceStatsSave();
  }
}

function getMemberVoiceSnapshot(userId: string, nowMs = Date.now()): {
  voiceMinutesToday: number;
  voiceMinutesWeek: number;
  voiceMinutesMonth: number;
  voiceMinutesTotal: number;
  inVoice: boolean;
  voiceChannelName: string | null;
  voiceJoinedAt: string | null;
  lastVoiceAt: string | null;
} {
  const todayKey = utcDayKey(nowMs);
  const weekKeys = getRecentUtcDayKeys(7, nowMs);
  const monthKeys = getRecentUtcDayKeys(30, nowMs);
  const stored = voiceStatsStore.members[userId];
  const session = activeVoiceSessions.get(userId);

  let todayMins = stored?.dailyMinutes[todayKey] ?? 0;
  let weekMins = 0;
  let monthMins = 0;
  if (stored?.dailyMinutes) {
    for (const [day, mins] of Object.entries(stored.dailyMinutes)) {
      if (!Number.isFinite(mins)) continue;
      if (weekKeys.has(day)) weekMins += mins;
      if (monthKeys.has(day)) monthMins += mins;
    }
  }
  let totalMins = stored?.totalMinutes ?? 0;
  let lastVoiceAt = stored?.lastVoiceAt ?? null;

  if (session) {
    const liveDelta = Math.max(0, (nowMs - session.lastFlushedAtMs) / 60_000);
    todayMins += liveDelta;
    weekMins += liveDelta;
    monthMins += liveDelta;
    totalMins += liveDelta;
    lastVoiceAt = new Date(nowMs).toISOString();
  }

  return {
    voiceMinutesToday: roundVoiceMinutes(todayMins),
    voiceMinutesWeek: roundVoiceMinutes(weekMins),
    voiceMinutesMonth: roundVoiceMinutes(monthMins),
    voiceMinutesTotal: roundVoiceMinutes(totalMins),
    inVoice: Boolean(session),
    voiceChannelName: session?.channelName ?? null,
    voiceJoinedAt: session ? new Date(session.originalJoinedAtMs).toISOString() : null,
    lastVoiceAt,
  };
}

function startDiscordVoiceGateway(): void {
  if (voiceGatewayStarted) return;
  const token = process.env.DISCORD_BOT_TOKEN?.trim() ?? '';
  const targetGuildId = process.env.DISCORD_GUILD_ID?.trim() ?? '';
  if (!token || !targetGuildId || !isValidSnowflake(targetGuildId)) return;
  if (typeof globalThis.WebSocket !== 'function') return;

  voiceGatewayStarted = true;
  voiceStatsStore.guildId = targetGuildId;

  let ws: WebSocket | null = null;
  let heartbeatTimer: NodeJS.Timeout | null = null;
  let reconnectTimer: NodeJS.Timeout | null = null;
  let lastSequence: number | null = null;
  let retryAttempt = 0;

  const stopHeartbeat = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const sendHeartbeat = () => {
    if (ws && ws.readyState === 1) {
      try {
        ws.send(JSON.stringify({ op: 1, d: lastSequence }));
      } catch {
        // Ignore transient send errors
      }
    }
  };

  const scheduleReconnect = () => {
    stopHeartbeat();
    if (reconnectTimer) return;
    const delayMs = Math.min(60_000, 3_000 * Math.pow(1.6, Math.min(retryAttempt, 6)));
    retryAttempt++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delayMs);
  };

  const connect = () => {
    try {
      ws = new globalThis.WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
    } catch {
      scheduleReconnect();
      return;
    }

    ws.addEventListener('message', (event) => {
      let payload: { op?: number; t?: string | null; s?: number | null; d?: unknown };
      try {
        payload = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (typeof payload.s === 'number') {
        lastSequence = payload.s;
      }

      if (payload.op === 10) {
        const hello = payload.d as { heartbeat_interval?: number } | undefined;
        const intervalMs = Math.max(5_000, hello?.heartbeat_interval ?? 41_250);
        stopHeartbeat();
        heartbeatTimer = setInterval(sendHeartbeat, intervalMs);
        sendHeartbeat();

        try {
          ws?.send(
            JSON.stringify({
              op: 2,
              d: {
                token,
                intents: (1 << 0) | (1 << 7), // GUILDS | GUILD_VOICE_STATES (non-privileged)
                properties: {
                  os: 'linux',
                  browser: 'MafiaRegistry',
                  device: 'MafiaRegistry',
                },
              },
            }),
          );
          retryAttempt = 0;
        } catch {
          // Will reconnect on close
        }
        return;
      }

      if (payload.op === 1) {
        sendHeartbeat();
        return;
      }

      if (payload.op === 7 || payload.op === 9) {
        try {
          ws?.close();
        } catch {
          // ignore
        }
        scheduleReconnect();
        return;
      }

      if (payload.op !== 0 || !payload.t || !payload.d) return;
      const nowMs = Date.now();

      if (payload.t === 'GUILD_CREATE') {
        const guild = payload.d as {
          id?: string;
          channels?: Array<{ id?: string; name?: string; type?: number }>;
          voice_states?: Array<{
            user_id?: string;
            channel_id?: string | null;
            mute?: boolean;
            deaf?: boolean;
            member?: { user?: { bot?: boolean } };
          }>;
        };
        if (guild.id !== targetGuildId) return;

        if (Array.isArray(guild.channels)) {
          for (const ch of guild.channels) {
            if (ch.id && ch.name && (ch.type === 2 || ch.type === 13)) {
              voiceChannelNames.set(ch.id, sanitizeText(ch.name, 64));
            }
          }
        }

        const liveUsers = new Set<string>();
        if (Array.isArray(guild.voice_states)) {
          for (const vs of guild.voice_states) {
            if (!vs.user_id || !vs.channel_id || vs.member?.user?.bot) continue;
            liveUsers.add(vs.user_id);
            const chName = voiceChannelNames.get(vs.channel_id) ?? null;
            const existing = activeVoiceSessions.get(vs.user_id);
            if (existing) {
              creditVoiceDuration(vs.user_id, existing.lastFlushedAtMs, nowMs);
              existing.channelId = vs.channel_id;
              existing.channelName = chName;
              existing.lastFlushedAtMs = nowMs;
              existing.serverMuted = Boolean(vs.mute);
              existing.serverDeafened = Boolean(vs.deaf);
            } else {
              activeVoiceSessions.set(vs.user_id, {
                userId: vs.user_id,
                channelId: vs.channel_id,
                channelName: chName,
                originalJoinedAtMs: nowMs,
                lastFlushedAtMs: nowMs,
                serverMuted: Boolean(vs.mute),
                serverDeafened: Boolean(vs.deaf),
              });
            }
          }
        }

        // End any stale sessions not present in GUILD_CREATE
        for (const [uid, session] of activeVoiceSessions.entries()) {
          if (!liveUsers.has(uid)) {
            creditVoiceDuration(uid, session.lastFlushedAtMs, nowMs);
            activeVoiceSessions.delete(uid);
          }
        }
        scheduleVoiceStatsSave();
      } else if (payload.t === 'CHANNEL_CREATE' || payload.t === 'CHANNEL_UPDATE') {
        const ch = payload.d as { id?: string; guild_id?: string; name?: string; type?: number };
        if (ch.guild_id === targetGuildId && ch.id && ch.name && (ch.type === 2 || ch.type === 13)) {
          voiceChannelNames.set(ch.id, sanitizeText(ch.name, 64));
        }
      } else if (payload.t === 'VOICE_STATE_UPDATE') {
        const vs = payload.d as {
          guild_id?: string;
          user_id?: string;
          channel_id?: string | null;
          mute?: boolean;
          deaf?: boolean;
          member?: { user?: { bot?: boolean } };
        };
        if (vs.guild_id !== targetGuildId || !vs.user_id) return;
        if (vs.member?.user?.bot) return;

        const existing = activeVoiceSessions.get(vs.user_id);
        if (existing) {
          creditVoiceDuration(vs.user_id, existing.lastFlushedAtMs, nowMs);
        }

        if (vs.channel_id) {
          const chName = voiceChannelNames.get(vs.channel_id) ?? null;
          if (existing) {
            existing.channelId = vs.channel_id;
            existing.channelName = chName;
            existing.lastFlushedAtMs = nowMs;
            existing.serverMuted = Boolean(vs.mute);
            existing.serverDeafened = Boolean(vs.deaf);
          } else {
            activeVoiceSessions.set(vs.user_id, {
              userId: vs.user_id,
              channelId: vs.channel_id,
              channelName: chName,
              originalJoinedAtMs: nowMs,
              lastFlushedAtMs: nowMs,
              serverMuted: Boolean(vs.mute),
              serverDeafened: Boolean(vs.deaf),
            });
          }
        } else {
          activeVoiceSessions.delete(vs.user_id);
        }
        scheduleVoiceStatsSave();
      }
    });

    ws.addEventListener('close', () => {
      scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      try {
        ws?.close();
      } catch {
        // ignore
      }
    });
  };

  connect();

  setInterval(() => {
    flushActiveVoiceSessions(Date.now(), true);
  }, 30_000).unref?.();
}

let cachedInviteStats: {
  memberCount: number | null;
  onlineCount: number | null;
  fetchedAt: number;
} = { memberCount: null, onlineCount: null, fetchedAt: 0 };

async function getDiscordInviteCounts(): Promise<{
  memberCount: number | null;
  onlineCount: number | null;
}> {
  if (Date.now() - cachedInviteStats.fetchedAt < 60_000) {
    return {
      memberCount: cachedInviteStats.memberCount,
      onlineCount: cachedInviteStats.onlineCount,
    };
  }
  try {
    const res = await fetch(
      `https://discord.com/api/v10/invites/${DISCORD_INVITE_CODE}?with_counts=true`,
      { headers: { 'User-Agent': 'MafiaFamilyScroll/1.0' } },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        approximate_member_count?: number;
        approximate_presence_count?: number;
      };
      cachedInviteStats = {
        memberCount:
          typeof data.approximate_member_count === 'number' ? data.approximate_member_count : null,
        onlineCount:
          typeof data.approximate_presence_count === 'number'
            ? data.approximate_presence_count
            : null,
        fetchedAt: Date.now(),
      };
    }
  } catch {
    // Non-fatal if invite lookup fails
  }
  return {
    memberCount: cachedInviteStats.memberCount,
    onlineCount: cachedInviteStats.onlineCount,
  };
}

const EMPTY_ROSTER: RosterPayload = {
  guildId: null,
  guildName: 'Mafia Family',
  guildIconUrl: null,
  syncedAt: null,
  syncSource: 'none',
  members: [],
};

function isValidSnowflake(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}

function decodeDiscordSnowflakeIso(id: string | null | undefined): string | null {
  if (!id || !isValidSnowflake(id)) {
    return null;
  }
  try {
    const ms = Number((BigInt(id) >> 22n) + 1420070400000n);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  } catch {
    return null;
  }
}

function computeActivityStats(
  members: SyndicateMember[],
  source: ActivityStats['source'],
): ActivityStats | null {
  const active = members
    .filter(
      (m) =>
        (typeof m.messagesToday === 'number' && m.messagesToday > 0) ||
        (typeof m.messagesWeek === 'number' && m.messagesWeek > 0) ||
        (typeof m.messagesMonth === 'number' && m.messagesMonth > 0) ||
        (typeof m.messagesTotal === 'number' && m.messagesTotal > 0) ||
        (typeof m.voiceMinutesToday === 'number' && m.voiceMinutesToday > 0) ||
        (typeof m.voiceMinutesTotal === 'number' && m.voiceMinutesTotal > 0) ||
        Boolean(m.inVoice),
    )
    .sort((a, b) => {
      const aScore =
        (a.messagesToday ?? 0) +
        (a.messagesWeek ?? 0) * 0.25 +
        (a.voiceMinutesToday ?? 0) * 1.5 +
        (a.voiceMinutesTotal ?? 0) * 0.25 +
        (a.inVoice ? 10 : 0);
      const bScore =
        (b.messagesToday ?? 0) +
        (b.messagesWeek ?? 0) * 0.25 +
        (b.voiceMinutesToday ?? 0) * 1.5 +
        (b.voiceMinutesTotal ?? 0) * 0.25 +
        (b.inVoice ? 10 : 0);
      return bScore - aScore;
    });

  const totalMessagesToday = members.reduce((sum, m) => sum + (m.messagesToday ?? 0), 0);
  const totalMessagesWeek = members.reduce(
    (sum, m) => sum + (m.messagesWeek ?? m.messagesToday ?? 0),
    0,
  );
  const totalMessagesMonth = members.reduce(
    (sum, m) => sum + (m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0),
    0,
  );
  const totalMessagesTotal = members.reduce(
    (sum, m) => sum + (m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0),
    0,
  );

  const activeSpeakersToday = members.filter((m) => (m.messagesToday ?? 0) > 0).length;
  const activeSpeakersWeek = members.filter(
    (m) => (m.messagesWeek ?? m.messagesToday ?? 0) > 0,
  ).length;
  const activeSpeakersMonth = members.filter(
    (m) => (m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0) > 0,
  ).length;
  const activeSpeakersTotal = members.filter(
    (m) => (m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0) > 0,
  ).length;

  const totalVoiceMinutesToday = roundVoiceMinutes(
    members.reduce((sum, m) => sum + (m.voiceMinutesToday ?? 0), 0),
  );
  const totalVoiceMinutesWeek = roundVoiceMinutes(
    members.reduce((sum, m) => sum + (m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0), 0),
  );
  const totalVoiceMinutesMonth = roundVoiceMinutes(
    members.reduce(
      (sum, m) => sum + (m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0),
      0,
    ),
  );
  const totalVoiceMinutesTotal = roundVoiceMinutes(
    members.reduce(
      (sum, m) =>
        sum +
        (m.voiceMinutesTotal ??
          m.voiceMinutesMonth ??
          m.voiceMinutesWeek ??
          m.voiceMinutesToday ??
          0),
      0,
    ),
  );

  const activeInVoiceNow = members.filter((m) => Boolean(m.inVoice)).length;
  const voiceParticipantsToday = members.filter(
    (m) => (m.voiceMinutesToday ?? 0) > 0 || Boolean(m.inVoice),
  ).length;
  const voiceParticipantsWeek = members.filter(
    (m) => (m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0) > 0 || Boolean(m.inVoice),
  ).length;
  const voiceParticipantsMonth = members.filter(
    (m) =>
      (m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0) > 0 ||
      Boolean(m.inVoice),
  ).length;
  const voiceParticipantsTotal = members.filter(
    (m) =>
      (m.voiceMinutesTotal ??
        m.voiceMinutesMonth ??
        m.voiceMinutesWeek ??
        m.voiceMinutesToday ??
        0) > 0 || Boolean(m.inVoice),
  ).length;

  if (active.length === 0 && source === 'none') {
    return null;
  }

  return {
    totalMessagesToday,
    totalMessagesWeek,
    totalMessagesMonth,
    totalMessagesTotal,
    activeSpeakersToday,
    activeSpeakersWeek,
    activeSpeakersMonth,
    activeSpeakersTotal,
    totalVoiceMinutesToday,
    totalVoiceMinutesWeek,
    totalVoiceMinutesMonth,
    totalVoiceMinutesTotal,
    activeInVoiceNow,
    voiceParticipantsToday,
    voiceParticipantsWeek,
    voiceParticipantsMonth,
    voiceParticipantsTotal,
    source,
    topActive: active.slice(0, 25).map((m) => ({
      id: m.id,
      username: m.username,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      primaryRole: m.primaryRole,
      messagesToday: m.messagesToday ?? 0,
      messagesWeek: m.messagesWeek,
      messagesMonth: m.messagesMonth,
      messagesTotal: m.messagesTotal,
      voiceMinutesToday: m.voiceMinutesToday,
      voiceMinutesWeek: m.voiceMinutesWeek,
      voiceMinutesMonth: m.voiceMinutesMonth,
      voiceMinutesTotal: m.voiceMinutesTotal,
      inVoice: m.inVoice,
      voiceChannelName: m.voiceChannelName ?? null,
      voiceJoinedAt: m.voiceJoinedAt ?? null,
      lastActiveAt: m.lastActiveAt ?? null,
    })),
  };
}

function applyVoiceStatsToRoster(roster: RosterPayload): RosterPayload {
  const nowMs = Date.now();
  flushActiveVoiceSessions(nowMs, false);

  const enrichedMembers = roster.members.map((member) => {
    const voice = getMemberVoiceSnapshot(member.id, nowMs);
    const msgs = getMemberMessageSnapshot(member.id, nowMs);

    const messagesToday = Math.max(member.messagesToday ?? 0, msgs.messagesToday);
    const messagesWeek = Math.max(
      member.messagesWeek ?? member.messagesToday ?? 0,
      msgs.messagesWeek,
      messagesToday,
    );
    const messagesMonth = Math.max(
      member.messagesMonth ?? member.messagesWeek ?? member.messagesToday ?? 0,
      msgs.messagesMonth,
      messagesWeek,
    );
    const messagesTotal = Math.max(
      member.messagesTotal ?? member.messagesMonth ?? member.messagesWeek ?? member.messagesToday ?? 0,
      msgs.messagesTotal,
      messagesMonth,
    );

    const voiceMinutesToday = Math.max(member.voiceMinutesToday ?? 0, voice.voiceMinutesToday);
    const voiceMinutesWeek = Math.max(
      member.voiceMinutesWeek ?? member.voiceMinutesToday ?? 0,
      voice.voiceMinutesWeek,
      voiceMinutesToday,
    );
    const voiceMinutesMonth = Math.max(
      member.voiceMinutesMonth ?? member.voiceMinutesWeek ?? member.voiceMinutesToday ?? 0,
      voice.voiceMinutesMonth,
      voiceMinutesWeek,
    );
    const voiceMinutesTotal = Math.max(
      member.voiceMinutesTotal ??
        member.voiceMinutesMonth ??
        member.voiceMinutesWeek ??
        member.voiceMinutesToday ??
        0,
      voice.voiceMinutesTotal,
      voiceMinutesMonth,
    );

    let lastActiveAt = member.lastActiveAt ?? null;
    for (const candidate of [voice.lastVoiceAt, msgs.lastMessageAt]) {
      if (candidate) {
        const msgMs = lastActiveAt ? Date.parse(lastActiveAt) : 0;
        const candMs = Date.parse(candidate);
        if (Number.isFinite(candMs) && (!Number.isFinite(msgMs) || candMs > msgMs)) {
          lastActiveAt = candidate;
        }
      }
    }

    return {
      ...member,
      messagesToday: messagesToday > 0 ? messagesToday : member.messagesToday,
      messagesWeek: messagesWeek > 0 ? messagesWeek : member.messagesWeek,
      messagesMonth: messagesMonth > 0 ? messagesMonth : member.messagesMonth,
      messagesTotal: messagesTotal > 0 ? messagesTotal : member.messagesTotal,
      voiceMinutesToday: voiceMinutesToday > 0 ? voiceMinutesToday : member.voiceMinutesToday,
      voiceMinutesWeek: voiceMinutesWeek > 0 ? voiceMinutesWeek : member.voiceMinutesWeek,
      voiceMinutesMonth: voiceMinutesMonth > 0 ? voiceMinutesMonth : member.voiceMinutesMonth,
      voiceMinutesTotal: voiceMinutesTotal > 0 ? voiceMinutesTotal : member.voiceMinutesTotal,
      inVoice: Boolean(member.inVoice || voice.inVoice),
      voiceChannelName: voice.voiceChannelName ?? member.voiceChannelName ?? null,
      voiceJoinedAt: voice.voiceJoinedAt ?? member.voiceJoinedAt ?? null,
      lastActiveAt,
    };
  });

  const existingSource =
    roster.activityStats?.source ??
    (roster.syncSource === 'bot_webhook'
      ? 'bot_webhook'
      : roster.syncSource === 'discord_api'
        ? 'discord_messages'
        : 'none');

  const activityStats =
    computeActivityStats(enrichedMembers, existingSource) ?? roster.activityStats ?? null;

  return {
    ...roster,
    activityStats,
    members: enrichedMembers,
  };
}

function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const allowedHosts = new Set(['cdn.discordapp.com', 'media.discordapp.net']);
    if (!allowedHosts.has(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function timingSafeSecretEqual(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function readRoster(): Promise<RosterPayload> {
  try {
    const raw = await fs.readFile(ROSTER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as RosterPayload;
    if (!parsed || !Array.isArray(parsed.members)) {
      return EMPTY_ROSTER;
    }
    return parsed;
  } catch {
    return EMPTY_ROSTER;
  }
}

async function writeRoster(roster: RosterPayload): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(DATA_DIR, `roster.${crypto.randomUUID()}.tmp`);
  if (!tempPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid roster file path');
  }
  await fs.writeFile(tempPath, JSON.stringify(roster, null, 2), 'utf8');
  await fs.rename(tempPath, ROSTER_FILE);
}

function buildDiscordAvatarUrl(
  guildId: string,
  user: DiscordUser,
  guildMemberAvatar?: string | null,
): string | null {
  if (guildMemberAvatar) {
    const ext = guildMemberAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${user.id}/avatars/${guildMemberAvatar}.${ext}?size=256`;
  }
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`;
  }
  return null;
}

function decodeDiscordSnowflakeMs(id: string | null | undefined): number | null {
  if (!id || !isValidSnowflake(id)) return null;
  try {
    const ms = Number((BigInt(id) >> 22n) + 1420070400000n);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

async function fetchFromDiscordApi(): Promise<RosterPayload> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim() ?? '';
  const guildId = process.env.DISCORD_GUILD_ID?.trim() ?? '';

  if (!token || !guildId) {
    throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID must be configured in server Secrets.');
  }
  if (!isValidSnowflake(guildId)) {
    throw new Error('DISCORD_GUILD_ID must be a valid numeric Discord server ID.');
  }

  const headers = {
    Authorization: `Bot ${token}`,
    'User-Agent': 'LaFamigliaRoster/1.0',
  };

  const [guildRes, rolesRes, membersRes] = await Promise.all([
    fetch(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`, { headers }),
    fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, { headers }),
    fetch(`https://discord.com/api/v10/guilds/${guildId}/members?limit=1000`, { headers }),
  ]);

  if (!guildRes.ok) {
    const detail = await guildRes.text().catch(() => '');
    throw new Error(`Discord guild lookup failed (${guildRes.status}): ${detail.slice(0, 180)}`);
  }
  if (!rolesRes.ok) {
    throw new Error(`Discord roles lookup failed (${rolesRes.status}).`);
  }
  if (!membersRes.ok) {
    throw new Error(
      `Discord members lookup failed (${membersRes.status}). Ensure "Server Members Intent" is enabled for your bot in the Discord Developer Portal.`,
    );
  }

  const guild = (await guildRes.json()) as DiscordGuild & {
    approximate_member_count?: number;
    approximate_presence_count?: number;
  };
  const roles = (await rolesRes.json()) as DiscordRole[];
  const rawMembers = (await membersRes.json()) as DiscordMember[];

  const roleMap = new Map<string, DiscordRole>();
  let maxPosition = 1;
  for (const role of roles) {
    roleMap.set(role.id, role);
    if (role.position > maxPosition) {
      maxPosition = role.position;
    }
  }

  const members: SyndicateMember[] = [];
  for (const entry of rawMembers) {
    if (!entry.user || entry.user.bot) {
      continue;
    }

    // Enforce persistent blacklist automatically when syncing guild members
    if (entry.user.id !== guild.owner_id && isUserBlacklisted(entry.user.id)) {
      try {
        await discordBanMember(entry.user.id, 0, 'MafiaRegistry Blacklist Enforcement');
        await appendModAuditEntry({
          action: 'ban',
          targetId: entry.user.id,
          targetName: sanitizeText(entry.user.global_name || entry.user.username, 64) || entry.user.id,
          actorName: 'Registry Blacklist Guard',
          reason: 'MafiaRegistry Blacklist Enforcement',
          detail: 'Auto-banned during roster sync',
        });
        continue;
      } catch {
        // Keep visible if bot lacks Ban Members permission
      }
    }

    const timeoutUntil =
      entry.communication_disabled_until &&
      Number.isFinite(Date.parse(entry.communication_disabled_until)) &&
      Date.parse(entry.communication_disabled_until) > Date.now()
        ? new Date(entry.communication_disabled_until).toISOString()
        : null;

    memberModStatusMap.set(entry.user.id, {
      communicationDisabledUntil: timeoutUntil,
      serverMuted: Boolean(entry.mute),
      serverDeafened: Boolean(entry.deaf),
    });

    const memberRoles = entry.roles
      .map((roleId) => roleMap.get(roleId))
      .filter((r): r is DiscordRole => Boolean(r && r.name !== '@everyone'))
      .sort((a, b) => b.position - a.position);

    const highestRole = memberRoles[0];
    const displayName =
      sanitizeText(entry.nick, 64) ||
      sanitizeText(entry.user.global_name, 64) ||
      sanitizeText(entry.user.username, 64) ||
      'Unknown';

    members.push({
      id: entry.user.id,
      username: sanitizeText(entry.user.username, 64),
      displayName,
      avatarUrl: buildDiscordAvatarUrl(guildId, entry.user, entry.avatar),
      primaryRole: highestRole ? sanitizeText(highestRole.name, 48) : 'Associate',
      roles: memberRoles.map((r) => sanitizeText(r.name, 48)),
      rankOrder: highestRole ? maxPosition - highestRole.position + 1 : maxPosition + 1,
      joinedAt: entry.joined_at ?? null,
      status: 'unknown',
      nickname: entry.nick ? sanitizeText(entry.nick, 64) : null,
      bio: null,
    });
  }

  members.sort((a, b) => {
    if (a.rankOrder !== b.rankOrder) {
      return a.rankOrder - b.rankOrder;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  // Tally today, 7-day, 30-day & cumulative Discord messages across active channels & threads
  const msgTodayByUser = new Map<string, number>();
  const msgWeekByUser = new Map<string, number>();
  const msgMonthByUser = new Map<string, number>();
  const scannedByUserDay = new Map<string, Map<string, number>>();
  const lastActiveByUser = new Map<string, string>();
  let activitySource: ActivityStats['source'] = 'none';
  let readableChannels = 0;

  try {
    const [channelsRes, threadsRes] = await Promise.all([
      fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, { headers }),
      fetch(`https://discord.com/api/v10/guilds/${guildId}/threads/active`, { headers }),
    ]);

    const candidateChannels: Array<{ id: string; last_message_id?: string | null }> = [];

    if (channelsRes.ok) {
      const channels = (await channelsRes.json()) as Array<{
        id: string;
        type: number;
        last_message_id?: string | null;
      }>;
      for (const ch of channels) {
        if ((ch.type === 0 || ch.type === 5 || ch.type === 2) && ch.last_message_id) {
          candidateChannels.push(ch);
        }
      }
    }

    if (threadsRes.ok) {
      const threadsPayload = (await threadsRes.json()) as {
        threads?: Array<{ id: string; last_message_id?: string | null }>;
      };
      if (Array.isArray(threadsPayload.threads)) {
        for (const th of threadsPayload.threads) {
          if (th.last_message_id) {
            candidateChannels.push(th);
          }
        }
      }
    }

    const utcStartOfToday = new Date();
    utcStartOfToday.setUTCHours(0, 0, 0, 0);
    const todayCutoffMs = utcStartOfToday.getTime();
    const weekCutoffMs = todayCutoffMs - 6 * 86_400_000;
    const monthCutoffMs = todayCutoffMs - 29 * 86_400_000;

    // Sort newest activity first so busy channels are never missed
    const activeChannels = candidateChannels
      .filter((ch) => {
        const lastMs = decodeDiscordSnowflakeMs(ch.last_message_id);
        return lastMs === null || lastMs >= monthCutoffMs;
      })
      .sort((a, b) => {
        const aId = a.last_message_id && isValidSnowflake(a.last_message_id) ? BigInt(a.last_message_id) : 0n;
        const bId = b.last_message_id && isValidSnowflake(b.last_message_id) ? BigInt(b.last_message_id) : 0n;
        return aId > bId ? -1 : aId < bId ? 1 : 0;
      })
      .slice(0, 15);

    const seenMessageIds = new Set<string>();

    const channelResults = await Promise.allSettled(
      activeChannels.map(async (ch) => {
        const collected: Array<{
          id: string;
          timestamp: string;
          author?: { id: string; bot?: boolean };
        }> = [];
        let beforeId: string | undefined;

        for (let page = 0; page < 6; page++) {
          const qs = beforeId ? `?limit=100&before=${beforeId}` : '?limit=100';
          const r = await fetch(`https://discord.com/api/v10/channels/${ch.id}/messages${qs}`, { headers });
          if (!r.ok) {
            return { ok: page > 0, messages: collected };
          }
          const batch = (await r.json()) as Array<{
            id: string;
            timestamp: string;
            author?: { id: string; bot?: boolean };
          }>;
          if (!Array.isArray(batch) || batch.length === 0) {
            return { ok: true, messages: collected };
          }
          collected.push(...batch);
          const oldest = batch[batch.length - 1];
          const oldestMs = oldest ? Date.parse(oldest.timestamp) : 0;
          if (batch.length < 100 || !Number.isFinite(oldestMs) || oldestMs < monthCutoffMs) {
            return { ok: true, messages: collected };
          }
          beforeId = oldest.id;
        }
        return { ok: true, messages: collected };
      }),
    );

    for (const resItem of channelResults) {
      if (resItem.status !== 'fulfilled' || !resItem.value.ok) continue;
      readableChannels++;
      for (const msg of resItem.value.messages) {
        if (!msg.id || seenMessageIds.has(msg.id)) continue;
        seenMessageIds.add(msg.id);
        if (!msg.author || msg.author.bot) continue;
        const tsMs = Date.parse(msg.timestamp);
        if (!Number.isFinite(tsMs)) continue;

        const prev = lastActiveByUser.get(msg.author.id);
        if (!prev || tsMs > Date.parse(prev)) {
          lastActiveByUser.set(msg.author.id, new Date(tsMs).toISOString());
        }

        const dayKey = utcDayKey(tsMs);
        let userDays = scannedByUserDay.get(msg.author.id);
        if (!userDays) {
          userDays = new Map<string, number>();
          scannedByUserDay.set(msg.author.id, userDays);
        }
        userDays.set(dayKey, (userDays.get(dayKey) ?? 0) + 1);

        if (tsMs >= monthCutoffMs) {
          msgMonthByUser.set(msg.author.id, (msgMonthByUser.get(msg.author.id) ?? 0) + 1);
        }
        if (tsMs >= weekCutoffMs) {
          msgWeekByUser.set(msg.author.id, (msgWeekByUser.get(msg.author.id) ?? 0) + 1);
        }
        if (tsMs >= todayCutoffMs) {
          msgTodayByUser.set(msg.author.id, (msgTodayByUser.get(msg.author.id) ?? 0) + 1);
        }
      }
    }

    if (readableChannels > 0) {
      activitySource = 'discord_messages';
      mergeScannedMessages(guildId, scannedByUserDay, lastActiveByUser);
      await persistMessageStatsNow();
    }
  } catch {
    // Non-fatal if bot lacks Read Message History permission
  }

  for (const member of members) {
    const todayCount = msgTodayByUser.get(member.id);
    if (todayCount !== undefined) {
      member.messagesToday = todayCount;
    }
    const weekCount = msgWeekByUser.get(member.id);
    if (weekCount !== undefined) {
      member.messagesWeek = weekCount;
    }
    const monthCount = msgMonthByUser.get(member.id);
    if (monthCount !== undefined) {
      member.messagesMonth = monthCount;
    }
    const lastActive = lastActiveByUser.get(member.id);
    if (lastActive) {
      member.lastActiveAt = lastActive;
    }
  }

  const guildIconUrl = guild.icon
    ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=256`
    : null;

  const roster: RosterPayload = applyVoiceStatsToRoster({
    guildId: guild.id,
    guildName: sanitizeText(guild.name, 100) || 'La Famiglia',
    guildIconUrl,
    createdAt: decodeDiscordSnowflakeIso(guild.id),
    syncedAt: new Date().toISOString(),
    syncSource: 'discord_api',
    inviteMemberCount:
      typeof guild.approximate_member_count === 'number' ? guild.approximate_member_count : undefined,
    inviteOnlineCount:
      typeof guild.approximate_presence_count === 'number'
        ? guild.approximate_presence_count
        : undefined,
    activityStats: {
      totalMessagesToday: 0,
      activeSpeakersToday: 0,
      topActive: [],
      source: activitySource,
    },
    members,
  });

  await writeRoster(roster);

  // Check for newly arrived guild members for welcome / auto-role automation
  const nextKnownIds = new Set(members.map((m) => m.id));
  if (knownRosterMemberIds !== null) {
    const welcomeCfg = getWelcomeConfig();
    if (welcomeCfg.enabled && isValidDiscordSnowflake(welcomeCfg.channelId)) {
      const recentJoinCutoffMs = Date.now() - 24 * 3_600_000;
      const newcomers = members.filter((m) => {
        if (knownRosterMemberIds!.has(m.id)) return false;
        const joinedMs = m.joinedAt ? Date.parse(m.joinedAt) : 0;
        return !joinedMs || joinedMs >= recentJoinCutoffMs;
      });
      for (const newcomer of newcomers.slice(0, 5)) {
        try {
          if (welcomeCfg.autoRoleId && isValidDiscordSnowflake(welcomeCfg.autoRoleId)) {
            await discordSetMemberRole(
              newcomer.id,
              welcomeCfg.autoRoleId,
              true,
              'Auto-assigned welcome role',
            );
          }
          const formattedBody = (welcomeCfg.message || '')
            .replace(/\{user\}/g, `<@${newcomer.id}>`)
            .replace(/\{server\}/g, roster.guildName);
          const colorNum = /^#[0-9a-fA-F]{6}$/.test(welcomeCfg.colorHex)
            ? Number.parseInt(welcomeCfg.colorHex.slice(1), 16)
            : 0xb45309;
          await discordSendChannelMessage(welcomeCfg.channelId, {
            content: `<@${newcomer.id}>`,
            embed: {
              title: welcomeCfg.title || `Welcome to ${roster.guildName}`,
              description: formattedBody || `Welcome <@${newcomer.id}> to **${roster.guildName}**.`,
              color: colorNum,
              footerText: `${roster.guildName} · Automated Welcome`,
              timestamp: true,
            },
          });
        } catch {
          // Non-fatal welcome error
        }
      }
    }
  }
  knownRosterMemberIds = nextKnownIds;

  return roster;
}

let knownRosterMemberIds: Set<string> | null = null;
let schedulerRunning = false;

function parseEmbedFromBody(raw: unknown): DiscordEmbedPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const title = cleanModText(rec['title'], 256);
  const description = cleanMultilineModText(rec['description'], 4000);
  const url = sanitizeSafeHttpUrl(rec['url'], 500) ?? undefined;
  const authorName = cleanModText(rec['authorName'], 256);
  const footerText = cleanModText(rec['footerText'], 2048);
  const thumbnailUrl = sanitizeSafeHttpUrl(rec['thumbnailUrl'], 500) ?? undefined;
  const imageUrl = sanitizeSafeHttpUrl(rec['imageUrl'], 500) ?? undefined;
  const timestamp = Boolean(rec['timestamp']);

  let color: number | undefined;
  if (typeof rec['colorHex'] === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec['colorHex'].trim())) {
    color = Number.parseInt(rec['colorHex'].trim().slice(1), 16);
  } else if (typeof rec['color'] === 'number' && Number.isFinite(rec['color'])) {
    color = Math.max(0, Math.min(0xffffff, Math.round(rec['color'])));
  }

  const fields = Array.isArray(rec['fields'])
    ? rec['fields']
        .slice(0, 10)
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const f = item as Record<string, unknown>;
          const name = cleanModText(f['name'], 256);
          const value = cleanMultilineModText(f['value'], 1024);
          if (!name || !value) return null;
          return { name, value, inline: Boolean(f['inline']) };
        })
        .filter((f): f is { name: string; value: string; inline: boolean } => Boolean(f))
    : undefined;

  if (
    !title &&
    !description &&
    !authorName &&
    !footerText &&
    !imageUrl &&
    !thumbnailUrl &&
    (!fields || fields.length === 0)
  ) {
    return null;
  }

  return {
    title: title || undefined,
    description: description || undefined,
    url,
    color,
    authorName: authorName || undefined,
    footerText: footerText || undefined,
    thumbnailUrl,
    imageUrl,
    timestamp,
    fields,
  };
}

function parseEmbedDraftStored(raw: unknown): BotEmbedDraftStored | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const parsed = parseEmbedFromBody(raw);
  if (!parsed) return null;
  const colorHex =
    typeof rec['colorHex'] === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec['colorHex'].trim())
      ? rec['colorHex'].trim()
      : '#171717';
  return {
    title: parsed.title ?? '',
    description: parsed.description ?? '',
    url: parsed.url ?? '',
    colorHex,
    authorName: parsed.authorName ?? '',
    footerText: parsed.footerText ?? '',
    thumbnailUrl: parsed.thumbnailUrl ?? '',
    imageUrl: parsed.imageUrl ?? '',
    timestamp: Boolean(parsed.timestamp),
    fields: parsed.fields ?? [],
  };
}

async function executeScheduledDispatch(item: ScheduledDispatchEntry, actorOverride?: string): Promise<void> {
  const embedPayload = item.embed ? parseEmbedFromBody(item.embed) : null;
  const sent = await discordSendChannelMessage(item.channelId, {
    content: item.content || undefined,
    embed: embedPayload,
  });
  for (const emoji of item.reactions.slice(0, 6)) {
    try {
      await discordAddMessageReaction(item.channelId, sent.id, emoji);
    } catch {
      // Ignore unsupported emoji reactions
    }
  }
  const previewSource =
    embedPayload?.title || item.content || embedPayload?.description || 'Scheduled dispatch';
  await addBotDispatch({
    channelId: item.channelId,
    channelName: item.channelName,
    messageId: sent.id,
    mode: embedPayload ? 'embed' : 'message',
    preview: cleanModText(previewSource, 160),
    embedTitle: embedPayload?.title || null,
    pinned: sent.pinned,
    sentBy: actorOverride || `${item.createdBy} (Scheduled)`,
  });
  await completeScheduledDispatchRun(item.id);
}

let responderScanRunning = false;
const processedResponderMessageIds = new Set<string>();
const ruleCooldownUntilMap = new Map<string, number>();

async function scanAndExecuteAutoResponders(actorOverride?: string): Promise<{
  scannedChannels: number;
  triggeredCount: number;
}> {
  if (responderScanRunning || !getDiscordBotConfig()) {
    return { scannedChannels: 0, triggeredCount: 0 };
  }
  const activeRules = getBotAutoResponders().filter((r) => r.enabled);
  if (activeRules.length === 0) {
    return { scannedChannels: 0, triggeredCount: 0 };
  }
  responderScanRunning = true;
  let scannedChannels = 0;
  let triggeredCount = 0;
  try {
    const allChannels = await discordFetchGuildTextChannels();
    const channelMap = new Map(allChannels.map((c) => [c.id, c.name]));
    const hasGlobalRule = activeRules.some((r) => !r.channelId);
    const targetIds = new Set<string>();
    if (hasGlobalRule) {
      for (const ch of allChannels.slice(0, 6)) {
        targetIds.add(ch.id);
      }
    }
    for (const r of activeRules) {
      if (r.channelId && isValidDiscordSnowflake(r.channelId)) {
        targetIds.add(r.channelId);
      }
    }

    const roster = await readRoster();
    const guildName = roster.guildName || 'Discord';
    const nowMs = Date.now();
    const maxMessageAgeMs = 10 * 60_000;

    for (const channelId of Array.from(targetIds).slice(0, 8)) {
      const channelName = channelMap.get(channelId) || channelId;
      let messages: Awaited<ReturnType<typeof discordFetchChannelMessages>> = [];
      try {
        messages = await discordFetchChannelMessages(channelId, 8);
        scannedChannels += 1;
      } catch {
        continue;
      }

      const matchingRules = activeRules.filter((r) => !r.channelId || r.channelId === channelId);
      // Scan oldest-to-newest so responses appear in order
      const sortedMsgs = [...messages].sort(
        (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
      );

      for (const msg of sortedMsgs) {
        if (msg.isBot) continue;
        const msgMs = Date.parse(msg.timestamp);
        if (!Number.isFinite(msgMs) || nowMs - msgMs > maxMessageAgeMs) continue;
        const contentLower = msg.content.trim().toLowerCase();
        if (!contentLower) continue;

        for (const rule of matchingRules) {
          const ruleCreatedMs = Date.parse(rule.createdAt);
          if (Number.isFinite(ruleCreatedMs) && msgMs < ruleCreatedMs - 5_000) {
            continue;
          }
          const dedupKey = `${msg.id}:${rule.id}`;
          if (processedResponderMessageIds.has(dedupKey)) continue;

          const triggerLower = rule.trigger.trim().toLowerCase();
          if (!triggerLower) continue;

          let matched = false;
          if (rule.matchMode === 'exact') {
            matched = contentLower === triggerLower;
          } else if (rule.matchMode === 'startsWith') {
            matched =
              contentLower === triggerLower ||
              contentLower.startsWith(`${triggerLower} `) ||
              contentLower.startsWith(`${triggerLower}\n`);
          } else {
            matched = contentLower.includes(triggerLower);
          }
          if (!matched) continue;

          const cooldownUntil = ruleCooldownUntilMap.get(rule.id) ?? 0;
          const lastHitMs = rule.lastTriggeredAt ? Date.parse(rule.lastTriggeredAt) : 0;
          const minNextMs = Math.max(
            cooldownUntil,
            Number.isFinite(lastHitMs) ? lastHitMs + rule.cooldownSeconds * 1000 : 0,
          );
          if (nowMs < minNextMs) {
            processedResponderMessageIds.add(dedupKey);
            continue;
          }

          processedResponderMessageIds.add(dedupKey);
          if (processedResponderMessageIds.size > 500) {
            const firstKey = processedResponderMessageIds.values().next().value;
            if (typeof firstKey === 'string') processedResponderMessageIds.delete(firstKey);
          }

          const renderedReply = rule.replyText
            .replace(/\{user\}/g, `<@${msg.authorId}>`)
            .replace(/\{name\}/g, msg.authorName)
            .replace(/\{channel\}/g, `#${channelName}`)
            .replace(/\{server\}/g, guildName);
          const renderedTitle = rule.embedTitle
            .replace(/\{user\}/g, msg.authorName)
            .replace(/\{name\}/g, msg.authorName)
            .replace(/\{channel\}/g, `#${channelName}`)
            .replace(/\{server\}/g, guildName);

          try {
            const colorNum = /^#[0-9a-fA-F]{6}$/.test(rule.colorHex)
              ? Number.parseInt(rule.colorHex.slice(1), 16)
              : 0xb45309;
            await discordSendChannelMessage(channelId, {
              content: rule.replyAsEmbed ? undefined : renderedReply,
              embed: rule.replyAsEmbed
                ? {
                    title: renderedTitle || rule.trigger,
                    description: renderedReply,
                    color: colorNum,
                    footerText: `${guildName} · Auto-Responder`,
                    timestamp: true,
                  }
                : null,
            });
            if (rule.reactionEmoji) {
              try {
                await discordAddMessageReaction(channelId, msg.id, rule.reactionEmoji);
              } catch {
                // Non-fatal reaction failure
              }
            }
            ruleCooldownUntilMap.set(rule.id, Date.now() + rule.cooldownSeconds * 1000);
            await recordBotAutoResponderHit(rule.id);
            await appendModAuditEntry({
              action: 'bot_responder',
              targetId: channelId,
              targetName: `#${channelName}`,
              actorName: actorOverride || 'Auto-Responder',
              reason: `Trigger: ${rule.trigger}`,
              detail: `Replied to ${msg.authorName}`,
            });
            triggeredCount += 1;
          } catch {
            // Non-fatal send error
          }
        }
      }
    }
  } finally {
    responderScanRunning = false;
  }
  return { scannedChannels, triggeredCount };
}

let reactionSyncRunning = false;

async function syncReactionRolePanels(actorOverride?: string): Promise<{
  panelsSynced: number;
  rolesGranted: number;
  rolesRemoved: number;
}> {
  if (reactionSyncRunning || !getDiscordBotConfig()) {
    return { panelsSynced: 0, rolesGranted: 0, rolesRemoved: 0 };
  }
  const activePanels = getReactionRolePanelsInternal().filter((p) => p.enabled);
  if (activePanels.length === 0) {
    return { panelsSynced: 0, rolesGranted: 0, rolesRemoved: 0 };
  }
  reactionSyncRunning = true;
  let panelsSynced = 0;
  let rolesGranted = 0;
  let rolesRemoved = 0;

  try {
    for (const panel of activePanels.slice(0, 8)) {
      const prevSyncedMap = panel.lastSyncedUserIds ?? {};
      const nextSyncedMap: Record<string, string[]> = {};
      let panelGrantedDelta = 0;
      let panelMissing = false;

      for (const map of panel.mappings.slice(0, 6)) {
        try {
          const { userIds, notFound } = await discordFetchReactionUsers(
            panel.channelId,
            panel.messageId,
            map.emoji,
          );
          if (notFound) {
            panelMissing = true;
            break;
          }
          const prevSet = new Set(prevSyncedMap[map.emoji] ?? []);
          const currentSet = new Set(userIds);
          nextSyncedMap[map.emoji] = userIds;

          for (const uid of userIds) {
            if (!prevSet.has(uid)) {
              try {
                await discordSetMemberRole(
                  uid,
                  map.roleId,
                  true,
                  `Reaction role ${map.emoji} -> ${map.roleName}`,
                );
                rolesGranted += 1;
                panelGrantedDelta += 1;
              } catch {
                // Non-fatal single user grant failure
              }
            }
          }

          if (panel.syncRemovals) {
            for (const prevUid of prevSet) {
              if (!currentSet.has(prevUid)) {
                try {
                  await discordSetMemberRole(
                    prevUid,
                    map.roleId,
                    false,
                    `Un-reacted ${map.emoji} -> ${map.roleName}`,
                  );
                  rolesRemoved += 1;
                } catch {
                  // Non-fatal single user role remove failure
                }
              }
            }
          }
        } catch {
          nextSyncedMap[map.emoji] = prevSyncedMap[map.emoji] ?? [];
        }
      }

      if (!panelMissing) {
        await updateReactionRolePanelSync(panel.id, nextSyncedMap, panelGrantedDelta);
        panelsSynced += 1;
        if (panelGrantedDelta > 0) {
          await appendModAuditEntry({
            action: 'bot_reaction_role',
            targetId: panel.channelId,
            targetName: `#${panel.channelName}`,
            actorName: actorOverride || 'Reaction Roles',
            reason: panel.title,
            detail: `Granted ${panelGrantedDelta} reaction role assignment(s)`,
          });
        }
      }
    }
  } finally {
    reactionSyncRunning = false;
  }

  return { panelsSynced, rolesGranted, rolesRemoved };
}

let stickyScanRunning = false;

async function postStickyEmbedMessage(
  channelId: string,
  guildName: string,
  rule: { title: string; content: string; colorHex: string },
): Promise<string> {
  const colorNum = /^#[0-9a-fA-F]{6}$/.test(rule.colorHex)
    ? Number.parseInt(rule.colorHex.slice(1), 16)
    : 0xb45309;
  const sent = await discordSendChannelMessage(channelId, {
    embed: {
      title: rule.title || 'Pinned Channel Notice',
      description: rule.content,
      color: colorNum,
      footerText: `${guildName} · Sticky Notice`,
      timestamp: true,
    },
  });
  return sent.id;
}

async function scanAndRefreshStickyMessages(options?: {
  forceId?: string;
  actorOverride?: string;
}): Promise<{ repostedCount: number }> {
  if (stickyScanRunning || !getDiscordBotConfig()) {
    return { repostedCount: 0 };
  }
  const rules = getStickyMessages().filter((s) =>
    options?.forceId ? s.id === options.forceId : s.enabled,
  );
  if (rules.length === 0) {
    return { repostedCount: 0 };
  }
  stickyScanRunning = true;
  let repostedCount = 0;

  try {
    const roster = await readRoster();
    const guildName = roster.guildName || 'Discord';

    for (const rule of rules.slice(0, 6)) {
      let shouldRepost = Boolean(options?.forceId) || !rule.lastMessageId;

      if (!shouldRepost && rule.lastMessageId) {
        try {
          const recent = await discordFetchChannelMessages(rule.channelId, 25);
          // Recent messages are ordered newest -> oldest
          const stickyIdx = recent.findIndex((m) => m.id === rule.lastMessageId);
          if (stickyIdx === -1) {
            // Sticky is older than the last 25 messages -> push back to bottom
            shouldRepost = recent.filter((m) => !m.isBot).length > 0 || recent.length >= 25;
          } else {
            const newerHumanCount = recent.slice(0, stickyIdx).filter((m) => !m.isBot).length;
            shouldRepost = newerHumanCount >= Math.max(2, rule.minMessagesBetween);
          }
        } catch {
          shouldRepost = false;
        }
      }

      if (!shouldRepost) continue;

      if (rule.lastMessageId) {
        try {
          await discordDeleteChannelMessage(
            rule.channelId,
            rule.lastMessageId,
            'Refreshing channel sticky notice',
          );
        } catch {
          // Message may already be deleted manually
        }
      }

      try {
        const newId = await postStickyEmbedMessage(rule.channelId, guildName, rule);
        await updateStickyMessagePosted(rule.id, newId);
        repostedCount += 1;
        if (options?.forceId) {
          await appendModAuditEntry({
            action: 'bot_sticky',
            targetId: rule.channelId,
            targetName: `#${rule.channelName}`,
            actorName: options.actorOverride || 'Sticky Bot',
            reason: rule.title,
            detail: 'Refreshed sticky channel notice',
          });
        }
      } catch {
        // Non-fatal repost error
      }
    }
  } finally {
    stickyScanRunning = false;
  }

  return { repostedCount };
}

function startScheduledDispatchLoop(): void {
  const tick = async () => {
    if (!getDiscordBotConfig()) return;
    if (!schedulerRunning) {
      schedulerRunning = true;
      try {
        const nowMs = Date.now();
        const due = getScheduledDispatches().filter((s) => {
          const ms = Date.parse(s.nextRunAt);
          return Number.isFinite(ms) && ms <= nowMs;
        });
        for (const job of due) {
          try {
            await executeScheduledDispatch(job);
          } catch {
            await completeScheduledDispatchRun(job.id);
          }
        }
      } finally {
        schedulerRunning = false;
      }
    }
    if (getBotAutoResponders().some((r) => r.enabled)) {
      await scanAndExecuteAutoResponders();
    }
    if (getReactionRolePanelsInternal().some((p) => p.enabled)) {
      await syncReactionRolePanels();
    }
    if (getStickyMessages().some((s) => s.enabled)) {
      await scanAndRefreshStickyMessages();
    }
    const nowExpireMs = Date.now();
    const expiredRoles = getTempRoles().filter((t) => {
      const expMs = Date.parse(t.expiresAt);
      return Number.isFinite(expMs) && expMs <= nowExpireMs;
    });
    for (const tr of expiredRoles.slice(0, 6)) {
      try {
        await discordSetMemberRole(
          tr.userId,
          tr.roleId,
          false,
          `Temporary role expired (${tr.roleName})`,
        );
        await appendModAuditEntry({
          action: 'temp_role',
          targetId: tr.userId,
          targetName: tr.displayName,
          actorName: 'Temp Role Timer',
          reason: null,
          detail: `Expired temporary role: ${tr.roleName}`,
        });
      } catch {
        // Remove record even if member left or role was manually removed
      }
      await removeTempRoleAssignment(tr.id);
    }
  };
  const timer = setInterval(() => {
    void tick();
  }, 30_000);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}

async function startServer() {
  await Promise.all([
    loadVoiceStats(),
    loadMessageStats(),
    loadModerationStores(),
    loadCommunityStore(),
  ]);
  const initialRoster = await readRoster();
  knownRosterMemberIds = new Set(initialRoster.members.map((m) => m.id));
  startDiscordVoiceGateway();
  startScheduledDispatchLoop();

  const app = express();
  app.set('trust proxy', 1);

  // Allow public read-only CORS ONLY on public roster endpoints; keep auth & moderation routes strict same-origin
  app.use((req, res, next) => {
    const isPublicReadRoute =
      req.path === '/api/members' ||
      req.path === '/mafia/api/members' ||
      req.path === '/mafiaa/api/members' ||
      req.path === '/api/discord/status';
    if (isPublicReadRoute) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') return res.sendStatus(200);
    }
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  const getClientRateKey = (req: express.Request): string => {
    const forwarded = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
    return forwarded || req.ip || 'unknown';
  };

  const requireAdminSession = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    if (!session) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!session.user.isAdmin) {
      res.status(403).json({ error: 'Forbidden: Server Owner or Administrator access required.' });
      return;
    }
    (req as express.Request & { adminSession?: typeof session }).adminSession = session;
    next();
  };

  const requireAllowedOrigin = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    next();
  };

  const requireDiscordServerMember = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    if (!session || session.user.authMethod !== 'discord_oauth') {
      res.status(401).json({
        error: 'Sign in with Discord to access the Community Hall.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }
    if (!session.user.inServer) {
      res.status(403).json({
        error: 'You must be a member of the Discord server to view the Community Hall.',
        code: 'NOT_IN_SERVER',
      });
      return;
    }
    (req as express.Request & { hallSession?: typeof session }).hallSession = session;
    next();
  };

  const getHallSession = (req: express.Request) =>
    (req as express.Request & { hallSession?: ReturnType<typeof getSession> }).hallSession ?? null;

  // --- Authentication & Owner/Admin Verification Routes ---
  app.get('/api/auth/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    const discordOAuthConfigured = Boolean(
      process.env['DISCORD_CLIENT_ID']?.trim() && process.env['DISCORD_CLIENT_SECRET']?.trim(),
    );
    const passCaps = getPasscodeAuthCapabilities();
    const inServer = Boolean(
      session && session.user.authMethod === 'discord_oauth' && session.user.inServer,
    );

    res.json({
      connected: Boolean(session),
      isAdmin: Boolean(session?.user.isAdmin),
      inServer,
      canAccessHall: inServer,
      user: session?.user ?? null,
      discordOAuthConfigured,
      passcodeConfigured: passCaps.envPasscodeConfigured || passCaps.claimedPasscodeConfigured,
      canClaimFirstAdmin: passCaps.canClaimFirstAdmin,
    });
  });

  app.get('/api/auth/url', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientId = process.env['DISCORD_CLIENT_ID']?.trim();
    if (!clientId) {
      res.status(500).json({
        error: 'DISCORD_CLIENT_ID is not configured in Secrets.',
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/callback'),
      response_type: 'code',
      scope: 'identify guilds',
      state,
    });
    res.json({ url: `https://discord.com/oauth2/authorize?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
      return;
    }

    try {
      const clientId = process.env['DISCORD_CLIENT_ID']?.trim() || '';
      const clientSecret = process.env['DISCORD_CLIENT_SECRET']?.trim() || '';
      if (!clientId || !clientSecret) {
        throw new Error('Discord OAuth credentials are not configured');
      }

      const tokenResp = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error_description?: string;
        error?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      const userResp = await fetch('https://discord.com/api/v10/users/@me', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'User-Agent': 'MafiaRegistry/1.0',
        },
      });
      if (!userResp.ok) {
        throw new Error('Failed to fetch Discord profile');
      }

      const discordUser = (await userResp.json()) as {
        id: string;
        username: string;
        global_name?: string | null;
        avatar?: string | null;
      };

      const rosterSnapshot = await readRoster();
      const [adminCheck, membershipCheck] = await Promise.all([
        verifyDiscordUserAdmin(discordUser.id),
        verifyDiscordServerMembership(
          discordUser.id,
          tokenData.access_token,
          rosterSnapshot.guildId || DEFAULT_DISCORD_GUILD_ID,
        ),
      ]);
      const avatarUrl = discordUser.avatar
        ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.${
            discordUser.avatar.startsWith('a_') ? 'gif' : 'png'
          }?size=128`
        : null;

      const sessionId = saveSession(
        {
          id: discordUser.id,
          username: sanitizeText(discordUser.username, 64),
          displayName:
            sanitizeText(membershipCheck.memberNick, 64) ||
            sanitizeText(discordUser.global_name, 64) ||
            sanitizeText(discordUser.username, 64),
          avatarUrl,
          isAdmin: adminCheck.isAdmin,
          inServer: membershipCheck.inServer,
          adminRole: adminCheck.adminRole,
          authMethod: 'discord_oauth',
        },
        tokenData.access_token,
      );

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Discord OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Authentication failed'));
    }
  });

  app.post('/api/auth/passcode', requireAllowedOrigin, async (req, res) => {
    const rateKey = getClientRateKey(req);
    if (!checkPasscodeRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const caps = getPasscodeAuthCapabilities();
    if (!caps.envPasscodeConfigured && !caps.claimedPasscodeConfigured) {
      res.status(400).json({ error: 'No owner passkey has been claimed yet.' });
      return;
    }

    if (!verifyPasscode(passcode)) {
      recordPasscodeFailure(rateKey);
      res.status(401).json({ error: 'Invalid owner passkey.' });
      return;
    }

    clearPasscodeFailures(rateKey);
    const ownerId = await getGuildOwnerId();
    const sessionId = saveSession({
      id: ownerId || 'owner-passkey',
      username: 'owner',
      displayName: 'Guild Owner',
      avatarUrl: null,
      isAdmin: true,
      inServer: false,
      adminRole: 'passkey',
      authMethod: 'passkey',
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ ok: true });
  });

  app.post('/api/auth/claim-admin', requireAllowedOrigin, async (req, res) => {
    const rateKey = getClientRateKey(req);
    if (!checkPasscodeRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Passkey must be between 8 and 128 characters.' });
      return;
    }

    const caps = getPasscodeAuthCapabilities();
    if (!caps.canClaimFirstAdmin) {
      res.status(409).json({ error: 'Owner passkey has already been configured.' });
      return;
    }

    try {
      await claimInitialAdminPasscode(passcode);
      clearPasscodeFailures(rateKey);
      const ownerId = await getGuildOwnerId();
      const sessionId = saveSession({
        id: ownerId || 'owner-passkey',
        username: 'owner',
        displayName: 'Guild Owner',
        avatarUrl: null,
        isAdmin: true,
        inServer: false,
        adminRole: 'passkey',
        authMethod: 'passkey',
      });
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save owner passkey.',
      });
    }
  });

  const membershipRecheckCooldown = new Map<string, number>();

  app.post('/api/auth/recheck-membership', requireAllowedOrigin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    if (!session) {
      res.status(401).json({ error: 'Please sign in with Discord first.' });
      return;
    }
    if (session.user.authMethod !== 'discord_oauth') {
      res.status(403).json({ error: 'Discord OAuth sign-in is required.' });
      return;
    }
    const lastCheck = membershipRecheckCooldown.get(session.user.id) ?? 0;
    if (Date.now() - lastCheck < 5_000) {
      res.json({
        ok: true,
        inServer: session.user.inServer,
        isAdmin: session.user.isAdmin,
        checked: false,
      });
      return;
    }
    membershipRecheckCooldown.set(session.user.id, Date.now());

    const rosterSnapshot = await readRoster();
    const [adminCheck, membershipCheck] = await Promise.all([
      verifyDiscordUserAdmin(session.user.id),
      verifyDiscordServerMembership(
        session.user.id,
        session.accessToken,
        rosterSnapshot.guildId || DEFAULT_DISCORD_GUILD_ID,
      ),
    ]);

    const nextInServer = membershipCheck.checked ? membershipCheck.inServer : session.user.inServer;
    updateSessionUser(sid, {
      inServer: nextInServer,
      isAdmin: adminCheck.isAdmin,
      adminRole: adminCheck.adminRole,
      ...(membershipCheck.memberNick ? { displayName: sanitizeText(membershipCheck.memberNick, 64) } : {}),
    });

    res.json({
      ok: true,
      inServer: nextInServer,
      isAdmin: adminCheck.isAdmin,
      checked: membershipCheck.checked,
    });
  });

  app.post('/api/auth/logout', requireAllowedOrigin, (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // --- Owner / Admin Discord Moderation Routes ---
  const getActorName = (req: express.Request): string => {
    const session = (req as express.Request & { adminSession?: ReturnType<typeof getSession> })
      .adminSession;
    return session?.user.displayName || session?.user.username || 'Owner';
  };

  const resolveMemberDisplayName = async (userId: string, fallback?: string): Promise<string> => {
    const roster = await readRoster();
    const hit = roster.members.find((m) => m.id === userId);
    return hit?.displayName || cleanModText(fallback, 64) || userId;
  };

  const guardTargetIsNotProtected = async (
    userId: string,
    req: express.Request,
  ): Promise<string | null> => {
    const ownerId = await getGuildOwnerId();
    if (ownerId && ownerId === userId) {
      return 'Cannot kick, ban, or blacklist the Discord Server Owner.';
    }
    const session = (req as express.Request & { adminSession?: ReturnType<typeof getSession> })
      .adminSession;
    if (session?.user.authMethod === 'discord_oauth' && session.user.id === userId) {
      return 'Cannot apply expulsion actions to your own active admin account.';
    }
    return null;
  };

  app.get('/api/mod/overview', requireAdminSession, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const [
      roster,
      bansResult,
      ownerId,
      roles,
      voiceChannels,
      textChannels,
      botNickname,
      invites,
      scheduledEvents,
      guildGovernance,
      emojis,
      autoModRules,
    ] = await Promise.all([
      readRoster(),
      discordFetchGuildBans(),
      getGuildOwnerId(),
      discordFetchGuildRoles(),
      discordFetchGuildVoiceChannels(),
      discordFetchGuildTextChannels(),
      discordFetchBotNickname(),
      discordFetchGuildInvites(),
      discordFetchScheduledEvents(),
      discordFetchGuildGovernance(),
      discordFetchGuildEmojis(),
      discordFetchAutoModRules(),
    ]);
    const webhooks = await discordFetchGuildWebhooks(textChannels);
    const botCfg = getDiscordBotConfig();
    const warnings = getWarningEntries();

    const warningCounts = new Map<string, number>();
    for (const w of warnings) {
      warningCounts.set(w.userId, (warningCounts.get(w.userId) ?? 0) + 1);
    }

    const memberModStates: Record<
      string,
      {
        inVoice: boolean;
        voiceChannelId: string | null;
        voiceChannelName: string | null;
        serverMuted: boolean;
        serverDeafened: boolean;
        communicationDisabledUntil: string | null;
        isBlacklisted: boolean;
        warningCount: number;
      }
    > = {};

    const nowMs = Date.now();
    for (const m of roster.members) {
      const voice = activeVoiceSessions.get(m.id);
      const cached = memberModStatusMap.get(m.id);
      const activeTimeout =
        cached?.communicationDisabledUntil && Date.parse(cached.communicationDisabledUntil) > nowMs
          ? cached.communicationDisabledUntil
          : null;
      memberModStates[m.id] = {
        inVoice: Boolean(voice || m.inVoice),
        voiceChannelId: voice?.channelId ?? null,
        voiceChannelName: voice?.channelName ?? m.voiceChannelName ?? null,
        serverMuted: Boolean(voice?.serverMuted ?? cached?.serverMuted),
        serverDeafened: Boolean(voice?.serverDeafened ?? cached?.serverDeafened),
        communicationDisabledUntil: activeTimeout,
        isBlacklisted: isUserBlacklisted(m.id),
        warningCount: warningCounts.get(m.id) ?? 0,
      };
    }

    res.json({
      botConfigured: Boolean(botCfg),
      botNickname,
      guildId: botCfg?.guildId ?? roster.guildId ?? null,
      ownerId,
      guildGovernance,
      memberModStates,
      roles,
      voiceChannels,
      textChannels,
      warnings,
      staffNotes: getStaffNotes(),
      customRules: getCustomRules(),
      announcement: getServerAnnouncement(),
      blacklist: getBlacklistEntries(),
      bans: bansResult.bans,
      bansError: bansResult.error,
      auditLog: getModAuditLog(),
      botDispatches: getBotDispatches(),
      botTemplates: getBotTemplates(),
      scheduledDispatches: getScheduledDispatches(),
      welcomeConfig: getWelcomeConfig(),
      autoResponders: getBotAutoResponders(),
      reactionRolePanels: getReactionRolePanels(),
      stickyMessages: getStickyMessages(),
      invites,
      scheduledEvents,
      emojis,
      autoModRules,
      webhooks,
      tempRoles: getTempRoles(),
    });
  });

  app.post('/api/mod/member/:userId/voice', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const mute = typeof req.body?.mute === 'boolean' ? req.body.mute : undefined;
    const deaf = typeof req.body?.deafen === 'boolean' ? req.body.deafen : undefined;
    if (mute === undefined && deaf === undefined) {
      res.status(400).json({ error: 'Specify mute or deafen state.' });
      return;
    }
    const reason = cleanModText(req.body?.reason, 280);

    try {
      await discordPatchMember(userId, { mute, deaf }, reason || 'Web moderation voice control');

      const voice = activeVoiceSessions.get(userId);
      if (voice) {
        if (mute !== undefined) voice.serverMuted = mute;
        if (deaf !== undefined) voice.serverDeafened = deaf;
      }
      const prev = memberModStatusMap.get(userId) ?? {
        communicationDisabledUntil: null,
        serverMuted: false,
        serverDeafened: false,
      };
      memberModStatusMap.set(userId, {
        ...prev,
        serverMuted: mute ?? prev.serverMuted,
        serverDeafened: deaf ?? prev.serverDeafened,
      });

      const targetName = await resolveMemberDisplayName(userId);
      const actorName = getActorName(req);

      if (mute !== undefined) {
        await appendModAuditEntry({
          action: mute ? 'mute' : 'unmute',
          targetId: userId,
          targetName,
          actorName,
          reason: reason || null,
          detail: mute ? 'Server voice muted' : 'Server voice unmuted',
        });
      }
      if (deaf !== undefined) {
        await appendModAuditEntry({
          action: deaf ? 'deafen' : 'undeafen',
          targetId: userId,
          targetName,
          actorName,
          reason: reason || null,
          detail: deaf ? 'Server voice deafened' : 'Server voice undeafened',
        });
      }

      res.json({ ok: true, mute, deafen: deaf });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update voice moderation state.',
      });
    }
  });

  app.post('/api/mod/member/:userId/timeout', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const rawMinutes = req.body?.minutes;
    const reason = cleanModText(req.body?.reason, 280);
    const clearing = rawMinutes === null || rawMinutes === 0;

    if (!clearing && (typeof rawMinutes !== 'number' || !Number.isFinite(rawMinutes) || rawMinutes < 1)) {
      res.status(400).json({ error: 'Timeout minutes must be a positive number or null to clear.' });
      return;
    }

    const clampedMinutes = clearing ? 0 : Math.min(40_320, Math.round(rawMinutes)); // Max 28 days
    const untilIso = clearing ? null : new Date(Date.now() + clampedMinutes * 60_000).toISOString();

    try {
      await discordPatchMember(
        userId,
        { communication_disabled_until: untilIso },
        reason || (clearing ? 'Timeout cleared via web panel' : `Timed out for ${clampedMinutes}m`),
      );

      const prev = memberModStatusMap.get(userId) ?? {
        communicationDisabledUntil: null,
        serverMuted: false,
        serverDeafened: false,
      };
      memberModStatusMap.set(userId, {
        ...prev,
        communicationDisabledUntil: untilIso,
      });

      const targetName = await resolveMemberDisplayName(userId);
      await appendModAuditEntry({
        action: clearing ? 'untimeout' : 'timeout',
        targetId: userId,
        targetName,
        actorName: getActorName(req),
        reason: reason || null,
        detail: clearing ? 'Timeout removed' : `${clampedMinutes}m timeout`,
      });

      res.json({ ok: true, communicationDisabledUntil: untilIso });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update member timeout.',
      });
    }
  });

  app.post('/api/mod/member/:userId/kick', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const guardMsg = await guardTargetIsNotProtected(userId, req);
    if (guardMsg) {
      res.status(400).json({ error: guardMsg });
      return;
    }

    const reason = cleanModText(req.body?.reason, 280);
    const targetName = await resolveMemberDisplayName(userId);

    try {
      await discordKickMember(userId, reason || 'Kicked via web moderation panel');
      activeVoiceSessions.delete(userId);
      const roster = await readRoster();
      roster.members = roster.members.filter((m) => m.id !== userId);
      await writeRoster(roster);

      await appendModAuditEntry({
        action: 'kick',
        targetId: userId,
        targetName,
        actorName: getActorName(req),
        reason: reason || null,
        detail: 'Removed from Discord server',
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to kick member.',
      });
    }
  });

  app.post('/api/mod/member/:userId/ban', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const guardMsg = await guardTargetIsNotProtected(userId, req);
    if (guardMsg) {
      res.status(400).json({ error: guardMsg });
      return;
    }

    const reason = cleanModText(req.body?.reason, 280);
    const deleteDays =
      typeof req.body?.deleteMessageDays === 'number' && Number.isFinite(req.body.deleteMessageDays)
        ? Math.max(0, Math.min(7, Math.round(req.body.deleteMessageDays)))
        : 0;
    const addToBlacklist = Boolean(req.body?.addToBlacklist);
    const roster = await readRoster();
    const existingMember = roster.members.find((m) => m.id === userId);
    const targetName =
      existingMember?.displayName || cleanModText(req.body?.targetDisplayName, 64) || userId;
    const targetUsername =
      existingMember?.username || cleanModText(req.body?.targetUsername, 64) || null;

    try {
      await discordBanMember(userId, deleteDays * 86_400, reason || 'Banned via web moderation panel');
      activeVoiceSessions.delete(userId);
      roster.members = roster.members.filter((m) => m.id !== userId);
      await writeRoster(roster);

      const actorName = getActorName(req);
      await appendModAuditEntry({
        action: 'ban',
        targetId: userId,
        targetName,
        actorName,
        reason: reason || null,
        detail: deleteDays > 0 ? `Banned · purged ${deleteDays}d messages` : 'Banned from server',
      });

      if (addToBlacklist) {
        await addBlacklistEntry({
          userId,
          username: targetUsername,
          displayName: targetName !== userId ? targetName : null,
          reason: reason || 'Banned and blacklisted by Owner',
          addedBy: actorName,
          addedAt: new Date().toISOString(),
          autoBan: true,
        });
        await appendModAuditEntry({
          action: 'blacklist_add',
          targetId: userId,
          targetName,
          actorName,
          reason: reason || null,
          detail: 'Added to permanent registry blacklist',
        });
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to ban member.',
      });
    }
  });

  app.delete('/api/mod/ban/:userId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const reason = cleanModText(req.body?.reason, 280);
    try {
      await discordUnbanMember(userId, reason || 'Unbanned via web moderation panel');
      await appendModAuditEntry({
        action: 'unban',
        targetId: userId,
        targetName: userId,
        actorName: getActorName(req),
        reason: reason || null,
        detail: 'Discord server ban revoked',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to unban user.',
      });
    }
  });

  app.post('/api/mod/blacklist', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = cleanModText(req.body?.userId, 32);
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Valid 17-20 digit Discord User ID is required.' });
      return;
    }

    const guardMsg = await guardTargetIsNotProtected(userId, req);
    if (guardMsg) {
      res.status(400).json({ error: guardMsg });
      return;
    }

    const reason = cleanModText(req.body?.reason, 280) || 'Blacklisted by Server Owner';
    const banNow = req.body?.banNow !== false;
    const roster = await readRoster();
    const matched = roster.members.find((m) => m.id === userId);
    const displayName =
      matched?.displayName || cleanModText(req.body?.displayName, 64) || null;
    const username = matched?.username || cleanModText(req.body?.username, 64) || null;
    const actorName = getActorName(req);

    await addBlacklistEntry({
      userId,
      username,
      displayName,
      reason,
      addedBy: actorName,
      addedAt: new Date().toISOString(),
      autoBan: true,
    });

    let bannedInDiscord = false;
    let discordNote: string | null = null;
    if (banNow && getDiscordBotConfig()) {
      try {
        await discordBanMember(userId, 0, `Blacklist: ${reason}`);
        bannedInDiscord = true;
        activeVoiceSessions.delete(userId);
        if (matched) {
          roster.members = roster.members.filter((m) => m.id !== userId);
          await writeRoster(roster);
        }
      } catch (err) {
        discordNote = err instanceof Error ? err.message : 'Discord ban skipped';
      }
    }

    await appendModAuditEntry({
      action: 'blacklist_add',
      targetId: userId,
      targetName: displayName || username || userId,
      actorName,
      reason,
      detail: bannedInDiscord
        ? 'Blacklisted & banned on Discord'
        : discordNote
          ? `Blacklisted (${discordNote})`
          : 'Blacklisted in registry',
    });

    res.json({ ok: true, bannedInDiscord, discordNote });
  });

  app.delete('/api/mod/blacklist/:userId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const alsoUnban = req.query['unban'] === '1' || Boolean(req.body?.alsoUnban);
    const removed = await removeBlacklistEntry(userId);
    if (!removed) {
      res.status(404).json({ error: 'Blacklist entry not found.' });
      return;
    }

    let unbannedInDiscord = false;
    if (alsoUnban && getDiscordBotConfig()) {
      try {
        await discordUnbanMember(userId, 'Removed from registry blacklist');
        unbannedInDiscord = true;
      } catch {
        // Non-fatal if user wasn't banned on Discord
      }
    }

    await appendModAuditEntry({
      action: 'blacklist_remove',
      targetId: userId,
      targetName: removed.displayName || removed.username || userId,
      actorName: getActorName(req),
      reason: null,
      detail: unbannedInDiscord ? 'Removed from blacklist & unbanned' : 'Removed from blacklist',
    });

    res.json({ ok: true, unbannedInDiscord });
  });

  app.post('/api/mod/member/:userId/vc-control', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }

    const action = req.body?.action === 'move' ? 'move' : req.body?.action === 'disconnect' ? 'disconnect' : null;
    if (!action) {
      res.status(400).json({ error: 'Specify vc-control action (disconnect or move).' });
      return;
    }

    const channelId = cleanModText(req.body?.channelId, 32);
    if (action === 'move' && !isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Valid destination Voice Channel ID is required.' });
      return;
    }

    const reason = cleanModText(req.body?.reason, 280);
    const channelName =
      action === 'move'
        ? cleanModText(req.body?.channelName, 64) || voiceChannelNames.get(channelId) || channelId
        : null;

    try {
      await discordPatchMember(
        userId,
        { channel_id: action === 'disconnect' ? null : channelId },
        reason || (action === 'disconnect' ? 'Disconnected from voice via web panel' : `Moved to ${channelName}`),
      );

      if (action === 'disconnect') {
        activeVoiceSessions.delete(userId);
      } else {
        const existing = activeVoiceSessions.get(userId);
        if (existing) {
          existing.channelId = channelId;
          existing.channelName = channelName;
        }
      }

      const targetName = await resolveMemberDisplayName(userId);
      await appendModAuditEntry({
        action: action === 'disconnect' ? 'vc_disconnect' : 'vc_move',
        targetId: userId,
        targetName,
        actorName: getActorName(req),
        reason: reason || null,
        detail: action === 'disconnect' ? 'Disconnected from voice channel' : `Moved to ${channelName}`,
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update voice channel state.',
      });
    }
  });

  app.post('/api/mod/voice-room/:channelId/mute', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const channelId = req.params['channelId'] || '';
    if (!isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Invalid Discord voice channel ID.' });
      return;
    }
    const mute = Boolean(req.body?.mute);
    const reason = cleanModText(req.body?.reason, 280);
    const ownerId = await getGuildOwnerId();
    const targets = Array.from(activeVoiceSessions.values()).filter(
      (s) => s.channelId === channelId && s.userId !== ownerId,
    );

    if (targets.length === 0) {
      res.status(400).json({ error: 'No non-owner members currently active in that voice room.' });
      return;
    }

    let updatedCount = 0;
    let lastError: string | null = null;
    for (const s of targets.slice(0, 30)) {
      try {
        await discordPatchMember(
          s.userId,
          { mute },
          reason || (mute ? 'Voice room sweep mute' : 'Voice room sweep unmute'),
        );
        s.serverMuted = mute;
        const prev = memberModStatusMap.get(s.userId) ?? {
          communicationDisabledUntil: null,
          serverMuted: false,
          serverDeafened: false,
        };
        memberModStatusMap.set(s.userId, { ...prev, serverMuted: mute });
        updatedCount += 1;
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Update failed';
      }
    }

    if (updatedCount === 0 && lastError) {
      res.status(400).json({ error: lastError });
      return;
    }

    const chName = voiceChannelNames.get(channelId) || cleanModText(req.body?.channelName, 64) || channelId;
    await appendModAuditEntry({
      action: mute ? 'vc_room_mute' : 'vc_room_unmute',
      targetId: channelId,
      targetName: chName,
      actorName: getActorName(req),
      reason: reason || null,
      detail: `${mute ? 'Muted' : 'Unmuted'} ${updatedCount} member(s) in voice room`,
    });

    res.json({ ok: true, updatedCount, totalTargets: targets.length });
  });

  app.post('/api/mod/member/:userId/nickname', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }
    const rawNick = typeof req.body?.nickname === 'string' ? cleanModText(req.body.nickname, 32) : '';
    const nickPayload = rawNick.length > 0 ? rawNick : null;
    const reason = cleanModText(req.body?.reason, 280);

    try {
      await discordPatchMember(
        userId,
        { nick: nickPayload },
        reason || (nickPayload ? `Nickname set to ${nickPayload}` : 'Nickname cleared via web panel'),
      );

      const roster = await readRoster();
      const hit = roster.members.find((m) => m.id === userId);
      const targetName = hit?.displayName || userId;
      if (hit) {
        hit.nickname = nickPayload;
        hit.displayName = nickPayload || hit.username;
        await writeRoster(roster);
      }

      await appendModAuditEntry({
        action: 'nick_change',
        targetId: userId,
        targetName,
        actorName: getActorName(req),
        reason: reason || null,
        detail: nickPayload ? `Nickname -> ${nickPayload}` : 'Nickname cleared',
      });

      res.json({ ok: true, nickname: nickPayload });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update nickname.',
      });
    }
  });

  app.post('/api/mod/member/:userId/role', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    const roleId = cleanModText(req.body?.roleId, 32);
    if (!isValidDiscordSnowflake(userId) || !isValidDiscordSnowflake(roleId)) {
      res.status(400).json({ error: 'Valid Discord user ID and role ID are required.' });
      return;
    }

    const assign = Boolean(req.body?.assign);
    const reason = cleanModText(req.body?.reason, 280);
    const roles = await discordFetchGuildRoles();
    const matchedRole = roles.find((r) => r.id === roleId);
    const roleName = matchedRole?.name || cleanModText(req.body?.roleName, 64) || roleId;

    if (!assign) {
      const guardMsg = await guardTargetIsNotProtected(userId, req);
      if (guardMsg) {
        res.status(400).json({ error: guardMsg });
        return;
      }
    }

    try {
      await discordSetMemberRole(
        userId,
        roleId,
        assign,
        reason || `${assign ? 'Assigned' : 'Removed'} role ${roleName}`,
      );

      const roster = await readRoster();
      const hit = roster.members.find((m) => m.id === userId);
      if (hit && matchedRole) {
        if (assign) {
          if (!hit.roles.includes(matchedRole.name)) {
            hit.roles = [matchedRole.name, ...hit.roles];
          }
        } else {
          hit.roles = hit.roles.filter((r) => r !== matchedRole.name);
        }
        hit.primaryRole = hit.roles[0] || 'Member';
        await writeRoster(roster);
      }

      const targetName = hit?.displayName || userId;
      await appendModAuditEntry({
        action: assign ? 'role_add' : 'role_remove',
        targetId: userId,
        targetName,
        actorName: getActorName(req),
        reason: reason || null,
        detail: `${assign ? '+' : '-'} ${roleName}`,
      });

      res.json({ ok: true, roleName, assign });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update member role.',
      });
    }
  });

  app.post('/api/mod/member/:userId/warning', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = req.params['userId'] || '';
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Invalid Discord user ID.' });
      return;
    }
    const guardMsg = await guardTargetIsNotProtected(userId, req);
    if (guardMsg) {
      res.status(400).json({ error: guardMsg });
      return;
    }

    const rawSev = req.body?.severity;
    const severity =
      rawSev === 'notice' || rawSev === 'final' ? rawSev : 'strike';
    const reason = cleanModText(req.body?.reason, 280);
    if (!reason) {
      res.status(400).json({ error: 'A warning reason is required.' });
      return;
    }

    const roster = await readRoster();
    const hit = roster.members.find((m) => m.id === userId);
    const displayName = hit?.displayName || cleanModText(req.body?.displayName, 64) || null;
    const username = hit?.username || null;
    const actorName = getActorName(req);

    const entry = await addWarningEntry({
      userId,
      username,
      displayName,
      severity,
      reason,
      issuedBy: actorName,
    });

    await appendModAuditEntry({
      action: 'warning_add',
      targetId: userId,
      targetName: displayName || username || userId,
      actorName,
      reason,
      detail: `Issued ${severity} warning`,
    });

    res.json({ ok: true, warning: entry });
  });

  app.delete('/api/mod/warning/:warningId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const warningId = cleanModText(req.params['warningId'], 64);
    if (!warningId) {
      res.status(400).json({ error: 'Warning ID is required.' });
      return;
    }
    const removed = await removeWarningEntry(warningId);
    if (!removed) {
      res.status(404).json({ error: 'Warning record not found.' });
      return;
    }

    await appendModAuditEntry({
      action: 'warning_remove',
      targetId: removed.userId,
      targetName: removed.displayName || removed.username || removed.userId,
      actorName: getActorName(req),
      reason: null,
      detail: `Revoked ${removed.severity} warning`,
    });

    res.json({ ok: true });
  });

  app.post('/api/mod/batch', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const rawIds: unknown[] = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
    const userIds: string[] = Array.from(
      new Set<string>(
        rawIds.filter(
          (id): id is string => typeof id === 'string' && isValidDiscordSnowflake(id),
        ),
      ),
    ).slice(0, 25);

    const action = req.body?.action;
    const validActions = new Set([
      'mute',
      'unmute',
      'timeout_10m',
      'timeout_1h',
      'kick',
      'ban_blacklist',
      'role_add',
      'role_remove',
    ]);
    const roleId = cleanModText(req.body?.roleId, 32);
    if (userIds.length === 0 || typeof action !== 'string' || !validActions.has(action)) {
      res.status(400).json({ error: 'Select valid members and a batch action.' });
      return;
    }
    if ((action === 'role_add' || action === 'role_remove') && !isValidDiscordSnowflake(roleId)) {
      res.status(400).json({ error: 'Select a valid Discord role for batch role update.' });
      return;
    }

    let matchedRoleName: string | null = null;
    if (action === 'role_add' || action === 'role_remove') {
      const roles = await discordFetchGuildRoles();
      const hitRole = roles.find((r) => r.id === roleId);
      if (!hitRole) {
        res.status(400).json({ error: 'Selected role not found or cannot be assigned.' });
        return;
      }
      matchedRoleName = hitRole.name;
    }

    const reason = cleanModText(req.body?.reason, 280) || `Batch ${action} via web panel`;
    const actorName = getActorName(req);
    const roster = await readRoster();
    let succeeded = 0;
    const failed: string[] = [];

    for (const uid of userIds) {
      const guardMsg = await guardTargetIsNotProtected(uid, req);
      if (guardMsg) {
        failed.push(`${uid}: protected`);
        continue;
      }

      const member = roster.members.find((m) => m.id === uid);
      try {
        if (action === 'mute' || action === 'unmute') {
          const muteFlag = action === 'mute';
          await discordPatchMember(uid, { mute: muteFlag }, reason);
          const voice = activeVoiceSessions.get(uid);
          if (voice) voice.serverMuted = muteFlag;
          const prev = memberModStatusMap.get(uid) ?? {
            communicationDisabledUntil: null,
            serverMuted: false,
            serverDeafened: false,
          };
          memberModStatusMap.set(uid, { ...prev, serverMuted: muteFlag });
        } else if (action === 'timeout_10m' || action === 'timeout_1h') {
          const mins = action === 'timeout_10m' ? 10 : 60;
          const untilIso = new Date(Date.now() + mins * 60_000).toISOString();
          await discordPatchMember(uid, { communication_disabled_until: untilIso }, reason);
          const prev = memberModStatusMap.get(uid) ?? {
            communicationDisabledUntil: null,
            serverMuted: false,
            serverDeafened: false,
          };
          memberModStatusMap.set(uid, { ...prev, communicationDisabledUntil: untilIso });
        } else if (action === 'role_add' || action === 'role_remove') {
          const assign = action === 'role_add';
          await discordSetMemberRole(uid, roleId, assign, reason);
          if (member && matchedRoleName) {
            if (assign) {
              if (!member.roles.includes(matchedRoleName)) {
                member.roles = [matchedRoleName, ...member.roles];
              }
            } else {
              member.roles = member.roles.filter((r) => r !== matchedRoleName);
            }
            member.primaryRole = member.roles[0] || 'Member';
          }
        } else if (action === 'kick') {
          await discordKickMember(uid, reason);
          activeVoiceSessions.delete(uid);
          roster.members = roster.members.filter((m) => m.id !== uid);
        } else if (action === 'ban_blacklist') {
          await discordBanMember(uid, 0, reason);
          activeVoiceSessions.delete(uid);
          roster.members = roster.members.filter((m) => m.id !== uid);
          await addBlacklistEntry({
            userId: uid,
            username: member?.username ?? null,
            displayName: member?.displayName ?? null,
            reason,
            addedBy: actorName,
            addedAt: new Date().toISOString(),
            autoBan: true,
          });
        }
        succeeded += 1;
      } catch (err) {
        failed.push(`${member?.displayName || uid}: ${err instanceof Error ? err.message : 'failed'}`);
      }
    }

    if (action === 'kick' || action === 'ban_blacklist' || action === 'role_add' || action === 'role_remove') {
      await writeRoster(roster);
    }

    await appendModAuditEntry({
      action: 'batch_action',
      targetId: `${userIds.length} targets`,
      targetName: `${succeeded}/${userIds.length} members`,
      actorName,
      reason,
      detail: `Batch ${action} (${succeeded} ok, ${failed.length} skipped/failed)`,
    });

    res.json({ ok: true, succeeded, failed });
  });

  app.post('/api/mod/announcement', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const clear = Boolean(req.body?.clear);
    const actorName = getActorName(req);

    if (clear) {
      await setServerAnnouncement(null);
      await appendModAuditEntry({
        action: 'announcement_clear',
        targetId: 'scroll',
        targetName: 'Registry Decree',
        actorName,
        reason: null,
        detail: 'Cleared public scroll announcement',
      });
      res.json({ ok: true, announcement: null });
      return;
    }

    const title = cleanModText(req.body?.title, 120);
    const body = cleanModText(req.body?.body, 400);
    if (!title && !body) {
      res.status(400).json({ error: 'Enter a decree title or message.' });
      return;
    }

    const saved = await setServerAnnouncement({
      title: title || 'Official Notice',
      body,
      updatedBy: actorName,
    });

    await appendModAuditEntry({
      action: 'announcement_set',
      targetId: 'scroll',
      targetName: saved?.title || 'Registry Decree',
      actorName,
      reason: body || null,
      detail: 'Published public scroll notice',
    });

    res.json({ ok: true, announcement: saved });
  });

  app.post('/api/mod/sync-now', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    try {
      const roster = await fetchFromDiscordApi();
      await appendModAuditEntry({
        action: 'sync_pull',
        targetId: roster.guildId || 'guild',
        targetName: roster.guildName || 'Discord Guild',
        actorName: getActorName(req),
        reason: null,
        detail: `Synced ${roster.members.length} members from Discord`,
      });
      res.json({ ok: true, memberCount: roster.members.length, syncedAt: roster.syncedAt });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Discord sync failed.',
      });
    }
  });

  app.post(
    '/api/mod/channel/:channelId/slowmode',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord channel ID.' });
        return;
      }
      const rawSec = Number(req.body?.seconds);
      if (!Number.isFinite(rawSec) || rawSec < 0 || rawSec > 21_600) {
        res.status(400).json({ error: 'Slowmode delay must be between 0 and 21600 seconds.' });
        return;
      }
      const seconds = Math.round(rawSec);
      const channelName = cleanModText(req.body?.channelName, 64) || channelId;
      const reason = cleanModText(req.body?.reason, 280);

      try {
        await discordSetChannelSlowmode(
          channelId,
          seconds,
          reason || `Slowmode set to ${seconds}s via web panel`,
        );
        await appendModAuditEntry({
          action: 'channel_slowmode',
          targetId: channelId,
          targetName: `#${channelName}`,
          actorName: getActorName(req),
          reason: reason || null,
          detail: seconds === 0 ? 'Slowmode disabled' : `Slowmode set to ${seconds}s`,
        });
        res.json({ ok: true, seconds });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to update channel slowmode.',
        });
      }
    },
  );

  app.post(
    '/api/mod/member/:userId/note',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const userId = req.params['userId'] || '';
      if (!isValidDiscordSnowflake(userId)) {
        res.status(400).json({ error: 'Invalid Discord user ID.' });
        return;
      }
      const note = cleanModText(req.body?.note, 400);
      if (!note) {
        res.status(400).json({ error: 'Enter a staff note before saving.' });
        return;
      }
      const actorName = getActorName(req);
      const entry = await addStaffNote({ userId, note, authorName: actorName });
      const targetName = await resolveMemberDisplayName(userId);
      await appendModAuditEntry({
        action: 'staff_note_add',
        targetId: userId,
        targetName,
        actorName,
        reason: null,
        detail: 'Added private staff note',
      });
      res.json({ ok: true, note: entry });
    },
  );

  app.delete('/api/mod/note/:noteId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const noteId = cleanModText(req.params['noteId'], 64);
    if (!noteId) {
      res.status(400).json({ error: 'Note ID is required.' });
      return;
    }
    const removed = await removeStaffNote(noteId);
    if (!removed) {
      res.status(404).json({ error: 'Staff note not found.' });
      return;
    }
    const targetName = await resolveMemberDisplayName(removed.userId);
    await appendModAuditEntry({
      action: 'staff_note_remove',
      targetId: removed.userId,
      targetName,
      actorName: getActorName(req),
      reason: null,
      detail: 'Removed private staff note',
    });
    res.json({ ok: true });
  });

  app.post('/api/mod/rules', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const reset = Boolean(req.body?.reset);
    const actorName = getActorName(req);
    if (reset) {
      await setCustomRules(null);
      await appendModAuditEntry({
        action: 'rules_update',
        targetId: 'rules',
        targetName: 'Family Code',
        actorName,
        reason: null,
        detail: 'Reset family rules to default edition',
      });
      res.json({ ok: true, customRules: null });
      return;
    }

    const rawList: unknown[] | null = Array.isArray(req.body?.rules) ? req.body.rules : null;
    if (!rawList || rawList.length === 0) {
      res.status(400).json({ error: 'Provide at least one rule entry.' });
      return;
    }

    const sanitized = rawList
      .slice(0, 20)
      .map((item: unknown, idx: number) => {
        if (!item || typeof item !== 'object') return null;
        const rec = item as Record<string, unknown>;
        const title = cleanModText(rec.title, 100);
        const summary = cleanModText(rec.summary, 220);
        const detail = cleanModText(rec.detail, 500);
        if (!title) return null;
        return {
          id: cleanModText(rec.id, 40) || `rule-${idx + 1}`,
          title,
          summary,
          detail,
        };
      })
      .filter(
        (
          r: { id: string; title: string; summary: string; detail: string } | null,
        ): r is { id: string; title: string; summary: string; detail: string } => Boolean(r),
      );

    if (sanitized.length === 0) {
      res.status(400).json({ error: 'Every rule must have a title.' });
      return;
    }

    const saved = await setCustomRules(sanitized);
    await appendModAuditEntry({
      action: 'rules_update',
      targetId: 'rules',
      targetName: 'Family Code',
      actorName,
      reason: null,
      detail: `Updated ${sanitized.length} rules`,
    });
    res.json({ ok: true, customRules: saved });
  });

  app.post('/api/mod/bot/dispatch', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const rawChannelIds: string[] = Array.isArray(req.body?.channelIds)
      ? req.body.channelIds
          .filter((id: unknown): id is string => typeof id === 'string' && isValidDiscordSnowflake(id.trim()))
          .map((id: string) => id.trim())
      : [];
    const singleChannelId = cleanModText(req.body?.channelId, 32);
    const targetChannelIds = Array.from(
      new Set(
        rawChannelIds.length > 0
          ? rawChannelIds
          : isValidDiscordSnowflake(singleChannelId)
            ? [singleChannelId]
            : [],
      ),
    ).slice(0, 8);

    if (targetChannelIds.length === 0) {
      res.status(400).json({ error: 'Select at least one valid Discord text channel.' });
      return;
    }

    const content = cleanMultilineModText(req.body?.content, 2000);
    const embed = parseEmbedFromBody(req.body?.embed);
    const replyRaw = cleanModText(req.body?.replyToMessageId, 32);
    const replyToMessageId =
      targetChannelIds.length === 1 && isValidDiscordSnowflake(replyRaw) ? replyRaw : null;
    const suppressMentions = Boolean(req.body?.suppressMentions);
    const reactions: string[] = Array.isArray(req.body?.reactions)
      ? req.body.reactions
          .map((r: unknown) => cleanModText(r, 32))
          .filter(Boolean)
          .slice(0, 6)
      : [];

    let pollPayload: {
      question: string;
      answers: string[];
      durationHours: number;
      allowMultiselect: boolean;
    } | null = null;
    if (req.body?.poll && typeof req.body.poll === 'object') {
      const p = req.body.poll as Record<string, unknown>;
      const question = cleanModText(p['question'], 300);
      const answers = Array.isArray(p['answers'])
        ? p['answers'].map((a) => cleanModText(a, 55)).filter(Boolean).slice(0, 10)
        : [];
      if (question && answers.length >= 2) {
        pollPayload = {
          question,
          answers,
          durationHours:
            typeof p['durationHours'] === 'number' && Number.isFinite(p['durationHours'])
              ? Math.max(1, Math.min(168, Math.round(p['durationHours'])))
              : 24,
          allowMultiselect: Boolean(p['allowMultiselect']),
        };
      }
    }

    if (!content && !embed && !pollPayload) {
      res.status(400).json({ error: 'Enter message text, embed details, or at least two poll options.' });
      return;
    }

    try {
      const channels = await discordFetchGuildTextChannels();
      const channelNameMap = new Map(channels.map((c) => [c.id, c.name]));
      const actorName = getActorName(req);
      const mode: 'message' | 'embed' | 'poll' = pollPayload
        ? 'poll'
        : embed
          ? 'embed'
          : 'message';
      const previewSource =
        pollPayload?.question || embed?.title || content || embed?.description || 'Bot dispatch';

      const dispatches = [];
      for (const chId of targetChannelIds) {
        const sent = await discordSendChannelMessage(chId, {
          content: content || undefined,
          embed,
          replyToMessageId,
          suppressMentions,
          poll: pollPayload,
        });

        for (const emoji of reactions) {
          try {
            await discordAddMessageReaction(chId, sent.id, emoji);
          } catch {
            // Skip invalid custom emoji
          }
        }

        const chName =
          channelNameMap.get(chId) || cleanModText(req.body?.channelName, 64) || chId;
        const entry = await addBotDispatch({
          channelId: chId,
          channelName: chName,
          messageId: sent.id,
          mode,
          preview: cleanModText(previewSource, 160),
          embedTitle: embed?.title || pollPayload?.question || null,
          pinned: sent.pinned,
          sentBy: actorName,
        });
        dispatches.push(entry);
      }

      const isBroadcast = targetChannelIds.length > 1;
      const firstChName =
        channelNameMap.get(targetChannelIds[0]) ||
        cleanModText(req.body?.channelName, 64) ||
        targetChannelIds[0];

      await appendModAuditEntry({
        action: isBroadcast
          ? 'bot_broadcast'
          : mode === 'poll'
            ? 'bot_poll'
            : mode === 'embed'
              ? 'bot_embed'
              : 'bot_message',
        targetId: targetChannelIds[0],
        targetName: isBroadcast ? `${targetChannelIds.length} channels` : `#${firstChName}`,
        actorName,
        reason: cleanModText(previewSource, 120) || null,
        detail: isBroadcast
          ? `Broadcast ${mode} across ${targetChannelIds.length} channels`
          : mode === 'poll'
            ? `Posted Discord poll (${pollPayload?.answers.length ?? 0} options)`
            : mode === 'embed'
              ? 'Sent rich embed via bot'
              : 'Sent message via bot',
      });

      res.json({ ok: true, dispatch: dispatches[0], count: dispatches.length });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to send bot message.',
      });
    }
  });

  app.post('/api/mod/bot/dm', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const userId = cleanModText(req.body?.userId, 32);
    if (!isValidDiscordSnowflake(userId)) {
      res.status(400).json({ error: 'Valid Discord user ID is required.' });
      return;
    }
    const content = cleanMultilineModText(req.body?.content, 2000);
    const embed = parseEmbedFromBody(req.body?.embed);
    if (!content && !embed) {
      res.status(400).json({ error: 'Enter a DM message or embed body.' });
      return;
    }

    try {
      const sent = await discordSendDirectMessage(userId, {
        content: content || undefined,
        embed,
      });
      const targetName = await resolveMemberDisplayName(userId);
      const actorName = getActorName(req);

      await addBotDispatch({
        channelId: sent.channelId,
        channelName: `DM · ${targetName}`,
        messageId: sent.id,
        mode: 'dm',
        preview: cleanModText(embed?.title || content || embed?.description || 'Direct message', 160),
        embedTitle: embed?.title || null,
        pinned: false,
        sentBy: actorName,
      });

      await appendModAuditEntry({
        action: 'bot_dm',
        targetId: userId,
        targetName,
        actorName,
        reason: cleanModText(embed?.title || content, 120) || null,
        detail: embed ? 'Sent official bot DM embed' : 'Sent direct message via bot',
      });

      res.json({ ok: true, messageId: sent.id });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to send direct message to member.',
      });
    }
  });

  app.post(
    '/api/mod/bot/message/:channelId/:messageId/edit',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      const messageId = req.params['messageId'] || '';
      if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
        res.status(400).json({ error: 'Valid channel and message IDs are required.' });
        return;
      }
      const content = cleanMultilineModText(req.body?.content, 2000);
      const embed = parseEmbedFromBody(req.body?.embed);
      if (!content && !embed) {
        res.status(400).json({ error: 'Updated message content or embed details cannot be empty.' });
        return;
      }

      try {
        await discordEditChannelMessage(channelId, messageId, {
          content: content || undefined,
          embed,
        });
        await updateBotDispatch(messageId, {
          preview: cleanModText(embed?.title || content || embed?.description || 'Edited message', 160),
          editedAt: new Date().toISOString(),
        });
        await appendModAuditEntry({
          action: 'message_edit',
          targetId: messageId,
          targetName: cleanModText(req.body?.channelName, 64) || channelId,
          actorName: getActorName(req),
          reason: cleanModText(embed?.title || content, 100) || null,
          detail: embed ? 'Edited live bot embed/message' : 'Edited sent bot message',
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to edit message.',
        });
      }
    },
  );

  app.post(
    '/api/mod/bot/message/:channelId/:messageId/pin',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      const messageId = req.params['messageId'] || '';
      if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
        res.status(400).json({ error: 'Valid channel and message IDs are required.' });
        return;
      }
      const pinned = Boolean(req.body?.pinned);
      try {
        await discordSetMessagePin(channelId, messageId, pinned, 'Pin toggle via admin panel');
        await updateBotDispatch(messageId, { pinned });
        await appendModAuditEntry({
          action: 'message_pin',
          targetId: messageId,
          targetName: cleanModText(req.body?.channelName, 64) || channelId,
          actorName: getActorName(req),
          reason: null,
          detail: pinned ? 'Pinned message in channel' : 'Unpinned message in channel',
        });
        res.json({ ok: true, pinned });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to toggle message pin.',
        });
      }
    },
  );

  app.delete(
    '/api/mod/bot/message/:channelId/:messageId',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      const messageId = req.params['messageId'] || '';
      if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
        res.status(400).json({ error: 'Valid channel and message IDs are required.' });
        return;
      }
      try {
        await discordDeleteChannelMessage(channelId, messageId, 'Deleted via admin panel');
        await removeBotDispatch(messageId);
        await appendModAuditEntry({
          action: 'message_delete',
          targetId: messageId,
          targetName: cleanModText(req.body?.channelName, 64) || channelId,
          actorName: getActorName(req),
          reason: null,
          detail: 'Deleted Discord message',
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to delete message.',
        });
      }
    },
  );

  app.post('/api/mod/bot/templates', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = cleanModText(req.body?.name, 64);
    if (!name) {
      res.status(400).json({ error: 'Template name is required.' });
      return;
    }
    const content = cleanMultilineModText(req.body?.content, 2000);
    const rawEmbed = (req.body?.embed && typeof req.body.embed === 'object'
      ? req.body.embed
      : {}) as Record<string, unknown>;

    const colorHex =
      typeof rawEmbed['colorHex'] === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawEmbed['colorHex'].trim())
        ? rawEmbed['colorHex'].trim()
        : '#171717';

    const fields = Array.isArray(rawEmbed['fields'])
      ? rawEmbed['fields']
          .slice(0, 10)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const f = item as Record<string, unknown>;
            const fName = cleanModText(f['name'], 256);
            const fVal = cleanMultilineModText(f['value'], 1024);
            if (!fName && !fVal) return null;
            return { name: fName, value: fVal, inline: Boolean(f['inline']) };
          })
          .filter((f): f is { name: string; value: string; inline: boolean } => Boolean(f))
      : [];

    const saved = await addBotTemplate({
      name,
      content,
      embed: {
        title: cleanModText(rawEmbed['title'], 256),
        description: cleanMultilineModText(rawEmbed['description'], 4000),
        url: sanitizeSafeHttpUrl(rawEmbed['url'], 500) ?? '',
        colorHex,
        authorName: cleanModText(rawEmbed['authorName'], 256),
        footerText: cleanModText(rawEmbed['footerText'], 2048),
        thumbnailUrl: sanitizeSafeHttpUrl(rawEmbed['thumbnailUrl'], 500) ?? '',
        imageUrl: sanitizeSafeHttpUrl(rawEmbed['imageUrl'], 500) ?? '',
        timestamp: Boolean(rawEmbed['timestamp']),
        fields,
      },
      createdBy: getActorName(req),
    });

    res.json({ ok: true, template: saved });
  });

  app.delete(
    '/api/mod/bot/templates/:templateId',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const templateId = cleanModText(req.params['templateId'], 64);
      if (!templateId) {
        res.status(400).json({ error: 'Template ID is required.' });
        return;
      }
      const removed = await removeBotTemplate(templateId);
      if (!removed) {
        res.status(404).json({ error: 'Template not found.' });
        return;
      }
      res.json({ ok: true });
    },
  );

  app.get('/api/mod/channel/:channelId/messages', requireAdminSession, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const channelId = req.params['channelId'] || '';
    if (!isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Invalid Discord channel ID.' });
      return;
    }
    const rawLimit = Number(req.query['limit']);
    const limit = Number.isFinite(rawLimit) ? Math.max(5, Math.min(50, Math.round(rawLimit))) : 25;
    try {
      const messages = await discordFetchChannelMessages(channelId, limit);
      res.json({ ok: true, messages });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to fetch channel messages.',
      });
    }
  });

  app.post(
    '/api/mod/channel/:channelId/purge',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord channel ID.' });
        return;
      }
      const count = Number(req.body?.count);
      if (!Number.isFinite(count) || count < 2 || count > 100) {
        res.status(400).json({ error: 'Purge count must be between 2 and 100 messages.' });
        return;
      }
      const channelName = cleanModText(req.body?.channelName, 64) || channelId;
      const reason = cleanModText(req.body?.reason, 280);
      try {
        const deletedCount = await discordPurgeChannelMessages(
          channelId,
          count,
          reason || `Bulk purge ${count} messages via web panel`,
        );
        await appendModAuditEntry({
          action: 'channel_purge',
          targetId: channelId,
          targetName: `#${channelName}`,
          actorName: getActorName(req),
          reason: reason || null,
          detail: `Purged ${deletedCount} recent messages`,
        });
        res.json({ ok: true, deletedCount });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Channel purge failed.',
        });
      }
    },
  );

  app.post(
    '/api/mod/channel/:channelId/lock',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord channel ID.' });
        return;
      }
      const locked = Boolean(req.body?.locked);
      const channelName = cleanModText(req.body?.channelName, 64) || channelId;
      const reason = cleanModText(req.body?.reason, 280);
      try {
        await discordSetChannelLock(
          channelId,
          locked,
          reason || (locked ? 'Channel locked via admin panel' : 'Channel unlocked via admin panel'),
        );
        await appendModAuditEntry({
          action: 'channel_lock',
          targetId: channelId,
          targetName: `#${channelName}`,
          actorName: getActorName(req),
          reason: reason || null,
          detail: locked ? 'Locked @everyone send permission' : 'Unlocked @everyone send permission',
        });
        res.json({ ok: true, locked });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to change channel lock state.',
        });
      }
    },
  );

  app.post(
    '/api/mod/channel/:channelId/topic',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord channel ID.' });
        return;
      }
      const topic = cleanModText(req.body?.topic, 1024);
      const channelName = cleanModText(req.body?.channelName, 64) || channelId;
      const reason = cleanModText(req.body?.reason, 280);
      try {
        await discordSetChannelTopic(
          channelId,
          topic,
          reason || 'Channel topic updated via admin panel',
        );
        await appendModAuditEntry({
          action: 'channel_topic',
          targetId: channelId,
          targetName: `#${channelName}`,
          actorName: getActorName(req),
          reason: reason || null,
          detail: topic ? `Topic -> ${topic.slice(0, 80)}` : 'Topic cleared',
        });
        res.json({ ok: true, topic });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to update channel topic.',
        });
      }
    },
  );

  app.post(
    '/api/mod/channel/:channelId/invite',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord channel ID.' });
        return;
      }
      const maxAge = Number.isFinite(Number(req.body?.maxAge)) ? Number(req.body.maxAge) : 86400;
      const maxUses = Number.isFinite(Number(req.body?.maxUses)) ? Number(req.body.maxUses) : 0;
      const channelName = cleanModText(req.body?.channelName, 64) || channelId;

      try {
        const invite = await discordCreateChannelInvite(
          channelId,
          maxAge,
          maxUses,
          'Created via admin panel',
        );
        await appendModAuditEntry({
          action: 'invite_create',
          targetId: channelId,
          targetName: `#${channelName}`,
          actorName: getActorName(req),
          reason: invite.url,
          detail: `Created invite (${maxUses === 0 ? 'unlimited' : `${maxUses} uses`})`,
        });
        res.json({ ok: true, invite });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to create Discord invite.',
        });
      }
    },
  );

  app.post(
    '/api/mod/voice-room/:channelId/disconnect',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord voice channel ID.' });
        return;
      }
      const reason = cleanModText(req.body?.reason, 280);
      const ownerId = await getGuildOwnerId();
      const targets = Array.from(activeVoiceSessions.values()).filter(
        (s) => s.channelId === channelId && s.userId !== ownerId,
      );

      if (targets.length === 0) {
        res.status(400).json({ error: 'No non-owner members currently in that voice room.' });
        return;
      }

      let disconnectedCount = 0;
      let lastError: string | null = null;
      for (const s of targets.slice(0, 30)) {
        try {
          await discordPatchMember(
            s.userId,
            { channel_id: null },
            reason || 'Voice room cleared via admin panel',
          );
          activeVoiceSessions.delete(s.userId);
          disconnectedCount += 1;
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Disconnect failed';
        }
      }

      if (disconnectedCount === 0 && lastError) {
        res.status(400).json({ error: lastError });
        return;
      }

      const chName =
        voiceChannelNames.get(channelId) || cleanModText(req.body?.channelName, 64) || channelId;
      await appendModAuditEntry({
        action: 'vc_room_disconnect',
        targetId: channelId,
        targetName: chName,
        actorName: getActorName(req),
        reason: reason || null,
        detail: `Disconnected ${disconnectedCount} member(s) from voice room`,
      });

      res.json({ ok: true, disconnectedCount });
    },
  );

  app.post(
    '/api/mod/bot/message/:channelId/:messageId/react',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      const messageId = req.params['messageId'] || '';
      const emoji = cleanModText(req.body?.emoji, 32);
      if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId) || !emoji) {
        res.status(400).json({ error: 'Channel ID, message ID, and emoji are required.' });
        return;
      }
      try {
        await discordAddMessageReaction(channelId, messageId, emoji);
        await appendModAuditEntry({
          action: 'bot_react',
          targetId: messageId,
          targetName: cleanModText(req.body?.channelName, 64) || channelId,
          actorName: getActorName(req),
          reason: emoji,
          detail: `Added bot reaction ${emoji}`,
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to react to message.',
        });
      }
    },
  );

  app.post(
    '/api/mod/bot/message/:channelId/:messageId/thread',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      const messageId = req.params['messageId'] || '';
      const name = cleanModText(req.body?.name, 100);
      if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId) || !name) {
        res.status(400).json({ error: 'Channel ID, message ID, and thread name are required.' });
        return;
      }
      try {
        const thread = await discordCreateMessageThread(
          channelId,
          messageId,
          name,
          'Thread started via admin panel',
        );
        await appendModAuditEntry({
          action: 'thread_create',
          targetId: thread.id,
          targetName: thread.name,
          actorName: getActorName(req),
          reason: null,
          detail: `Opened thread from message in #${cleanModText(req.body?.channelName, 64) || channelId}`,
        });
        res.json({ ok: true, thread });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to create thread.',
        });
      }
    },
  );

  app.post('/api/mod/bot/schedule', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const channelId = cleanModText(req.body?.channelId, 32);
    if (!isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Select a valid Discord text channel.' });
      return;
    }
    const content = cleanMultilineModText(req.body?.content, 2000);
    const embed = parseEmbedDraftStored(req.body?.embed);
    if (!content && !embed) {
      res.status(400).json({ error: 'Enter message text or embed content to schedule.' });
      return;
    }
    const nextRunMs = Date.parse(String(req.body?.nextRunAt ?? ''));
    if (!Number.isFinite(nextRunMs) || nextRunMs < Date.now() - 60_000) {
      res.status(400).json({ error: 'Pick a valid future schedule date and time.' });
      return;
    }
    const rawRec = req.body?.recurrence;
    const recurrence: ScheduledDispatchRecurrence =
      rawRec === '6h' || rawRec === '12h' || rawRec === '24h' || rawRec === '7d'
        ? rawRec
        : 'once';
    const reactions: string[] = Array.isArray(req.body?.reactions)
      ? req.body.reactions.map((r: unknown) => cleanModText(r, 32)).filter(Boolean).slice(0, 6)
      : [];
    const channels = await discordFetchGuildTextChannels();
    const chName =
      channels.find((c) => c.id === channelId)?.name ||
      cleanModText(req.body?.channelName, 64) ||
      channelId;

    const actorName = getActorName(req);
    const entry = await addScheduledDispatch({
      channelId,
      channelName: chName,
      content,
      embed,
      reactions,
      recurrence,
      nextRunAt: new Date(nextRunMs).toISOString(),
      createdBy: actorName,
    });

    await appendModAuditEntry({
      action: 'bot_schedule',
      targetId: channelId,
      targetName: `#${chName}`,
      actorName,
      reason: cleanModText(embed?.title || content, 100) || null,
      detail: `Scheduled bot dispatch (${recurrence})`,
    });

    res.json({ ok: true, scheduled: entry });
  });

  app.post(
    '/api/mod/bot/schedule/:id/run',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const hit = getScheduledDispatches().find((s) => s.id === id);
      if (!hit) {
        res.status(404).json({ error: 'Scheduled dispatch not found.' });
        return;
      }
      try {
        await executeScheduledDispatch(hit, getActorName(req));
        await appendModAuditEntry({
          action: 'bot_schedule',
          targetId: hit.channelId,
          targetName: `#${hit.channelName}`,
          actorName: getActorName(req),
          reason: cleanModText(hit.embed?.title || hit.content, 100) || null,
          detail: 'Triggered scheduled dispatch immediately',
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to run scheduled dispatch.',
        });
      }
    },
  );

  app.delete(
    '/api/mod/bot/schedule/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const removed = await removeScheduledDispatch(id);
      if (!removed) {
        res.status(404).json({ error: 'Scheduled dispatch not found.' });
        return;
      }
      res.json({ ok: true });
    },
  );

  app.post('/api/mod/bot/nickname', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const nick = cleanModText(req.body?.nick, 32);
    try {
      const updated = await discordSetBotNickname(nick, 'Bot nickname updated via admin panel');
      await appendModAuditEntry({
        action: 'bot_nick',
        targetId: 'bot',
        targetName: updated || 'Default Bot Name',
        actorName: getActorName(req),
        reason: null,
        detail: updated ? `Bot nickname -> ${updated}` : 'Reset bot server nickname',
      });
      res.json({ ok: true, nick: updated });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update bot nickname.',
      });
    }
  });

  app.post('/api/mod/bot/welcome', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const channelId = cleanModText(req.body?.channelId, 32);
    const enabled = Boolean(req.body?.enabled);
    if (enabled && !isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Select a valid welcome text channel.' });
      return;
    }
    const channels = await discordFetchGuildTextChannels();
    const chName = channels.find((c) => c.id === channelId)?.name || '';
    const autoRoleId = cleanModText(req.body?.autoRoleId, 32);
    const actorName = getActorName(req);

    const saved = await setWelcomeConfig({
      enabled,
      channelId,
      channelName: chName,
      title: cleanModText(req.body?.title, 256) || 'Welcome to the Family',
      message: cleanMultilineModText(req.body?.message, 1500),
      colorHex:
        typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
          ? req.body.colorHex.trim()
          : '#B45309',
      autoRoleId: isValidDiscordSnowflake(autoRoleId) ? autoRoleId : null,
      updatedBy: actorName,
    });

    await appendModAuditEntry({
      action: 'bot_welcome_config',
      targetId: saved.channelId || 'welcome',
      targetName: saved.channelName ? `#${saved.channelName}` : 'Welcome Automation',
      actorName,
      reason: null,
      detail: saved.enabled ? 'Enabled automated welcome & auto-role' : 'Disabled automated welcome',
    });

    res.json({ ok: true, welcomeConfig: saved });
  });

  app.post('/api/mod/bot/responders', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const trigger = cleanModText(req.body?.trigger, 80);
    const replyText = cleanMultilineModText(req.body?.replyText, 1500);
    if (!trigger || !replyText) {
      res.status(400).json({ error: 'Trigger phrase and reply message are required.' });
      return;
    }
    const rawMode = req.body?.matchMode;
    const matchMode: BotAutoResponderMatchMode =
      rawMode === 'exact' || rawMode === 'contains' ? rawMode : 'startsWith';
    const rawChannelId = cleanModText(req.body?.channelId, 32);
    const channelId = isValidDiscordSnowflake(rawChannelId) ? rawChannelId : null;
    const channels = channelId ? await discordFetchGuildTextChannels() : [];
    const channelName = channelId
      ? channels.find((c) => c.id === channelId)?.name || cleanModText(req.body?.channelName, 64) || channelId
      : null;
    const replyAsEmbed = Boolean(req.body?.replyAsEmbed);
    const embedTitle = cleanModText(req.body?.embedTitle, 120) || trigger;
    const colorHex =
      typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
        ? req.body.colorHex.trim()
        : '#B45309';
    const reactionEmoji = cleanModText(req.body?.reactionEmoji, 32) || null;
    const rawCd = Number(req.body?.cooldownSeconds);
    const cooldownSeconds = Number.isFinite(rawCd) ? Math.max(5, Math.min(3600, Math.round(rawCd))) : 30;
    const actorName = getActorName(req);

    const rule = await addBotAutoResponder({
      trigger,
      matchMode,
      channelId,
      channelName,
      replyText,
      replyAsEmbed,
      embedTitle,
      colorHex,
      reactionEmoji,
      cooldownSeconds,
      enabled: true,
      createdBy: actorName,
    });

    await appendModAuditEntry({
      action: 'bot_responder',
      targetId: rule.id,
      targetName: trigger,
      actorName,
      reason: channelName ? `#${channelName}` : 'All Channels',
      detail: `Created auto-responder (${matchMode})`,
    });

    res.json({ ok: true, rule });
  });

  app.post(
    '/api/mod/bot/responders/scan',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      try {
        const result = await scanAndExecuteAutoResponders(getActorName(req));
        res.json({ ok: true, ...result });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Auto-responder scan failed.',
        });
      }
    },
  );

  app.post(
    '/api/mod/bot/responders/:id/toggle',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const updated = await toggleBotAutoResponder(id);
      if (!updated) {
        res.status(404).json({ error: 'Auto-responder rule not found.' });
        return;
      }
      res.json({ ok: true, rule: updated });
    },
  );

  app.delete(
    '/api/mod/bot/responders/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const removed = await removeBotAutoResponder(id);
      if (!removed) {
        res.status(404).json({ error: 'Auto-responder rule not found.' });
        return;
      }
      res.json({ ok: true });
    },
  );

  app.post('/api/mod/bot/reaction-roles', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const channelId = cleanModText(req.body?.channelId, 32);
    if (!isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Select a valid Discord text channel.' });
      return;
    }
    const title = cleanModText(req.body?.title, 200) || 'Self-Assignable Roles';
    const description = cleanMultilineModText(req.body?.description, 1500);
    const colorHex =
      typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
        ? req.body.colorHex.trim()
        : '#B45309';
    const syncRemovals = Boolean(req.body?.syncRemovals);

    const rawMappings: unknown[] = Array.isArray(req.body?.mappings) ? req.body.mappings : [];
    const guildRoles = await discordFetchGuildRoles();
    const roleNameById = new Map(guildRoles.map((r) => [r.id, r.name]));
    const mappings: Array<{ emoji: string; roleId: string; roleName: string; label: string }> =
      rawMappings
        .slice(0, 6)
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const m = item as Record<string, unknown>;
          const emoji = cleanModText(m['emoji'], 32);
          const roleId = cleanModText(m['roleId'], 32);
          if (!emoji || !isValidDiscordSnowflake(roleId)) return null;
          const roleName = roleNameById.get(roleId) || cleanModText(m['roleName'], 64) || roleId;
          const label = cleanModText(m['label'], 80) || roleName;
          return { emoji, roleId, roleName, label };
        })
        .filter(
          (m): m is { emoji: string; roleId: string; roleName: string; label: string } => Boolean(m),
        );

    if (mappings.length === 0) {
      res.status(400).json({ error: 'Add at least one emoji-to-role mapping.' });
      return;
    }

    const channels = await discordFetchGuildTextChannels();
    const chName =
      channels.find((c) => c.id === channelId)?.name ||
      cleanModText(req.body?.channelName, 64) ||
      channelId;

    const lines = mappings.map((m) => `${m.emoji}  —  **${m.label}** (<@&${m.roleId}>)`).join('\n');
    const embedDesc = description ? `${description}\n\n${lines}` : lines;
    const colorNum = Number.parseInt(colorHex.slice(1), 16);

    try {
      const sent = await discordSendChannelMessage(channelId, {
        embed: {
          title,
          description: embedDesc,
          color: Number.isFinite(colorNum) ? colorNum : 0xb45309,
          footerText: 'React below to claim or toggle your role',
          timestamp: true,
        },
        suppressMentions: true,
      });

      for (const m of mappings) {
        try {
          await discordAddMessageReaction(channelId, sent.id, m.emoji);
        } catch {
          // Non-fatal if an emoji format fails
        }
      }

      const actorName = getActorName(req);
      const panel = await addReactionRolePanel({
        channelId,
        channelName: chName,
        messageId: sent.id,
        title,
        description,
        colorHex,
        syncRemovals,
        enabled: true,
        mappings,
        createdBy: actorName,
      });

      await appendModAuditEntry({
        action: 'bot_reaction_role',
        targetId: sent.id,
        targetName: `#${chName}`,
        actorName,
        reason: title,
        detail: `Published reaction role panel with ${mappings.length} role(s)`,
      });

      res.json({ ok: true, panel });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to publish reaction role panel.',
      });
    }
  });

  app.post(
    '/api/mod/bot/reaction-roles/sync',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      try {
        const result = await syncReactionRolePanels(getActorName(req));
        res.json({ ok: true, ...result });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Reaction role sync failed.',
        });
      }
    },
  );

  app.post(
    '/api/mod/bot/reaction-roles/:id/toggle',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const updated = await toggleReactionRolePanel(id);
      if (!updated) {
        res.status(404).json({ error: 'Reaction role panel not found.' });
        return;
      }
      res.json({ ok: true, panel: updated });
    },
  );

  app.delete(
    '/api/mod/bot/reaction-roles/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const removed = await removeReactionRolePanel(id);
      if (!removed) {
        res.status(404).json({ error: 'Reaction role panel not found.' });
        return;
      }
      res.json({ ok: true });
    },
  );

  app.post('/api/mod/bot/sticky', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const channelId = cleanModText(req.body?.channelId, 32);
    if (!isValidDiscordSnowflake(channelId)) {
      res.status(400).json({ error: 'Select a valid Discord text channel.' });
      return;
    }
    const title = cleanModText(req.body?.title, 200) || 'Pinned Channel Notice';
    const content = cleanMultilineModText(req.body?.content, 1800);
    if (!content) {
      res.status(400).json({ error: 'Enter sticky notice message content.' });
      return;
    }
    const colorHex =
      typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
        ? req.body.colorHex.trim()
        : '#B45309';
    const rawBetween = Number(req.body?.minMessagesBetween);
    const minMessagesBetween = Number.isFinite(rawBetween)
      ? Math.max(2, Math.min(25, Math.round(rawBetween)))
      : 4;

    const existing = getStickyMessages().find((s) => s.channelId === channelId);
    if (existing?.lastMessageId) {
      try {
        await discordDeleteChannelMessage(
          channelId,
          existing.lastMessageId,
          'Replaced channel sticky notice',
        );
      } catch {
        // Ignore missing message
      }
    }

    const channels = await discordFetchGuildTextChannels();
    const chName =
      channels.find((c) => c.id === channelId)?.name ||
      cleanModText(req.body?.channelName, 64) ||
      channelId;
    const roster = await readRoster();

    try {
      const newMsgId = await postStickyEmbedMessage(channelId, roster.guildName || 'Discord', {
        title,
        content,
        colorHex,
      });
      const actorName = getActorName(req);
      const sticky = await addOrReplaceStickyMessage({
        channelId,
        channelName: chName,
        title,
        content,
        colorHex,
        minMessagesBetween,
        lastMessageId: newMsgId,
        enabled: true,
        createdBy: actorName,
      });
      await appendModAuditEntry({
        action: 'bot_sticky',
        targetId: channelId,
        targetName: `#${chName}`,
        actorName,
        reason: title,
        detail: `Set channel sticky notice (every ${minMessagesBetween} msgs)`,
      });
      res.json({ ok: true, sticky });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to post sticky notice.',
      });
    }
  });

  app.post('/api/mod/bot/sticky/run', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const forceId = cleanModText(req.body?.forceId, 64) || undefined;
    try {
      const result = await scanAndRefreshStickyMessages({
        forceId,
        actorOverride: getActorName(req),
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Sticky refresh failed.',
      });
    }
  });

  app.post(
    '/api/mod/bot/sticky/:id/toggle',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const updated = await toggleStickyMessage(id);
      if (!updated) {
        res.status(404).json({ error: 'Sticky rule not found.' });
        return;
      }
      res.json({ ok: true, sticky: updated });
    },
  );

  app.delete(
    '/api/mod/bot/sticky/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const removed = await removeStickyMessage(id);
      if (!removed) {
        res.status(404).json({ error: 'Sticky rule not found.' });
        return;
      }
      if (removed.lastMessageId) {
        try {
          await discordDeleteChannelMessage(
            removed.channelId,
            removed.lastMessageId,
            'Removed sticky notice rule',
          );
        } catch {
          // Non-fatal
        }
      }
      res.json({ ok: true });
    },
  );

  app.post(
    '/api/mod/bot/welcome/test',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const cfg = getWelcomeConfig();
      const channelId = cleanModText(req.body?.channelId, 32) || cfg.channelId;
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Select a welcome channel first.' });
        return;
      }
      const roster = await readRoster();
      const actorName = getActorName(req);
      const session = (req as express.Request & { adminSession?: ReturnType<typeof getSession> })
        .adminSession;
      const mention =
        session?.user.authMethod === 'discord_oauth' && isValidDiscordSnowflake(session.user.id)
          ? `<@${session.user.id}>`
          : `@${actorName}`;
      const title = cleanModText(req.body?.title, 256) || cfg.title || 'Welcome to the Family';
      const rawMsg =
        cleanMultilineModText(req.body?.message, 1500) ||
        cfg.message ||
        'Welcome {user} to **{server}**.';
      const formattedBody = rawMsg
        .replace(/\{user\}/g, mention)
        .replace(/\{server\}/g, roster.guildName);
      const colorHex =
        typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
          ? req.body.colorHex.trim()
          : cfg.colorHex;
      const colorNum = /^#[0-9a-fA-F]{6}$/.test(colorHex)
        ? Number.parseInt(colorHex.slice(1), 16)
        : 0xb45309;

      try {
        const sent = await discordSendChannelMessage(channelId, {
          embed: {
            title,
            description: formattedBody,
            color: colorNum,
            footerText: `${roster.guildName} · Welcome Test`,
            timestamp: true,
          },
        });
        res.json({ ok: true, messageId: sent.id });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to send test welcome.',
        });
      }
    },
  );

  app.post('/api/mod/channel', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = cleanModText(req.body?.name, 80);
    const type = req.body?.type === 2 ? 2 : 0;
    const topic = cleanModText(req.body?.topic, 1024);
    const slowmode = Number.isFinite(Number(req.body?.rateLimitPerUser))
      ? Number(req.body.rateLimitPerUser)
      : 0;
    if (!name) {
      res.status(400).json({ error: 'Channel name is required.' });
      return;
    }
    try {
      const ch = await discordCreateGuildChannel(name, type, {
        topic: topic || undefined,
        rateLimitPerUser: slowmode,
        reason: 'Created via admin panel',
      });
      await appendModAuditEntry({
        action: 'channel_create',
        targetId: ch.id,
        targetName: type === 2 ? ch.name : `#${ch.name}`,
        actorName: getActorName(req),
        reason: topic || null,
        detail: `Created ${type === 2 ? 'voice' : 'text'} channel`,
      });
      res.json({ ok: true, channel: ch });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to create channel.',
      });
    }
  });

  app.delete(
    '/api/mod/channel/:channelId',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const channelId = req.params['channelId'] || '';
      if (!isValidDiscordSnowflake(channelId)) {
        res.status(400).json({ error: 'Invalid Discord channel ID.' });
        return;
      }
      const chName = cleanModText(req.body?.channelName, 64) || channelId;
      try {
        await discordDeleteChannel(channelId, 'Deleted via admin panel');
        await appendModAuditEntry({
          action: 'channel_delete',
          targetId: channelId,
          targetName: `#${chName}`,
          actorName: getActorName(req),
          reason: null,
          detail: 'Deleted Discord channel',
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to delete channel.',
        });
      }
    },
  );

  app.post('/api/mod/role', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = cleanModText(req.body?.name, 64);
    const colorHex =
      typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
        ? req.body.colorHex.trim()
        : '#171717';
    const hoist = Boolean(req.body?.hoist);
    const mentionable = Boolean(req.body?.mentionable);
    if (!name) {
      res.status(400).json({ error: 'Role name is required.' });
      return;
    }
    try {
      const role = await discordCreateGuildRole(
        name,
        colorHex,
        hoist,
        mentionable,
        'Created via admin panel',
      );
      await appendModAuditEntry({
        action: 'role_create',
        targetId: role.id,
        targetName: role.name,
        actorName: getActorName(req),
        reason: null,
        detail: `Created role (${colorHex})`,
      });
      res.json({ ok: true, role });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to create role.',
      });
    }
  });

  app.patch('/api/mod/role/:roleId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const roleId = req.params['roleId'] || '';
    if (!isValidDiscordSnowflake(roleId)) {
      res.status(400).json({ error: 'Invalid Discord role ID.' });
      return;
    }
    const name = req.body?.name !== undefined ? cleanModText(req.body.name, 64) : undefined;
    const colorHex =
      typeof req.body?.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.colorHex.trim())
        ? req.body.colorHex.trim()
        : undefined;
    if (name !== undefined && !name) {
      res.status(400).json({ error: 'Role name cannot be empty.' });
      return;
    }
    try {
      const role = await discordUpdateGuildRole(
        roleId,
        { name, colorHex },
        'Updated via admin panel',
      );
      await appendModAuditEntry({
        action: 'role_update',
        targetId: role.id,
        targetName: role.name,
        actorName: getActorName(req),
        reason: null,
        detail: `Updated role${colorHex ? ` (${colorHex})` : ''}`,
      });
      res.json({ ok: true, role });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update role.',
      });
    }
  });

  app.delete('/api/mod/role/:roleId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const roleId = req.params['roleId'] || '';
    if (!isValidDiscordSnowflake(roleId)) {
      res.status(400).json({ error: 'Invalid Discord role ID.' });
      return;
    }
    const roleName = cleanModText(req.body?.roleName, 64) || roleId;
    try {
      await discordDeleteGuildRole(roleId, 'Deleted via admin panel');
      await appendModAuditEntry({
        action: 'role_delete',
        targetId: roleId,
        targetName: roleName,
        actorName: getActorName(req),
        reason: null,
        detail: 'Deleted Discord role',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to delete role.',
      });
    }
  });

  app.delete('/api/mod/invite/:code', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const code = req.params['code'] || '';
    if (!/^[a-zA-Z0-9-]{2,32}$/.test(code)) {
      res.status(400).json({ error: 'Invalid Discord invite code.' });
      return;
    }
    try {
      await discordDeleteInvite(code, 'Revoked via admin panel');
      await appendModAuditEntry({
        action: 'invite_revoke',
        targetId: code,
        targetName: `discord.gg/${code}`,
        actorName: getActorName(req),
        reason: null,
        detail: 'Revoked active server invite',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to revoke invite.',
      });
    }
  });

  app.post('/api/mod/event', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = cleanModText(req.body?.name, 100);
    const description = cleanMultilineModText(req.body?.description, 1000);
    const scheduledStartTime = String(req.body?.scheduledStartTime ?? '');
    const scheduledEndTime = req.body?.scheduledEndTime ? String(req.body.scheduledEndTime) : undefined;
    const channelId = cleanModText(req.body?.channelId, 32);
    const location = cleanModText(req.body?.location, 100);
    try {
      const ev = await discordCreateScheduledEvent({
        name,
        description,
        scheduledStartTime,
        scheduledEndTime,
        channelId: isValidDiscordSnowflake(channelId) ? channelId : null,
        location: location || null,
        reason: 'Scheduled via admin panel',
      });
      await appendModAuditEntry({
        action: 'event_create',
        targetId: ev.id,
        targetName: ev.name,
        actorName: getActorName(req),
        reason: null,
        detail: `Scheduled server event for ${ev.scheduledStartTime.slice(0, 16)}`,
      });
      res.json({ ok: true, event: ev });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to create scheduled event.',
      });
    }
  });

  app.delete('/api/mod/event/:eventId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const eventId = req.params['eventId'] || '';
    if (!isValidDiscordSnowflake(eventId)) {
      res.status(400).json({ error: 'Invalid Discord event ID.' });
      return;
    }
    const eventName = cleanModText(req.body?.eventName, 100) || eventId;
    try {
      await discordDeleteScheduledEvent(eventId, 'Cancelled via admin panel');
      await appendModAuditEntry({
        action: 'event_delete',
        targetId: eventId,
        targetName: eventName,
        actorName: getActorName(req),
        reason: null,
        detail: 'Cancelled Discord scheduled event',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to cancel scheduled event.',
      });
    }
  });

  app.get('/api/mod/discord-audit-log', requireAdminSession, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const entries = await discordFetchNativeAuditLogs(30);
      res.json({ ok: true, entries });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to load Discord audit log.',
      });
    }
  });

  app.post('/api/mod/guild/profile', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = req.body?.name !== undefined ? cleanModText(req.body.name, 100) : undefined;
    const verificationLevel =
      typeof req.body?.verificationLevel === 'number' ? req.body.verificationLevel : undefined;
    const defaultMessageNotifications =
      typeof req.body?.defaultMessageNotifications === 'number'
        ? req.body.defaultMessageNotifications
        : undefined;
    const explicitContentFilter =
      typeof req.body?.explicitContentFilter === 'number'
        ? req.body.explicitContentFilter
        : undefined;
    try {
      const updated = await discordUpdateGuildGovernance(
        { name, verificationLevel, defaultMessageNotifications, explicitContentFilter },
        'Server governance updated via admin panel',
      );
      if (updated.name) {
        const roster = await readRoster();
        roster.guildName = updated.name;
        await writeRoster(roster);
      }
      await appendModAuditEntry({
        action: 'guild_update',
        targetId: 'guild',
        targetName: updated.name,
        actorName: getActorName(req),
        reason: null,
        detail: `Verification L${updated.verificationLevel} · Content L${updated.explicitContentFilter}`,
      });
      res.json({ ok: true, guildGovernance: updated });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update Discord server settings.',
      });
    }
  });

  app.post('/api/mod/raid-lockdown', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const locked = Boolean(req.body?.locked);
    const reason =
      cleanModText(req.body?.reason, 280) ||
      (locked ? 'Emergency raid lockdown activated via admin panel' : 'Server lockdown lifted');
    try {
      const channels = await discordFetchGuildTextChannels();
      if (channels.length === 0) {
        res.status(400).json({ error: 'No text channels available to update.' });
        return;
      }
      const targets = channels.filter((c) => c.locked !== locked).slice(0, 25);
      let updatedCount = 0;
      for (const ch of targets) {
        try {
          await discordSetChannelLock(ch.id, locked, reason);
          updatedCount += 1;
        } catch {
          // Continue updating remaining channels
        }
      }
      await appendModAuditEntry({
        action: 'raid_lockdown',
        targetId: 'guild',
        targetName: `${updatedCount} channels`,
        actorName: getActorName(req),
        reason,
        detail: locked ? 'Activated emergency server lockdown' : 'Restored text channel access',
      });
      res.json({ ok: true, locked, updatedCount });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to toggle emergency lockdown.',
      });
    }
  });

  app.post('/api/mod/automod', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = cleanModText(req.body?.name, 100);
    const mode = req.body?.mode === 'mention_spam' ? 'mention_spam' : 'keyword';
    const rawKeywords = Array.isArray(req.body?.keywords)
      ? req.body.keywords.map((k: unknown) => cleanModText(k, 60)).filter(Boolean)
      : typeof req.body?.keywordsText === 'string'
        ? req.body.keywordsText
            .split(/[\n,]+/)
            .map((k: string) => cleanModText(k, 60))
            .filter(Boolean)
        : [];
    const mentionLimit = Number.isFinite(Number(req.body?.mentionLimit))
      ? Number(req.body.mentionLimit)
      : 6;
    const timeoutSeconds = Number.isFinite(Number(req.body?.timeoutSeconds))
      ? Number(req.body.timeoutSeconds)
      : 0;
    const alertChannelId = cleanModText(req.body?.alertChannelId, 32);

    try {
      const rule = await discordCreateAutoModRule({
        name,
        mode,
        keywords: rawKeywords,
        mentionLimit,
        timeoutSeconds,
        alertChannelId: isValidDiscordSnowflake(alertChannelId) ? alertChannelId : null,
        reason: 'Created AutoMod shield via admin panel',
      });
      await appendModAuditEntry({
        action: 'automod_rule',
        targetId: rule.id,
        targetName: rule.name,
        actorName: getActorName(req),
        reason: null,
        detail:
          mode === 'mention_spam'
            ? `Created Mention Spam AutoMod (limit ${mentionLimit})`
            : `Created Keyword AutoMod (${rawKeywords.length} phrases)`,
      });
      res.json({ ok: true, rule });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to create Discord AutoMod rule.',
      });
    }
  });

  app.post(
    '/api/mod/automod/:ruleId/toggle',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const ruleId = req.params['ruleId'] || '';
      const enabled = Boolean(req.body?.enabled);
      try {
        await discordToggleAutoModRule(ruleId, enabled, 'Toggled AutoMod rule via admin panel');
        await appendModAuditEntry({
          action: 'automod_rule',
          targetId: ruleId,
          targetName: cleanModText(req.body?.name, 100) || ruleId,
          actorName: getActorName(req),
          reason: null,
          detail: enabled ? 'Enabled AutoMod rule' : 'Paused AutoMod rule',
        });
        res.json({ ok: true, enabled });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to toggle AutoMod rule.',
        });
      }
    },
  );

  app.delete('/api/mod/automod/:ruleId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const ruleId = req.params['ruleId'] || '';
    try {
      await discordDeleteAutoModRule(ruleId, 'Deleted AutoMod rule via admin panel');
      await appendModAuditEntry({
        action: 'automod_rule',
        targetId: ruleId,
        targetName: cleanModText(req.body?.name, 100) || ruleId,
        actorName: getActorName(req),
        reason: null,
        detail: 'Deleted AutoMod rule',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to delete AutoMod rule.',
      });
    }
  });

  app.post('/api/mod/emoji', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const name = cleanModText(req.body?.name, 32);
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    try {
      const emoji = await discordCreateGuildEmoji({
        name,
        imageUrl,
        reason: 'Uploaded server emoji via admin panel',
      });
      await appendModAuditEntry({
        action: 'emoji_manage',
        targetId: emoji.id,
        targetName: `:${emoji.name}:`,
        actorName: getActorName(req),
        reason: null,
        detail: 'Uploaded custom guild emoji',
      });
      res.json({ ok: true, emoji });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to upload custom emoji.',
      });
    }
  });

  app.delete('/api/mod/emoji/:emojiId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const emojiId = req.params['emojiId'] || '';
    const emojiName = cleanModText(req.body?.name, 32) || emojiId;
    try {
      await discordDeleteGuildEmoji(emojiId, 'Deleted custom emoji via admin panel');
      await appendModAuditEntry({
        action: 'emoji_manage',
        targetId: emojiId,
        targetName: `:${emojiName}:`,
        actorName: getActorName(req),
        reason: null,
        detail: 'Removed custom guild emoji',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to delete custom emoji.',
      });
    }
  });

  app.post('/api/mod/webhook', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const channelId = cleanModText(req.body?.channelId, 32);
    const name = cleanModText(req.body?.name, 80);
    if (!isValidDiscordSnowflake(channelId) || !name) {
      res.status(400).json({ error: 'Valid channel and webhook name are required.' });
      return;
    }
    try {
      const channels = await discordFetchGuildTextChannels();
      const chName = channels.find((c) => c.id === channelId)?.name || channelId;
      const webhook = await discordCreateChannelWebhook(
        channelId,
        name,
        'Created channel webhook via admin panel',
      );
      webhook.channelName = chName;
      await appendModAuditEntry({
        action: 'webhook_manage',
        targetId: webhook.id,
        targetName: webhook.name,
        actorName: getActorName(req),
        reason: `#${chName}`,
        detail: `Created incoming webhook in #${chName}`,
      });
      res.json({ ok: true, webhook });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to create webhook.',
      });
    }
  });

  app.post(
    '/api/mod/webhook/:webhookId/test',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const webhookId = req.params['webhookId'] || '';
      const content = cleanMultilineModText(req.body?.content, 1800);
      const webhookName = cleanModText(req.body?.name, 80);
      try {
        await discordExecuteGuildWebhookTest(
          webhookId,
          content || 'MafiaRegistry webhook signal verified.',
          webhookName || undefined,
        );
        await appendModAuditEntry({
          action: 'webhook_manage',
          targetId: webhookId,
          targetName: webhookName || webhookId,
          actorName: getActorName(req),
          reason: null,
          detail: 'Sent test dispatch through webhook',
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to dispatch test webhook message.',
        });
      }
    },
  );

  app.delete('/api/mod/webhook/:webhookId', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const webhookId = req.params['webhookId'] || '';
    const webhookName = cleanModText(req.body?.name, 80) || webhookId;
    try {
      await discordDeleteGuildWebhook(webhookId, 'Deleted webhook via admin panel');
      await appendModAuditEntry({
        action: 'webhook_manage',
        targetId: webhookId,
        targetName: webhookName,
        actorName: getActorName(req),
        reason: null,
        detail: 'Deleted channel webhook',
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to delete webhook.',
      });
    }
  });

  app.get('/api/mod/prune-preview', requireAdminSession, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawDays = Number(req.query['days']);
    const days = Number.isFinite(rawDays) ? Math.max(1, Math.min(30, Math.round(rawDays))) : 30;
    try {
      const count = await discordPreviewGuildPrune(days);
      res.json({ ok: true, days, count });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to preview inactive member prune.',
      });
    }
  });

  app.post('/api/mod/prune', requireAllowedOrigin, requireAdminSession, async (req, res) => {
    const rawDays = Number(req.body?.days);
    const days = Number.isFinite(rawDays) ? Math.max(1, Math.min(30, Math.round(rawDays))) : 30;
    const reason = cleanModText(req.body?.reason, 280);
    try {
      const pruned = await discordExecuteGuildPrune(
        days,
        reason || `Pruned ${days}+ day inactive members via admin panel`,
      );
      await appendModAuditEntry({
        action: 'prune_members',
        targetId: `${days}d`,
        targetName: `${pruned} members`,
        actorName: getActorName(req),
        reason: reason || null,
        detail: `Executed ${days}-day inactivity prune (${pruned} removed)`,
      });
      res.json({ ok: true, pruned, days });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to execute member prune.',
      });
    }
  });

  app.post(
    '/api/mod/member/:userId/temp-role',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const userId = req.params['userId'] || '';
      const roleId = cleanModText(req.body?.roleId, 32);
      const rawHours = Number(req.body?.hours);
      if (!isValidDiscordSnowflake(userId) || !isValidDiscordSnowflake(roleId)) {
        res.status(400).json({ error: 'Valid Discord user ID and role ID are required.' });
        return;
      }
      if (!Number.isFinite(rawHours) || rawHours < 1 || rawHours > 720) {
        res.status(400).json({ error: 'Duration must be between 1 and 720 hours.' });
        return;
      }
      const hours = Math.round(rawHours);
      const roles = await discordFetchGuildRoles();
      const matchedRole = roles.find((r) => r.id === roleId);
      if (!matchedRole) {
        res.status(400).json({ error: 'Selected role not found or is managed by an integration.' });
        return;
      }
      const actorName = getActorName(req);
      const targetName = await resolveMemberDisplayName(userId);
      try {
        await discordSetMemberRole(
          userId,
          roleId,
          true,
          `Temporary role (${hours}h) assigned via admin panel`,
        );
        const expiresAt = new Date(Date.now() + hours * 3_600_000).toISOString();
        const assignment = await addTempRoleAssignment({
          userId,
          displayName: targetName,
          roleId,
          roleName: matchedRole.name,
          assignedBy: actorName,
          expiresAt,
        });
        await appendModAuditEntry({
          action: 'temp_role',
          targetId: userId,
          targetName,
          actorName,
          reason: `${hours}h`,
          detail: `Assigned timed role ${matchedRole.name} for ${hours}h`,
        });
        res.json({ ok: true, tempRole: assignment });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to assign temporary role.',
        });
      }
    },
  );

  app.delete(
    '/api/mod/temp-role/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const id = cleanModText(req.params['id'], 64);
      const existing = getTempRoles().find((t) => t.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Temporary role assignment not found.' });
        return;
      }
      try {
        await discordSetMemberRole(
          existing.userId,
          existing.roleId,
          false,
          'Temporary role revoked early via admin panel',
        );
      } catch {
        // Still clean up local ledger if role was already removed manually
      }
      await removeTempRoleAssignment(id);
      await appendModAuditEntry({
        action: 'temp_role',
        targetId: existing.userId,
        targetName: existing.displayName,
        actorName: getActorName(req),
        reason: null,
        detail: `Revoked temporary role: ${existing.roleName}`,
      });
      res.json({ ok: true });
    },
  );

  // Discord-server-gated Community Hall routes (salutes, guestbook tributes, community ballots)
  const communityRateHits = new Map<string, number>();

  app.get('/api/community/hall', requireDiscordServerMember, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPublicCommunityHall());
  });

  app.post(
    '/api/community/salute',
    requireAllowedOrigin,
    requireDiscordServerMember,
    async (req, res) => {
      const targetMemberId = cleanModText(req.body?.targetMemberId, 32);
      if (!isValidDiscordSnowflake(targetMemberId)) {
        res.status(400).json({ error: 'Invalid member ID.' });
        return;
      }
      const hallUser = getHallSession(req)?.user;
      const rateKey = `salute:${hallUser?.id ?? getClientRateKey(req)}:${targetMemberId}`;
      const lastHit = communityRateHits.get(rateKey) ?? 0;
      if (Date.now() - lastHit < 4_000) {
        res.status(429).json({ error: 'Please wait a moment before saluting this member again.' });
        return;
      }
      communityRateHits.set(rateKey, Date.now());
      const count = await addMemberSalute(targetMemberId);
      res.json({ ok: true, targetMemberId, count });
    },
  );

  app.post(
    '/api/community/tribute',
    requireAllowedOrigin,
    requireDiscordServerMember,
    async (req, res) => {
      const hallUser = getHallSession(req)?.user;
      const rateKey = `tribute:${hallUser?.id ?? getClientRateKey(req)}`;
      const lastHit = communityRateHits.get(rateKey) ?? 0;
      if (Date.now() - lastHit < 10_000) {
        res.status(429).json({ error: 'Please wait a few seconds before posting another note.' });
        return;
      }
      const rawAuthor = cleanModText(req.body?.authorName, 40);
      const authorName = rawAuthor || hallUser?.displayName || hallUser?.username || '';
      const message = cleanModText(req.body?.message, 260);
      const targetMemberIdRaw = cleanModText(req.body?.targetMemberId, 32);
      const targetMemberId = isValidDiscordSnowflake(targetMemberIdRaw) ? targetMemberIdRaw : null;
      const roster = await readRoster();
      const matchedMember = targetMemberId
        ? roster.members.find((m) => m.id === targetMemberId) ?? null
        : null;

      try {
        const entry = await addCommunityTribute({
          authorName,
          message,
          targetMemberId: matchedMember?.id ?? targetMemberId,
          targetMemberName: matchedMember?.displayName ?? null,
        });
        communityRateHits.set(rateKey, Date.now());
        res.json({ ok: true, entry });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to post note.' });
      }
    },
  );

  app.post(
    '/api/community/poll/vote',
    requireAllowedOrigin,
    requireDiscordServerMember,
    async (req, res) => {
      const pollId = cleanModText(req.body?.pollId, 64);
      const optionId = cleanModText(req.body?.optionId, 64);
      const hallUser = getHallSession(req)?.user;
      const voterKey = hallUser?.id ? `uid:${hallUser.id}` : `ip:${getClientRateKey(req)}`;
      try {
        const poll = await castCommunityPollVote({ pollId, optionId, voterKey });
        res.json({ ok: true, poll });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Vote failed.' });
      }
    },
  );

  app.post(
    '/api/mod/community/poll',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const question = cleanModText(req.body?.question, 140);
      const options = Array.isArray(req.body?.options)
        ? req.body.options.map((item: unknown) => cleanModText(item, 64))
        : [];
      try {
        const poll = await createCommunityPoll({
          question,
          options,
          createdBy: getActorName(req),
        });
        res.json({ ok: true, poll });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create ballot.' });
      }
    },
  );

  app.patch(
    '/api/mod/community/poll/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const pollId = cleanModText(req.params['id'], 64);
      try {
        const poll = await toggleCommunityPollClosed(pollId);
        res.json({ ok: true, poll });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Ballot not found.' });
      }
    },
  );

  app.delete(
    '/api/mod/community/poll/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const pollId = cleanModText(req.params['id'], 64);
      try {
        await removeCommunityPoll(pollId);
        res.json({ ok: true });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Ballot not found.' });
      }
    },
  );

  app.patch(
    '/api/mod/community/tribute/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const tributeId = cleanModText(req.params['id'], 64);
      try {
        const pinned = await toggleTributePin(tributeId);
        res.json({ ok: true, pinned });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Note not found.' });
      }
    },
  );

  app.delete(
    '/api/mod/community/tribute/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const tributeId = cleanModText(req.params['id'], 64);
      try {
        await removeCommunityTribute(tributeId);
        res.json({ ok: true });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Note not found.' });
      }
    },
  );

  app.post(
    '/api/community/suggestion',
    requireAllowedOrigin,
    requireDiscordServerMember,
    async (req, res) => {
      const hallUser = getHallSession(req)?.user;
      const rateKey = `suggestion:${hallUser?.id ?? getClientRateKey(req)}`;
      const lastHit = communityRateHits.get(rateKey) ?? 0;
      if (Date.now() - lastHit < 10_000) {
        res.status(429).json({ error: 'Please wait a few seconds before posting another idea.' });
        return;
      }
      const title = cleanModText(req.body?.title, 180);
      const rawAuthor = cleanModText(req.body?.authorName, 36);
      const authorName = rawAuthor || hallUser?.displayName || hallUser?.username || '';
      const rawCat = cleanModText(req.body?.category, 16);
      const category =
        rawCat === 'event' || rawCat === 'discord' || rawCat === 'website'
          ? rawCat
          : 'general';

      try {
        const suggestion = await addCommunitySuggestion({ title, category, authorName });
        communityRateHits.set(rateKey, Date.now());
        res.json({ ok: true, suggestion });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to post idea.' });
      }
    },
  );

  app.post(
    '/api/community/suggestion/vote',
    requireAllowedOrigin,
    requireDiscordServerMember,
    async (req, res) => {
      const suggestionId = cleanModText(req.body?.suggestionId, 64);
      const hallUser = getHallSession(req)?.user;
      const voterKey = hallUser?.id ? `uid:${hallUser.id}` : `ip:${getClientRateKey(req)}`;
      try {
        const suggestion = await upvoteCommunitySuggestion({ suggestionId, voterKey });
        res.json({ ok: true, suggestion });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to support idea.' });
      }
    },
  );

  app.patch(
    '/api/mod/community/suggestion/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const suggestionId = cleanModText(req.params['id'], 64);
      const rawStatus = cleanModText(req.body?.status, 16);
      const status =
        rawStatus === 'planned' || rawStatus === 'done' ? rawStatus : 'open';
      try {
        const suggestion = await setCommunitySuggestionStatus(suggestionId, status);
        res.json({ ok: true, suggestion });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Suggestion not found.' });
      }
    },
  );

  app.delete(
    '/api/mod/community/suggestion/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const suggestionId = cleanModText(req.params['id'], 64);
      try {
        await removeCommunitySuggestion(suggestionId);
        res.json({ ok: true });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Suggestion not found.' });
      }
    },
  );

  app.post(
    '/api/community/checkin',
    requireAllowedOrigin,
    requireDiscordServerMember,
    async (req, res) => {
      const hallUser = getHallSession(req)?.user;
      const rateKey = `checkin:${hallUser?.id ?? getClientRateKey(req)}`;
      const lastHit = communityRateHits.get(rateKey) ?? 0;
      if (Date.now() - lastHit < 6_000) {
        res.status(429).json({ error: 'Please wait a few seconds before updating check-in.' });
        return;
      }
      const rawName = cleanModText(req.body?.name, 36);
      const name = rawName || hallUser?.displayName || hallUser?.username || '';
      const note = cleanModText(req.body?.note, 90);
      const rawMood = cleanModText(req.body?.mood, 16);
      const mood =
        rawMood === 'lfg' || rawMood === 'voice' || rawMood === 'mafia' || rawMood === 'studying'
          ? rawMood
          : 'chill';
      const memberIdRaw = cleanModText(req.body?.memberId, 32);
      const memberId = isValidDiscordSnowflake(memberIdRaw)
        ? memberIdRaw
        : hallUser?.id && isValidDiscordSnowflake(hallUser.id)
          ? hallUser.id
          : null;

      try {
        const checkIn = await addCommunityCheckIn({ name, mood, note, memberId });
        communityRateHits.set(rateKey, Date.now());
        res.json({ ok: true, checkIn });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Check-in failed.' });
      }
    },
  );

  app.delete(
    '/api/mod/community/checkin/:id',
    requireAllowedOrigin,
    requireAdminSession,
    async (req, res) => {
      const checkInId = cleanModText(req.params['id'], 64);
      try {
        await removeCommunityCheckIn(checkInId);
        res.json({ ok: true });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'Check-in not found.' });
      }
    },
  );

  app.get('/api/discord/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const roster = await readRoster();
    res.json({
      discordBotConfigured: Boolean(
        process.env.DISCORD_BOT_TOKEN?.trim() && process.env.DISCORD_GUILD_ID?.trim(),
      ),
      webhookSecretConfigured: Boolean(process.env.BOT_SYNC_SECRET?.trim()),
      guildName: roster.guildName,
      memberCount: roster.members.length,
      syncedAt: roster.syncedAt,
      syncSource: roster.syncSource,
    });
  });

  app.get(['/api/members', '/mafia/api/members', '/mafiaa/api/members'], async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      let roster = await readRoster();
      const canPullLive = Boolean(
        process.env.DISCORD_BOT_TOKEN?.trim() && process.env.DISCORD_GUILD_ID?.trim(),
      );
      const lastSyncMs = roster.syncedAt ? Date.parse(roster.syncedAt) : 0;
      const forceRefresh = req.query.refresh === '1';
      const isStale = !lastSyncMs || Date.now() - lastSyncMs > 25_000;

      if (
        canPullLive &&
        (forceRefresh || roster.members.length === 0 || (roster.syncSource === 'discord_api' && isStale))
      ) {
        try {
          roster = await fetchFromDiscordApi();
        } catch (pullError) {
          if (roster.members.length === 0) {
            throw pullError;
          }
        }
      }
      const [inviteStats, publicEvents] = await Promise.all([
        getDiscordInviteCounts(),
        getCachedPublicEvents().catch(() => []),
      ]);
      const enriched = applyVoiceStatsToRoster(roster);
      res.json({
        ...enriched,
        createdAt: enriched.createdAt ?? decodeDiscordSnowflakeIso(enriched.guildId),
        inviteMemberCount: inviteStats.memberCount ?? enriched.inviteMemberCount,
        inviteOnlineCount: inviteStats.onlineCount ?? enriched.inviteOnlineCount,
        announcement: getServerAnnouncement(),
        customRules: getCustomRules(),
        publicEvents,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load roster.';
      res.status(502).json({ error: message, ...EMPTY_ROSTER });
    }
  });

  app.post('/api/discord/pull', async (_req, res) => {
    try {
      const roster = await fetchFromDiscordApi();
      res.json(roster);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Discord sync failed.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/discord/sync', async (req, res) => {
    const expectedSecret = process.env.BOT_SYNC_SECRET?.trim() ?? '';
    if (!expectedSecret) {
      res.status(503).json({
        error: 'BOT_SYNC_SECRET is not configured on the server. Add it in Secrets first.',
      });
      return;
    }

    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || !timingSafeSecretEqual(token, expectedSecret)) {
      res.status(401).json({ error: 'Unauthorized bot sync token.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || !Array.isArray(body.members)) {
      res.status(400).json({ error: 'Request body must include a members array.' });
      return;
    }

    const rawMembers = body.members.slice(0, 2000);
    const validStatuses = new Set(['online', 'idle', 'dnd', 'offline', 'unknown']);
    const members: SyndicateMember[] = [];

    for (const item of rawMembers) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const record = item as Record<string, unknown>;
      const id = sanitizeText(record.id, 32);
      const username = sanitizeText(record.username, 64);
      const displayName = sanitizeText(record.displayName ?? record.nickname ?? username, 64);
      if (!id || !displayName) {
        continue;
      }

      const rawRoles = Array.isArray(record.roles) ? record.roles : [];
      const roles = rawRoles
        .map((r) => sanitizeText(r, 48))
        .filter(Boolean)
        .slice(0, 20);

      const primaryRole =
        sanitizeText(record.primaryRole, 48) || roles[0] || 'Associate';
      const rankOrder =
        typeof record.rankOrder === 'number' && Number.isFinite(record.rankOrder)
          ? Math.max(1, Math.min(999, Math.round(record.rankOrder)))
          : 50;

      const rawStatus = typeof record.status === 'string' ? record.status.toLowerCase() : 'unknown';
      const status = (validStatuses.has(rawStatus) ? rawStatus : 'unknown') as SyndicateMember['status'];

      let joinedAt: string | null = null;
      if (typeof record.joinedAt === 'string' && !Number.isNaN(Date.parse(record.joinedAt))) {
        joinedAt = new Date(record.joinedAt).toISOString();
      }

      const messagesToday =
        typeof record.messagesToday === 'number' && Number.isFinite(record.messagesToday)
          ? Math.max(0, Math.round(record.messagesToday))
          : undefined;
      const messagesWeek =
        typeof record.messagesWeek === 'number' && Number.isFinite(record.messagesWeek)
          ? Math.max(0, Math.round(record.messagesWeek))
          : undefined;
      const messagesMonth =
        typeof record.messagesMonth === 'number' && Number.isFinite(record.messagesMonth)
          ? Math.max(0, Math.round(record.messagesMonth))
          : undefined;
      const messagesTotal =
        typeof record.messagesTotal === 'number' && Number.isFinite(record.messagesTotal)
          ? Math.max(0, Math.round(record.messagesTotal))
          : undefined;
      const voiceMinutesToday =
        typeof record.voiceMinutesToday === 'number' && Number.isFinite(record.voiceMinutesToday)
          ? Math.max(0, roundVoiceMinutes(record.voiceMinutesToday))
          : typeof record.voiceHoursToday === 'number' && Number.isFinite(record.voiceHoursToday)
            ? Math.max(0, roundVoiceMinutes(record.voiceHoursToday * 60))
            : undefined;
      const voiceMinutesWeek =
        typeof record.voiceMinutesWeek === 'number' && Number.isFinite(record.voiceMinutesWeek)
          ? Math.max(0, roundVoiceMinutes(record.voiceMinutesWeek))
          : typeof record.voiceHoursWeek === 'number' && Number.isFinite(record.voiceHoursWeek)
            ? Math.max(0, roundVoiceMinutes(record.voiceHoursWeek * 60))
            : undefined;
      const voiceMinutesMonth =
        typeof record.voiceMinutesMonth === 'number' && Number.isFinite(record.voiceMinutesMonth)
          ? Math.max(0, roundVoiceMinutes(record.voiceMinutesMonth))
          : typeof record.voiceHoursMonth === 'number' && Number.isFinite(record.voiceHoursMonth)
            ? Math.max(0, roundVoiceMinutes(record.voiceHoursMonth * 60))
            : undefined;
      const voiceMinutesTotal =
        typeof record.voiceMinutesTotal === 'number' && Number.isFinite(record.voiceMinutesTotal)
          ? Math.max(0, roundVoiceMinutes(record.voiceMinutesTotal))
          : typeof record.voiceHoursTotal === 'number' && Number.isFinite(record.voiceHoursTotal)
            ? Math.max(0, roundVoiceMinutes(record.voiceHoursTotal * 60))
            : undefined;
      const inVoice = typeof record.inVoice === 'boolean' ? record.inVoice : undefined;
      const voiceChannelName = sanitizeText(record.voiceChannelName, 64) || null;
      let lastActiveAt: string | null = null;
      if (typeof record.lastActiveAt === 'string' && !Number.isNaN(Date.parse(record.lastActiveAt))) {
        lastActiveAt = new Date(record.lastActiveAt).toISOString();
      }

      members.push({
        id,
        username: username || displayName.toLowerCase().replace(/\s+/g, '.'),
        displayName,
        avatarUrl: sanitizeAvatarUrl(record.avatarUrl),
        primaryRole,
        roles: roles.length > 0 ? roles : [primaryRole],
        rankOrder,
        joinedAt,
        status,
        nickname: sanitizeText(record.nickname, 64) || null,
        bio: sanitizeText(record.bio, 240) || null,
        messagesToday,
        messagesWeek,
        messagesMonth,
        messagesTotal,
        voiceMinutesToday,
        voiceMinutesWeek,
        voiceMinutesMonth,
        voiceMinutesTotal,
        inVoice,
        voiceChannelName,
        lastActiveAt,
      });
    }

    members.sort((a, b) => {
      if (a.rankOrder !== b.rankOrder) {
        return a.rankOrder - b.rankOrder;
      }
      return a.displayName.localeCompare(b.displayName);
    });

    const guildId = sanitizeText(body.guildId, 32) || null;
    const validGuildId = guildId && isValidSnowflake(guildId) ? guildId : null;
    const explicitCreatedAt =
      typeof body.createdAt === 'string' && !Number.isNaN(Date.parse(body.createdAt))
        ? new Date(body.createdAt).toISOString()
        : null;
    const roster: RosterPayload = applyVoiceStatsToRoster({
      guildId: validGuildId,
      guildName: sanitizeText(body.guildName, 100) || 'La Famiglia',
      guildIconUrl: sanitizeAvatarUrl(body.guildIconUrl),
      createdAt: explicitCreatedAt ?? decodeDiscordSnowflakeIso(validGuildId),
      syncedAt: new Date().toISOString(),
      syncSource: 'bot_webhook',
      activityStats: computeActivityStats(members, 'bot_webhook'),
      members,
    });

    await writeRoster(roster);
    res.json({ ok: true, count: members.length, syncedAt: roster.syncedAt });
  });

  const publicDir = path.resolve(process.cwd(), 'public');
  const distDir = path.resolve(process.cwd(), 'dist');

  const resolveRequestOrigin = (req: express.Request): string => {
    const rawProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
    const proto = rawProto || req.protocol || 'https';
    const rawHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const host = rawHost || req.get('host') || '';
    const isLocalHost = !host || /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(host);

    const configured = process.env.APP_URL?.trim();
    if (isLocalHost && configured && configured !== 'MY_APP_URL') {
      return configured.replace(/\/+$/, '');
    }
    return host ? `${proto}://${host}` : '';
  };

  const injectAbsoluteSocialMeta = (html: string, req: express.Request): string => {
    const origin = resolveRequestOrigin(req);
    if (!origin) {
      return html;
    }
    const reqPath = req.originalUrl.split('?')[0] || '/';
    const canonicalUrl = `${origin}${reqPath.startsWith('/') ? reqPath : `/${reqPath}`}`;
    const ogImageUrl = `${origin}/og-banner.jpg`;

    let updated = html
      .replace(/content="\.\/og-banner\.jpg"/g, `content="${ogImageUrl}"`)
      .replace(/"image":\s*"\.\/og-banner\.jpg"/g, `"image": "${ogImageUrl}"`)
      .replace(/href="(?:\.|\/mafiaa?)?\/favicon\.svg"/g, `href="${origin}/favicon.svg"`)
      .replace(/href="(?:\.|\/mafiaa?)?\/og-banner\.jpg"/g, `href="${ogImageUrl}"`)
      .replace(/<meta property="og:url" content="\.\/" \/>/g, `<meta property="og:url" content="${canonicalUrl}" />`);

    if (/<link rel="canonical"/i.test(updated)) {
      updated = updated.replace(
        /<link rel="canonical" href="[^"]*"\s*\/?>/i,
        `<link rel="canonical" href="${canonicalUrl}" />`,
      );
    } else {
      updated = updated.replace(
        /<\/head>/i,
        `    <link rel="canonical" href="${canonicalUrl}" />\n  </head>`,
      );
    }

    return updated;
  };

  const sendPublicOrDistAsset = (
    assetName: string,
    contentType: string,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const targetDir = process.env.NODE_ENV === 'production' ? distDir : publicDir;
    const filePath = path.resolve(targetDir, assetName);
    if (!filePath.startsWith(targetDir + path.sep)) {
      next();
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        next();
      }
    });
  };

  app.get(['/og-banner.jpg', '/mafia/og-banner.jpg', '/mafiaa/og-banner.jpg'], (req, res, next) =>
    sendPublicOrDistAsset('og-banner.jpg', 'image/jpeg', req, res, next),
  );
  app.get(['/favicon.svg', '/mafia/favicon.svg', '/mafiaa/favicon.svg'], (req, res, next) =>
    sendPublicOrDistAsset('favicon.svg', 'image/svg+xml', req, res, next),
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get('*', async (req, res, next) => {
      const reqPath = req.path;
      const isPrefixedInternalPath =
        /^\/mafiaa?(?:\/|$)/.test(reqPath) &&
        (reqPath.includes('/@') ||
          reqPath.includes('/src/') ||
          reqPath.includes('/node_modules/') ||
          reqPath.includes('/assets/'));
      const isViteOrApiPath =
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/auth/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/node_modules/') ||
        isPrefixedInternalPath ||
        Boolean(path.extname(reqPath));
      if (isViteOrApiPath) {
        next();
        return;
      }

      const ua = String(req.headers['user-agent'] ?? '');
      const isSocialCrawler =
        /bot|crawler|spider|discord|slack|twitter|facebook|whatsapp|telegram|imessage|applebot|preview/i.test(
          ua,
        );
      const acceptsHtml = req.headers.accept?.includes('text/html') ?? false;
      if (!acceptsHtml && !isSocialCrawler) {
        next();
        return;
      }

      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = await fs.readFile(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const finalHtml = injectAbsoluteSocialMeta(transformed, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use('/mafiaa', express.static(distDir, { index: false }));
    app.use('/mafia', express.static(distDir, { index: false }));
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (Boolean(path.extname(req.path))) {
        res.status(404).end();
        return;
      }
      try {
        const rawHtml = await fs.readFile(path.resolve(distDir, 'index.html'), 'utf8');
        const finalHtml = injectAbsoluteSocialMeta(rawHtml, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(finalHtml);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
