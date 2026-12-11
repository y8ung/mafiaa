import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';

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
}

interface DiscordGuild {
  id: string;
  name: string;
  icon?: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ROSTER_FILE = path.resolve(DATA_DIR, 'roster.json');
const VOICE_STATS_FILE = path.resolve(DATA_DIR, 'voice-stats.json');
const MESSAGE_STATS_FILE = path.resolve(DATA_DIR, 'message-stats.json');
const PORT = Number(process.env.PORT) || 3000;
const DISCORD_INVITE_CODE = 'zFkbjJKj4';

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
}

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
            } else {
              activeVoiceSessions.set(vs.user_id, {
                userId: vs.user_id,
                channelId: vs.channel_id,
                channelName: chName,
                originalJoinedAtMs: nowMs,
                lastFlushedAtMs: nowMs,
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
          } else {
            activeVoiceSessions.set(vs.user_id, {
              userId: vs.user_id,
              channelId: vs.channel_id,
              channelName: chName,
              originalJoinedAtMs: nowMs,
              lastFlushedAtMs: nowMs,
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
  return roster;
}

async function startServer() {
  await Promise.all([loadVoiceStats(), loadMessageStats()]);
  startDiscordVoiceGateway();

  const app = express();
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });

  app.use(express.json({ limit: '2mb' }));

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

  app.get(['/api/members', '/mafia/api/members'], async (req, res) => {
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
      const inviteStats = await getDiscordInviteCounts();
      const enriched = applyVoiceStatsToRoster(roster);
      res.json({
        ...enriched,
        createdAt: enriched.createdAt ?? decodeDiscordSnowflakeIso(enriched.guildId),
        inviteMemberCount: inviteStats.memberCount ?? enriched.inviteMemberCount,
        inviteOnlineCount: inviteStats.onlineCount ?? enriched.inviteOnlineCount,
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
      .replace(/href="(?:\.|\/mafia)?\/favicon\.svg"/g, `href="${origin}/favicon.svg"`)
      .replace(/href="(?:\.|\/mafia)?\/og-banner\.jpg"/g, `href="${ogImageUrl}"`)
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

  app.get(['/og-banner.jpg', '/mafia/og-banner.jpg'], (req, res, next) =>
    sendPublicOrDistAsset('og-banner.jpg', 'image/jpeg', req, res, next),
  );
  app.get(['/favicon.svg', '/mafia/favicon.svg'], (req, res, next) =>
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
      const isViteOrApiPath =
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/mafia/src/') ||
        reqPath.startsWith('/mafia/@') ||
        reqPath.startsWith('/node_modules/') ||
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
    app.use('/mafia', express.static(distDir, { index: false }));
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res, next) => {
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
