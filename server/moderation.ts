import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';

export interface BlacklistEntry {
  userId: string;
  username: string | null;
  displayName: string | null;
  reason: string;
  addedBy: string;
  addedAt: string;
  autoBan: boolean;
}

export type ModAuditAction =
  | 'mute'
  | 'unmute'
  | 'deafen'
  | 'undeafen'
  | 'vc_disconnect'
  | 'vc_move'
  | 'vc_room_mute'
  | 'vc_room_unmute'
  | 'timeout'
  | 'untimeout'
  | 'nick_change'
  | 'role_add'
  | 'role_remove'
  | 'temp_role'
  | 'warning_add'
  | 'warning_remove'
  | 'batch_action'
  | 'kick'
  | 'ban'
  | 'unban'
  | 'blacklist_add'
  | 'blacklist_remove'
  | 'announcement_set'
  | 'announcement_clear'
  | 'sync_pull'
  | 'channel_slowmode'
  | 'raid_lockdown'
  | 'rules_update'
  | 'staff_note_add'
  | 'staff_note_remove'
  | 'bot_message'
  | 'bot_embed'
  | 'bot_poll'
  | 'bot_dm'
  | 'message_edit'
  | 'message_delete'
  | 'message_pin'
  | 'channel_purge'
  | 'channel_lock'
  | 'channel_topic'
  | 'invite_create'
  | 'invite_revoke'
  | 'channel_create'
  | 'channel_delete'
  | 'role_create'
  | 'role_update'
  | 'role_delete'
  | 'event_create'
  | 'event_delete'
  | 'guild_update'
  | 'automod_rule'
  | 'emoji_manage'
  | 'webhook_manage'
  | 'prune_members'
  | 'bot_broadcast'
  | 'bot_schedule'
  | 'bot_react'
  | 'thread_create'
  | 'bot_nick'
  | 'bot_welcome_config'
  | 'bot_responder'
  | 'bot_reaction_role'
  | 'bot_sticky'
  | 'vc_room_disconnect';

export interface ModAuditEntry {
  id: string;
  action: ModAuditAction;
  targetId: string;
  targetName: string;
  actorName: string;
  reason: string | null;
  detail: string | null;
  createdAt: string;
}

export interface ModWarningEntry {
  id: string;
  userId: string;
  username: string | null;
  displayName: string | null;
  severity: 'notice' | 'strike' | 'final';
  reason: string;
  issuedBy: string;
  issuedAt: string;
}

export interface ServerAnnouncement {
  title: string;
  body: string;
  updatedBy: string;
  updatedAt: string;
}

export interface DiscordGuildRole {
  id: string;
  name: string;
  position: number;
  color: number;
}

export interface DiscordVoiceChannel {
  id: string;
  name: string;
  type: number;
  position: number;
}

export interface DiscordTextChannel {
  id: string;
  name: string;
  position: number;
  rateLimitPerUser: number;
  topic: string | null;
  locked: boolean;
}

export interface DiscordEmbedFieldPayload {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordEmbedPayload {
  title?: string;
  description?: string;
  url?: string;
  color?: number;
  authorName?: string;
  footerText?: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  timestamp?: boolean;
  fields?: DiscordEmbedFieldPayload[];
}

export interface BotDispatchEntry {
  id: string;
  channelId: string;
  channelName: string;
  messageId: string;
  mode: 'message' | 'embed' | 'poll' | 'dm';
  preview: string;
  embedTitle: string | null;
  pinned: boolean;
  sentBy: string;
  sentAt: string;
  editedAt: string | null;
}

export interface BotEmbedTemplate {
  id: string;
  name: string;
  content: string;
  embed: {
    title: string;
    description: string;
    url: string;
    colorHex: string;
    authorName: string;
    footerText: string;
    thumbnailUrl: string;
    imageUrl: string;
    timestamp: boolean;
    fields: DiscordEmbedFieldPayload[];
  };
  createdBy: string;
  createdAt: string;
}

export interface DiscordChannelMessageItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  isBot: boolean;
  content: string;
  embedCount: number;
  embedTitle: string | null;
  pinned: boolean;
  timestamp: string;
}

export interface CustomRuleItem {
  id: string;
  title: string;
  summary: string;
  detail: string;
}

export interface StaffNoteEntry {
  id: string;
  userId: string;
  note: string;
  authorName: string;
  createdAt: string;
}

export interface DiscordBanItem {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reason: string | null;
}

interface AdminAuthStore {
  salt: string;
  passcodeHash: string;
  claimedAt: string;
  updatedAt: string;
}

interface BlacklistStore {
  guildId: string | null;
  updatedAt: string | null;
  entries: BlacklistEntry[];
}

interface ModAuditStore {
  updatedAt: string | null;
  entries: ModAuditEntry[];
}

interface WarningsStore {
  updatedAt: string | null;
  entries: ModWarningEntry[];
}

interface StaffNotesStore {
  updatedAt: string | null;
  entries: StaffNoteEntry[];
}

interface CustomRulesStore {
  updatedAt: string | null;
  rules: CustomRuleItem[] | null;
}

interface BotDispatchesStore {
  updatedAt: string | null;
  entries: BotDispatchEntry[];
}

interface BotTemplatesStore {
  updatedAt: string | null;
  entries: BotEmbedTemplate[];
}

export type ScheduledDispatchRecurrence = 'once' | '6h' | '12h' | '24h' | '7d';

export interface BotEmbedDraftStored {
  title: string;
  description: string;
  url: string;
  colorHex: string;
  authorName: string;
  footerText: string;
  thumbnailUrl: string;
  imageUrl: string;
  timestamp: boolean;
  fields: DiscordEmbedFieldPayload[];
}

export interface ScheduledDispatchEntry {
  id: string;
  channelId: string;
  channelName: string;
  content: string;
  embed: BotEmbedDraftStored | null;
  reactions: string[];
  recurrence: ScheduledDispatchRecurrence;
  nextRunAt: string;
  createdBy: string;
  createdAt: string;
  lastSentAt: string | null;
}

export interface BotWelcomeConfig {
  enabled: boolean;
  channelId: string;
  channelName: string;
  title: string;
  message: string;
  colorHex: string;
  autoRoleId: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface DiscordInviteItem {
  code: string;
  url: string;
  channelId: string;
  channelName: string;
  inviterName: string;
  uses: number;
  maxUses: number | null;
  expiresAt: string | null;
}

export interface DiscordScheduledEventItem {
  id: string;
  name: string;
  description: string | null;
  scheduledStartTime: string;
  scheduledEndTime: string | null;
  status: number;
  entityType: number;
  channelId: string | null;
  location: string | null;
  userCount: number | null;
}

export interface DiscordNativeAuditItem {
  id: string;
  actionType: number;
  actionLabel: string;
  actorName: string;
  targetId: string | null;
  reason: string | null;
  createdAt: string | null;
}

interface ScheduledDispatchesStore {
  updatedAt: string | null;
  entries: ScheduledDispatchEntry[];
}

export type BotAutoResponderMatchMode = 'exact' | 'startsWith' | 'contains';

export interface BotAutoResponderRule {
  id: string;
  trigger: string;
  matchMode: BotAutoResponderMatchMode;
  channelId: string | null;
  channelName: string | null;
  replyText: string;
  replyAsEmbed: boolean;
  embedTitle: string;
  colorHex: string;
  reactionEmoji: string | null;
  cooldownSeconds: number;
  enabled: boolean;
  hitCount: number;
  lastTriggeredAt: string | null;
  createdBy: string;
  createdAt: string;
}

interface BotAutoRespondersStore {
  updatedAt: string | null;
  entries: BotAutoResponderRule[];
}

export interface BotReactionRoleMapping {
  emoji: string;
  roleId: string;
  roleName: string;
  label: string;
}

export interface BotReactionRolePanel {
  id: string;
  channelId: string;
  channelName: string;
  messageId: string;
  title: string;
  description: string;
  colorHex: string;
  syncRemovals: boolean;
  enabled: boolean;
  mappings: BotReactionRoleMapping[];
  lastSyncedUserIds?: Record<string, string[]>;
  lastSyncedAt: string | null;
  grantedCount: number;
  createdBy: string;
  createdAt: string;
}

interface BotReactionRolesStore {
  updatedAt: string | null;
  entries: BotReactionRolePanel[];
}

export interface BotStickyMessageRule {
  id: string;
  channelId: string;
  channelName: string;
  title: string;
  content: string;
  colorHex: string;
  minMessagesBetween: number;
  lastMessageId: string | null;
  enabled: boolean;
  repostCount: number;
  lastRepostedAt: string | null;
  createdBy: string;
  createdAt: string;
}

interface BotStickyStore {
  updatedAt: string | null;
  entries: BotStickyMessageRule[];
}

export interface DiscordEmojiItem {
  id: string;
  name: string;
  animated: boolean;
  imageUrl: string;
}

export interface DiscordAutoModRuleItem {
  id: string;
  name: string;
  enabled: boolean;
  triggerType: number;
  keywordFilter: string[];
  mentionTotalLimit: number | null;
  timeoutSeconds: number | null;
  alertChannelId: string | null;
}

export interface DiscordWebhookItem {
  id: string;
  name: string;
  channelId: string;
  channelName: string;
  avatarUrl: string | null;
}

export interface TempRoleAssignment {
  id: string;
  userId: string;
  displayName: string;
  roleId: string;
  roleName: string;
  assignedBy: string;
  assignedAt: string;
  expiresAt: string;
}

export interface GuildGovernanceInfo {
  name: string;
  verificationLevel: number;
  defaultMessageNotifications: number;
  explicitContentFilter: number;
}

interface TempRolesStore {
  updatedAt: string | null;
  entries: TempRoleAssignment[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BLACKLIST_FILE = path.resolve(DATA_DIR, 'blacklist.json');
const AUDIT_FILE = path.resolve(DATA_DIR, 'mod-audit.json');
const WARNINGS_FILE = path.resolve(DATA_DIR, 'warnings.json');
const STAFF_NOTES_FILE = path.resolve(DATA_DIR, 'staff-notes.json');
const CUSTOM_RULES_FILE = path.resolve(DATA_DIR, 'custom-rules.json');
const ANNOUNCEMENT_FILE = path.resolve(DATA_DIR, 'announcement.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const BOT_DISPATCHES_FILE = path.resolve(DATA_DIR, 'bot-dispatches.json');
const BOT_TEMPLATES_FILE = path.resolve(DATA_DIR, 'bot-templates.json');
const SCHEDULED_DISPATCHES_FILE = path.resolve(DATA_DIR, 'scheduled-dispatches.json');
const BOT_WELCOME_FILE = path.resolve(DATA_DIR, 'bot-welcome.json');
const BOT_RESPONDERS_FILE = path.resolve(DATA_DIR, 'bot-responders.json');
const BOT_REACTION_ROLES_FILE = path.resolve(DATA_DIR, 'bot-reaction-roles.json');
const BOT_STICKY_FILE = path.resolve(DATA_DIR, 'bot-sticky.json');
const TEMP_ROLES_FILE = path.resolve(DATA_DIR, 'temp-roles.json');

const ADMINISTRATOR_BIT = 0x8n;
const SEND_MESSAGES_BIT = 0x800n;
const MAX_AUDIT_ENTRIES = 250;
const MAX_WARNING_ENTRIES = 500;
const MAX_STAFF_NOTES = 500;
const MAX_BOT_DISPATCHES = 60;
const MAX_BOT_TEMPLATES = 30;
const MAX_SCHEDULED_DISPATCHES = 40;
const MAX_BOT_RESPONDERS = 40;
const MAX_BOT_REACTION_ROLES = 25;
const MAX_BOT_STICKY = 20;
const MAX_TEMP_ROLES = 100;

let blacklistStore: BlacklistStore = { guildId: null, updatedAt: null, entries: [] };
let modAuditStore: ModAuditStore = { updatedAt: null, entries: [] };
let warningsStore: WarningsStore = { updatedAt: null, entries: [] };
let staffNotesStore: StaffNotesStore = { updatedAt: null, entries: [] };
let customRulesStore: CustomRulesStore = { updatedAt: null, rules: null };
let botDispatchesStore: BotDispatchesStore = { updatedAt: null, entries: [] };
let botTemplatesStore: BotTemplatesStore = { updatedAt: null, entries: [] };
let scheduledDispatchesStore: ScheduledDispatchesStore = { updatedAt: null, entries: [] };
let botAutoRespondersStore: BotAutoRespondersStore = { updatedAt: null, entries: [] };
let botReactionRolesStore: BotReactionRolesStore = { updatedAt: null, entries: [] };
let botStickyStore: BotStickyStore = { updatedAt: null, entries: [] };
let tempRolesStore: TempRolesStore = { updatedAt: null, entries: [] };
let botWelcomeStore: BotWelcomeConfig = {
  enabled: false,
  channelId: '',
  channelName: '',
  title: 'Welcome to the Family',
  message: 'Welcome {user} to **{server}**. Review the Family Code and enjoy your stay.',
  colorHex: '#B45309',
  autoRoleId: null,
  updatedAt: null,
  updatedBy: null,
};
let announcementStore: ServerAnnouncement | null = null;
let adminAuthStore: AdminAuthStore | null = null;
let cachedOwnerId: { guildId: string; ownerId: string | null; fetchedAt: number } = {
  guildId: '',
  ownerId: null,
  fetchedAt: 0,
};

const passcodeFailures = new Map<string, { count: number; resetAt: number }>();

export function isValidDiscordSnowflake(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}

export function cleanModText(raw: unknown, maxLen = 280): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function cleanMultilineModText(raw: unknown, maxLen = 2000): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeSafeHttpUrl(raw: unknown, maxLen = 500): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

async function writeAtomicJson(targetFile: string, prefix: string, payload: unknown): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(DATA_DIR, `${prefix}.${crypto.randomUUID()}.tmp`);
  if (!tempPath.startsWith(DATA_DIR + path.sep) || !targetFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  await fs.writeFile(tempPath, JSON.stringify(payload, null, 2), 'utf8');
  await fs.rename(tempPath, targetFile);
}

export async function loadModerationStores(): Promise<void> {
  try {
    const raw = await fs.readFile(BLACKLIST_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BlacklistStore;
    if (parsed && Array.isArray(parsed.entries)) {
      blacklistStore = {
        guildId: typeof parsed.guildId === 'string' ? parsed.guildId : null,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries.filter((e) => e && isValidDiscordSnowflake(e.userId)),
      };
    }
  } catch {
    // No prior blacklist
  }

  try {
    const raw = await fs.readFile(AUDIT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ModAuditStore;
    if (parsed && Array.isArray(parsed.entries)) {
      modAuditStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries.slice(0, MAX_AUDIT_ENTRIES),
      };
    }
  } catch {
    // No prior audit log
  }

  try {
    const raw = await fs.readFile(WARNINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as WarningsStore;
    if (parsed && Array.isArray(parsed.entries)) {
      warningsStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((w) => w && isValidDiscordSnowflake(w.userId))
          .slice(0, MAX_WARNING_ENTRIES),
      };
    }
  } catch {
    // No prior warnings
  }

  try {
    const raw = await fs.readFile(ANNOUNCEMENT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ServerAnnouncement | null;
    if (parsed && (typeof parsed.title === 'string' || typeof parsed.body === 'string')) {
      announcementStore = parsed;
    }
  } catch {
    // No prior announcement
  }

  try {
    const raw = await fs.readFile(STAFF_NOTES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StaffNotesStore;
    if (parsed && Array.isArray(parsed.entries)) {
      staffNotesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((n) => n && isValidDiscordSnowflake(n.userId) && typeof n.note === 'string')
          .slice(0, MAX_STAFF_NOTES),
      };
    }
  } catch {
    // No prior staff notes
  }

  try {
    const raw = await fs.readFile(CUSTOM_RULES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as CustomRulesStore;
    if (parsed && (Array.isArray(parsed.rules) || parsed.rules === null)) {
      customRulesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        rules: Array.isArray(parsed.rules) ? parsed.rules.slice(0, 20) : null,
      };
    }
  } catch {
    // No custom rules override
  }

  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AdminAuthStore;
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.passcodeHash === 'string') {
      adminAuthStore = parsed;
    }
  } catch {
    // No stored admin passkey hash
  }

  try {
    const raw = await fs.readFile(BOT_DISPATCHES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BotDispatchesStore;
    if (parsed && Array.isArray(parsed.entries)) {
      botDispatchesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((d) => d && typeof d.messageId === 'string' && isValidDiscordSnowflake(d.channelId))
          .slice(0, MAX_BOT_DISPATCHES),
      };
    }
  } catch {
    // No prior bot dispatches
  }

  try {
    const raw = await fs.readFile(BOT_TEMPLATES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BotTemplatesStore;
    if (parsed && Array.isArray(parsed.entries)) {
      botTemplatesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((t) => t && typeof t.id === 'string' && typeof t.name === 'string')
          .slice(0, MAX_BOT_TEMPLATES),
      };
    }
  } catch {
    // No prior bot templates
  }

  try {
    const raw = await fs.readFile(SCHEDULED_DISPATCHES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ScheduledDispatchesStore;
    if (parsed && Array.isArray(parsed.entries)) {
      scheduledDispatchesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((s) => s && typeof s.id === 'string' && isValidDiscordSnowflake(s.channelId))
          .slice(0, MAX_SCHEDULED_DISPATCHES),
      };
    }
  } catch {
    // No prior scheduled dispatches
  }

  try {
    const raw = await fs.readFile(BOT_WELCOME_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BotWelcomeConfig>;
    if (parsed && typeof parsed === 'object') {
      botWelcomeStore = {
        enabled: Boolean(parsed.enabled),
        channelId: typeof parsed.channelId === 'string' ? parsed.channelId : '',
        channelName: typeof parsed.channelName === 'string' ? parsed.channelName : '',
        title: typeof parsed.title === 'string' ? parsed.title : 'Welcome to the Family',
        message:
          typeof parsed.message === 'string'
            ? parsed.message
            : 'Welcome {user} to **{server}**. Review the Family Code and enjoy your stay.',
        colorHex:
          typeof parsed.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.colorHex)
            ? parsed.colorHex
            : '#B45309',
        autoRoleId:
          typeof parsed.autoRoleId === 'string' && isValidDiscordSnowflake(parsed.autoRoleId)
            ? parsed.autoRoleId
            : null,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : null,
      };
    }
  } catch {
    // No prior bot welcome config
  }

  try {
    const raw = await fs.readFile(BOT_RESPONDERS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BotAutoRespondersStore;
    if (parsed && Array.isArray(parsed.entries)) {
      botAutoRespondersStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((r) => r && typeof r.id === 'string' && typeof r.trigger === 'string')
          .slice(0, MAX_BOT_RESPONDERS),
      };
    }
  } catch {
    // No prior bot auto-responders
  }

  try {
    const raw = await fs.readFile(BOT_REACTION_ROLES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BotReactionRolesStore;
    if (parsed && Array.isArray(parsed.entries)) {
      botReactionRolesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter(
            (p) =>
              p &&
              typeof p.id === 'string' &&
              isValidDiscordSnowflake(p.channelId) &&
              isValidDiscordSnowflake(p.messageId),
          )
          .slice(0, MAX_BOT_REACTION_ROLES),
      };
    }
  } catch {
    // No prior reaction role panels
  }

  try {
    const raw = await fs.readFile(BOT_STICKY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as BotStickyStore;
    if (parsed && Array.isArray(parsed.entries)) {
      botStickyStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter((s) => s && typeof s.id === 'string' && isValidDiscordSnowflake(s.channelId))
          .slice(0, MAX_BOT_STICKY),
      };
    }
  } catch {
    // No prior sticky channel notices
  }

  try {
    const raw = await fs.readFile(TEMP_ROLES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as TempRolesStore;
    if (parsed && Array.isArray(parsed.entries)) {
      tempRolesStore = {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        entries: parsed.entries
          .filter(
            (t) =>
              t &&
              typeof t.id === 'string' &&
              isValidDiscordSnowflake(t.userId) &&
              isValidDiscordSnowflake(t.roleId),
          )
          .slice(0, MAX_TEMP_ROLES),
      };
    }
  } catch {
    // No prior temporary role assignments
  }
}

export function getTempRoles(): TempRoleAssignment[] {
  return tempRolesStore.entries;
}

export async function addTempRoleAssignment(
  entry: Omit<TempRoleAssignment, 'id' | 'assignedAt'>,
): Promise<TempRoleAssignment> {
  tempRolesStore.entries = tempRolesStore.entries.filter(
    (t) => !(t.userId === entry.userId && t.roleId === entry.roleId),
  );
  const full: TempRoleAssignment = {
    ...entry,
    id: crypto.randomUUID(),
    assignedAt: new Date().toISOString(),
  };
  tempRolesStore.entries = [full, ...tempRolesStore.entries].slice(0, MAX_TEMP_ROLES);
  tempRolesStore.updatedAt = full.assignedAt;
  await writeAtomicJson(TEMP_ROLES_FILE, 'temp-roles', tempRolesStore);
  return full;
}

export async function removeTempRoleAssignment(id: string): Promise<TempRoleAssignment | null> {
  const idx = tempRolesStore.entries.findIndex((t) => t.id === id);
  if (idx < 0) return null;
  const [removed] = tempRolesStore.entries.splice(idx, 1);
  tempRolesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(TEMP_ROLES_FILE, 'temp-roles', tempRolesStore);
  return removed;
}

export function getBotDispatches(): BotDispatchEntry[] {
  return botDispatchesStore.entries;
}

export async function addBotDispatch(
  entry: Omit<BotDispatchEntry, 'id' | 'sentAt' | 'editedAt'>,
): Promise<BotDispatchEntry> {
  const full: BotDispatchEntry = {
    ...entry,
    id: crypto.randomUUID(),
    sentAt: new Date().toISOString(),
    editedAt: null,
  };
  botDispatchesStore.entries = [full, ...botDispatchesStore.entries].slice(0, MAX_BOT_DISPATCHES);
  botDispatchesStore.updatedAt = full.sentAt;
  await writeAtomicJson(BOT_DISPATCHES_FILE, 'bot-dispatches', botDispatchesStore);
  return full;
}

export async function updateBotDispatch(
  messageId: string,
  patch: Partial<Pick<BotDispatchEntry, 'preview' | 'pinned' | 'editedAt'>>,
): Promise<BotDispatchEntry | null> {
  const hit = botDispatchesStore.entries.find((d) => d.messageId === messageId);
  if (!hit) return null;
  if (typeof patch.preview === 'string') hit.preview = patch.preview;
  if (typeof patch.pinned === 'boolean') hit.pinned = patch.pinned;
  if (patch.editedAt !== undefined) hit.editedAt = patch.editedAt;
  botDispatchesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_DISPATCHES_FILE, 'bot-dispatches', botDispatchesStore);
  return hit;
}

export async function removeBotDispatch(messageId: string): Promise<boolean> {
  const idx = botDispatchesStore.entries.findIndex((d) => d.messageId === messageId);
  if (idx < 0) return false;
  botDispatchesStore.entries.splice(idx, 1);
  botDispatchesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_DISPATCHES_FILE, 'bot-dispatches', botDispatchesStore);
  return true;
}

export function getBotTemplates(): BotEmbedTemplate[] {
  return botTemplatesStore.entries;
}

export async function addBotTemplate(
  entry: Omit<BotEmbedTemplate, 'id' | 'createdAt'>,
): Promise<BotEmbedTemplate> {
  const full: BotEmbedTemplate = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  botTemplatesStore.entries = [full, ...botTemplatesStore.entries].slice(0, MAX_BOT_TEMPLATES);
  botTemplatesStore.updatedAt = full.createdAt;
  await writeAtomicJson(BOT_TEMPLATES_FILE, 'bot-templates', botTemplatesStore);
  return full;
}

export async function removeBotTemplate(templateId: string): Promise<boolean> {
  const idx = botTemplatesStore.entries.findIndex((t) => t.id === templateId);
  if (idx < 0) return false;
  botTemplatesStore.entries.splice(idx, 1);
  botTemplatesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_TEMPLATES_FILE, 'bot-templates', botTemplatesStore);
  return true;
}

export function getScheduledDispatches(): ScheduledDispatchEntry[] {
  return scheduledDispatchesStore.entries;
}

export async function addScheduledDispatch(
  entry: Omit<ScheduledDispatchEntry, 'id' | 'createdAt' | 'lastSentAt'>,
): Promise<ScheduledDispatchEntry> {
  const full: ScheduledDispatchEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lastSentAt: null,
  };
  scheduledDispatchesStore.entries = [full, ...scheduledDispatchesStore.entries]
    .sort((a, b) => Date.parse(a.nextRunAt) - Date.parse(b.nextRunAt))
    .slice(0, MAX_SCHEDULED_DISPATCHES);
  scheduledDispatchesStore.updatedAt = full.createdAt;
  await writeAtomicJson(SCHEDULED_DISPATCHES_FILE, 'scheduled-dispatches', scheduledDispatchesStore);
  return full;
}

const RECURRENCE_MS: Record<Exclude<ScheduledDispatchRecurrence, 'once'>, number> = {
  '6h': 6 * 3_600_000,
  '12h': 12 * 3_600_000,
  '24h': 24 * 3_600_000,
  '7d': 7 * 24 * 3_600_000,
};

export async function completeScheduledDispatchRun(id: string): Promise<void> {
  const idx = scheduledDispatchesStore.entries.findIndex((s) => s.id === id);
  if (idx < 0) return;
  const item = scheduledDispatchesStore.entries[idx];
  const nowIso = new Date().toISOString();
  if (item.recurrence === 'once') {
    scheduledDispatchesStore.entries.splice(idx, 1);
  } else {
    const step = RECURRENCE_MS[item.recurrence];
    let nextMs = Date.parse(item.nextRunAt);
    if (!Number.isFinite(nextMs) || nextMs <= Date.now()) {
      nextMs = Date.now() + step;
    } else {
      nextMs += step;
    }
    item.lastSentAt = nowIso;
    item.nextRunAt = new Date(nextMs).toISOString();
  }
  scheduledDispatchesStore.updatedAt = nowIso;
  await writeAtomicJson(SCHEDULED_DISPATCHES_FILE, 'scheduled-dispatches', scheduledDispatchesStore);
}

export async function removeScheduledDispatch(id: string): Promise<boolean> {
  const idx = scheduledDispatchesStore.entries.findIndex((s) => s.id === id);
  if (idx < 0) return false;
  scheduledDispatchesStore.entries.splice(idx, 1);
  scheduledDispatchesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(SCHEDULED_DISPATCHES_FILE, 'scheduled-dispatches', scheduledDispatchesStore);
  return true;
}

export function getWelcomeConfig(): BotWelcomeConfig {
  return botWelcomeStore;
}

export async function setWelcomeConfig(
  next: Omit<BotWelcomeConfig, 'updatedAt'>,
): Promise<BotWelcomeConfig> {
  botWelcomeStore = {
    enabled: Boolean(next.enabled),
    channelId: isValidDiscordSnowflake(next.channelId) ? next.channelId : '',
    channelName: cleanModText(next.channelName, 64),
    title: cleanModText(next.title, 256) || 'Welcome to the Family',
    message: cleanMultilineModText(next.message, 1500),
    colorHex: /^#[0-9a-fA-F]{6}$/.test(next.colorHex) ? next.colorHex : '#B45309',
    autoRoleId:
      next.autoRoleId && isValidDiscordSnowflake(next.autoRoleId) ? next.autoRoleId : null,
    updatedAt: new Date().toISOString(),
    updatedBy: next.updatedBy ? cleanModText(next.updatedBy, 64) : null,
  };
  await writeAtomicJson(BOT_WELCOME_FILE, 'bot-welcome', botWelcomeStore);
  return botWelcomeStore;
}

export function getBotAutoResponders(): BotAutoResponderRule[] {
  return botAutoRespondersStore.entries;
}

export async function addBotAutoResponder(
  entry: Omit<BotAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAt' | 'createdAt'>,
): Promise<BotAutoResponderRule> {
  const full: BotAutoResponderRule = {
    ...entry,
    id: crypto.randomUUID(),
    hitCount: 0,
    lastTriggeredAt: null,
    createdAt: new Date().toISOString(),
  };
  botAutoRespondersStore.entries = [full, ...botAutoRespondersStore.entries].slice(
    0,
    MAX_BOT_RESPONDERS,
  );
  botAutoRespondersStore.updatedAt = full.createdAt;
  await writeAtomicJson(BOT_RESPONDERS_FILE, 'bot-responders', botAutoRespondersStore);
  return full;
}

export async function toggleBotAutoResponder(id: string): Promise<BotAutoResponderRule | null> {
  const hit = botAutoRespondersStore.entries.find((r) => r.id === id);
  if (!hit) return null;
  hit.enabled = !hit.enabled;
  botAutoRespondersStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_RESPONDERS_FILE, 'bot-responders', botAutoRespondersStore);
  return hit;
}

export async function recordBotAutoResponderHit(id: string): Promise<void> {
  const hit = botAutoRespondersStore.entries.find((r) => r.id === id);
  if (!hit) return;
  const nowIso = new Date().toISOString();
  hit.hitCount = (hit.hitCount || 0) + 1;
  hit.lastTriggeredAt = nowIso;
  botAutoRespondersStore.updatedAt = nowIso;
  await writeAtomicJson(BOT_RESPONDERS_FILE, 'bot-responders', botAutoRespondersStore);
}

export async function removeBotAutoResponder(id: string): Promise<boolean> {
  const idx = botAutoRespondersStore.entries.findIndex((r) => r.id === id);
  if (idx < 0) return false;
  botAutoRespondersStore.entries.splice(idx, 1);
  botAutoRespondersStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_RESPONDERS_FILE, 'bot-responders', botAutoRespondersStore);
  return true;
}

export function getReactionRolePanels(): BotReactionRolePanel[] {
  return botReactionRolesStore.entries.map(({ lastSyncedUserIds: _ignored, ...rest }) => rest);
}

export function getReactionRolePanelsInternal(): BotReactionRolePanel[] {
  return botReactionRolesStore.entries;
}

export async function addReactionRolePanel(
  entry: Omit<BotReactionRolePanel, 'id' | 'lastSyncedAt' | 'grantedCount' | 'createdAt' | 'lastSyncedUserIds'>,
): Promise<BotReactionRolePanel> {
  const full: BotReactionRolePanel = {
    ...entry,
    id: crypto.randomUUID(),
    lastSyncedUserIds: {},
    lastSyncedAt: null,
    grantedCount: 0,
    createdAt: new Date().toISOString(),
  };
  botReactionRolesStore.entries = [full, ...botReactionRolesStore.entries].slice(
    0,
    MAX_BOT_REACTION_ROLES,
  );
  botReactionRolesStore.updatedAt = full.createdAt;
  await writeAtomicJson(BOT_REACTION_ROLES_FILE, 'bot-reaction-roles', botReactionRolesStore);
  const { lastSyncedUserIds: _ignored, ...pub } = full;
  return pub;
}

export async function toggleReactionRolePanel(id: string): Promise<BotReactionRolePanel | null> {
  const hit = botReactionRolesStore.entries.find((p) => p.id === id);
  if (!hit) return null;
  hit.enabled = !hit.enabled;
  botReactionRolesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_REACTION_ROLES_FILE, 'bot-reaction-roles', botReactionRolesStore);
  const { lastSyncedUserIds: _ignored, ...pub } = hit;
  return pub;
}

export async function updateReactionRolePanelSync(
  id: string,
  lastSyncedUserIds: Record<string, string[]>,
  grantedDelta: number,
): Promise<void> {
  const hit = botReactionRolesStore.entries.find((p) => p.id === id);
  if (!hit) return;
  const nowIso = new Date().toISOString();
  hit.lastSyncedUserIds = lastSyncedUserIds;
  hit.lastSyncedAt = nowIso;
  if (grantedDelta > 0) {
    hit.grantedCount = (hit.grantedCount || 0) + grantedDelta;
  }
  botReactionRolesStore.updatedAt = nowIso;
  await writeAtomicJson(BOT_REACTION_ROLES_FILE, 'bot-reaction-roles', botReactionRolesStore);
}

export async function removeReactionRolePanel(id: string): Promise<boolean> {
  const idx = botReactionRolesStore.entries.findIndex((p) => p.id === id);
  if (idx < 0) return false;
  botReactionRolesStore.entries.splice(idx, 1);
  botReactionRolesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_REACTION_ROLES_FILE, 'bot-reaction-roles', botReactionRolesStore);
  return true;
}

export function getStickyMessages(): BotStickyMessageRule[] {
  return botStickyStore.entries;
}

export async function addOrReplaceStickyMessage(
  entry: Omit<BotStickyMessageRule, 'id' | 'repostCount' | 'lastRepostedAt' | 'createdAt'>,
): Promise<BotStickyMessageRule> {
  const nowIso = new Date().toISOString();
  const full: BotStickyMessageRule = {
    ...entry,
    id: crypto.randomUUID(),
    repostCount: entry.lastMessageId ? 1 : 0,
    lastRepostedAt: entry.lastMessageId ? nowIso : null,
    createdAt: nowIso,
  };
  // One sticky notice per channel cleanly replaces an older rule on that same channel
  const filtered = botStickyStore.entries.filter((s) => s.channelId !== entry.channelId);
  botStickyStore.entries = [full, ...filtered].slice(0, MAX_BOT_STICKY);
  botStickyStore.updatedAt = nowIso;
  await writeAtomicJson(BOT_STICKY_FILE, 'bot-sticky', botStickyStore);
  return full;
}

export async function toggleStickyMessage(id: string): Promise<BotStickyMessageRule | null> {
  const hit = botStickyStore.entries.find((s) => s.id === id);
  if (!hit) return null;
  hit.enabled = !hit.enabled;
  botStickyStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_STICKY_FILE, 'bot-sticky', botStickyStore);
  return hit;
}

export async function updateStickyMessagePosted(id: string, newMessageId: string): Promise<void> {
  const hit = botStickyStore.entries.find((s) => s.id === id);
  if (!hit) return;
  const nowIso = new Date().toISOString();
  hit.lastMessageId = newMessageId;
  hit.repostCount = (hit.repostCount || 0) + 1;
  hit.lastRepostedAt = nowIso;
  botStickyStore.updatedAt = nowIso;
  await writeAtomicJson(BOT_STICKY_FILE, 'bot-sticky', botStickyStore);
}

export async function removeStickyMessage(id: string): Promise<BotStickyMessageRule | null> {
  const idx = botStickyStore.entries.findIndex((s) => s.id === id);
  if (idx < 0) return null;
  const [removed] = botStickyStore.entries.splice(idx, 1);
  botStickyStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BOT_STICKY_FILE, 'bot-sticky', botStickyStore);
  return removed ?? null;
}

export function getStaffNotes(): StaffNoteEntry[] {
  return staffNotesStore.entries;
}

export async function addStaffNote(
  entry: Omit<StaffNoteEntry, 'id' | 'createdAt'>,
): Promise<StaffNoteEntry> {
  const full: StaffNoteEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  staffNotesStore.entries = [full, ...staffNotesStore.entries].slice(0, MAX_STAFF_NOTES);
  staffNotesStore.updatedAt = full.createdAt;
  await writeAtomicJson(STAFF_NOTES_FILE, 'staff-notes', staffNotesStore);
  return full;
}

export async function removeStaffNote(noteId: string): Promise<StaffNoteEntry | null> {
  const idx = staffNotesStore.entries.findIndex((n) => n.id === noteId);
  if (idx < 0) return null;
  const [removed] = staffNotesStore.entries.splice(idx, 1);
  staffNotesStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(STAFF_NOTES_FILE, 'staff-notes', staffNotesStore);
  return removed ?? null;
}

export function getCustomRules(): CustomRuleItem[] | null {
  return customRulesStore.rules;
}

export async function setCustomRules(rules: CustomRuleItem[] | null): Promise<CustomRuleItem[] | null> {
  const now = new Date().toISOString();
  if (!rules || rules.length === 0) {
    customRulesStore = { updatedAt: now, rules: null };
  } else {
    customRulesStore = {
      updatedAt: now,
      rules: rules.slice(0, 20).map((r, idx) => ({
        id: cleanModText(r.id, 40) || `rule-${idx + 1}`,
        title: cleanModText(r.title, 100),
        summary: cleanModText(r.summary, 220),
        detail: cleanModText(r.detail, 500),
      })),
    };
  }
  await writeAtomicJson(CUSTOM_RULES_FILE, 'custom-rules', customRulesStore);
  return customRulesStore.rules;
}

export function getWarningEntries(): ModWarningEntry[] {
  return warningsStore.entries;
}

export async function addWarningEntry(
  entry: Omit<ModWarningEntry, 'id' | 'issuedAt'>,
): Promise<ModWarningEntry> {
  const full: ModWarningEntry = {
    ...entry,
    id: crypto.randomUUID(),
    issuedAt: new Date().toISOString(),
  };
  warningsStore.entries = [full, ...warningsStore.entries].slice(0, MAX_WARNING_ENTRIES);
  warningsStore.updatedAt = full.issuedAt;
  await writeAtomicJson(WARNINGS_FILE, 'warnings', warningsStore);
  return full;
}

export async function removeWarningEntry(warningId: string): Promise<ModWarningEntry | null> {
  const idx = warningsStore.entries.findIndex((w) => w.id === warningId);
  if (idx < 0) return null;
  const [removed] = warningsStore.entries.splice(idx, 1);
  warningsStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(WARNINGS_FILE, 'warnings', warningsStore);
  return removed ?? null;
}

export function getServerAnnouncement(): ServerAnnouncement | null {
  return announcementStore;
}

export async function setServerAnnouncement(
  next: Omit<ServerAnnouncement, 'updatedAt'> | null,
): Promise<ServerAnnouncement | null> {
  if (!next || (!next.title && !next.body)) {
    announcementStore = null;
    await writeAtomicJson(ANNOUNCEMENT_FILE, 'announcement', null);
    return null;
  }
  announcementStore = {
    title: cleanModText(next.title, 120),
    body: cleanModText(next.body, 400),
    updatedBy: cleanModText(next.updatedBy, 64) || 'Owner',
    updatedAt: new Date().toISOString(),
  };
  await writeAtomicJson(ANNOUNCEMENT_FILE, 'announcement', announcementStore);
  return announcementStore;
}

export function getBlacklistEntries(): BlacklistEntry[] {
  return blacklistStore.entries;
}

export function isUserBlacklisted(userId: string): boolean {
  return blacklistStore.entries.some((e) => e.userId === userId);
}

export async function addBlacklistEntry(entry: BlacklistEntry): Promise<BlacklistEntry[]> {
  const existingIdx = blacklistStore.entries.findIndex((e) => e.userId === entry.userId);
  if (existingIdx >= 0) {
    blacklistStore.entries[existingIdx] = entry;
  } else {
    blacklistStore.entries.unshift(entry);
  }
  blacklistStore.guildId = process.env['DISCORD_GUILD_ID']?.trim() || blacklistStore.guildId;
  blacklistStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BLACKLIST_FILE, 'blacklist', blacklistStore);
  return blacklistStore.entries;
}

export async function removeBlacklistEntry(userId: string): Promise<BlacklistEntry | null> {
  const idx = blacklistStore.entries.findIndex((e) => e.userId === userId);
  if (idx < 0) return null;
  const [removed] = blacklistStore.entries.splice(idx, 1);
  blacklistStore.updatedAt = new Date().toISOString();
  await writeAtomicJson(BLACKLIST_FILE, 'blacklist', blacklistStore);
  return removed ?? null;
}

export function getModAuditLog(): ModAuditEntry[] {
  return modAuditStore.entries;
}

export async function appendModAuditEntry(
  entry: Omit<ModAuditEntry, 'id' | 'createdAt'>,
): Promise<ModAuditEntry> {
  const full: ModAuditEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  modAuditStore.entries = [full, ...modAuditStore.entries].slice(0, MAX_AUDIT_ENTRIES);
  modAuditStore.updatedAt = full.createdAt;
  await writeAtomicJson(AUDIT_FILE, 'mod-audit', modAuditStore);
  return full;
}

function sha256Buf(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function getPasscodeAuthCapabilities(): {
  envPasscodeConfigured: boolean;
  claimedPasscodeConfigured: boolean;
  canClaimFirstAdmin: boolean;
} {
  const envPasscodeConfigured = Boolean(process.env['ADMIN_MOD_PASSCODE']?.trim());
  const claimedPasscodeConfigured = Boolean(adminAuthStore?.passcodeHash);
  return {
    envPasscodeConfigured,
    claimedPasscodeConfigured,
    canClaimFirstAdmin: !envPasscodeConfigured && !claimedPasscodeConfigured,
  };
}

export function checkPasscodeRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = passcodeFailures.get(clientKey);
  if (!entry) return true;
  if (entry.resetAt <= now) {
    passcodeFailures.delete(clientKey);
    return true;
  }
  return entry.count < 8;
}

export function recordPasscodeFailure(clientKey: string): void {
  const now = Date.now();
  const entry = passcodeFailures.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    passcodeFailures.set(clientKey, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function clearPasscodeFailures(clientKey: string): void {
  passcodeFailures.delete(clientKey);
}

export async function claimInitialAdminPasscode(passcode: string): Promise<void> {
  const caps = getPasscodeAuthCapabilities();
  if (!caps.canClaimFirstAdmin) {
    throw new Error('Owner passkey is already configured.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  const now = new Date().toISOString();
  adminAuthStore = {
    salt,
    passcodeHash: derived,
    claimedAt: now,
    updatedAt: now,
  };
  await writeAtomicJson(ADMIN_AUTH_FILE, 'admin-auth', adminAuthStore);
}

export function verifyPasscode(candidate: string): boolean {
  if (!candidate) return false;
  const envPasscode = process.env['ADMIN_MOD_PASSCODE']?.trim();
  if (envPasscode) {
    const a = sha256Buf(candidate);
    const b = sha256Buf(envPasscode);
    return crypto.timingSafeEqual(a, b);
  }
  if (!adminAuthStore) return false;
  const derived = crypto.scryptSync(candidate, adminAuthStore.salt, 64);
  const expected = Buffer.from(adminAuthStore.passcodeHash, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function getDiscordBotConfig(): { token: string; guildId: string } | null {
  const token = process.env['DISCORD_BOT_TOKEN']?.trim() ?? '';
  const guildId = process.env['DISCORD_GUILD_ID']?.trim() ?? '';
  if (!token || !guildId || !isValidDiscordSnowflake(guildId)) {
    return null;
  }
  return { token, guildId };
}

export async function getGuildOwnerId(): Promise<string | null> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return null;
  if (cachedOwnerId.guildId === cfg.guildId && Date.now() - cachedOwnerId.fetchedAt < 60_000) {
    return cachedOwnerId.ownerId;
  }
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (res.ok) {
      const guild = (await res.json()) as { owner_id?: string };
      const ownerId =
        typeof guild.owner_id === 'string' && isValidDiscordSnowflake(guild.owner_id)
          ? guild.owner_id
          : null;
      cachedOwnerId = { guildId: cfg.guildId, ownerId, fetchedAt: Date.now() };
      return ownerId;
    }
  } catch {
    // Non-fatal
  }
  return cachedOwnerId.guildId === cfg.guildId ? cachedOwnerId.ownerId : null;
}

export async function verifyDiscordUserAdmin(userId: string): Promise<{
  isAdmin: boolean;
  adminRole: 'owner' | 'admin' | 'member';
}> {
  if (!isValidDiscordSnowflake(userId)) {
    return { isAdmin: false, adminRole: 'member' };
  }

  const allowListRaw = process.env['ADMIN_DISCORD_USER_IDS']?.trim() ?? '';
  if (allowListRaw) {
    const ids = allowListRaw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => isValidDiscordSnowflake(s));
    if (ids.includes(userId)) {
      return { isAdmin: true, adminRole: 'owner' };
    }
  }

  const cfg = getDiscordBotConfig();
  if (!cfg) {
    return { isAdmin: false, adminRole: 'member' };
  }

  const headers = {
    Authorization: `Bot ${cfg.token}`,
    'User-Agent': 'MafiaRegistry/1.0',
  };

  try {
    const [guildRes, memberRes, rolesRes] = await Promise.all([
      fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}`, { headers }),
      fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/members/${userId}`, { headers }),
      fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/roles`, { headers }),
    ]);

    if (guildRes.ok) {
      const guild = (await guildRes.json()) as { owner_id?: string };
      if (guild.owner_id === userId) {
        cachedOwnerId = { guildId: cfg.guildId, ownerId: userId, fetchedAt: Date.now() };
        return { isAdmin: true, adminRole: 'owner' };
      }
    }

    if (memberRes.ok && rolesRes.ok) {
      const member = (await memberRes.json()) as { roles?: string[] };
      const roles = (await rolesRes.json()) as Array<{ id: string; permissions?: string }>;
      const memberRoleSet = new Set(Array.isArray(member.roles) ? member.roles : []);
      let combined = 0n;
      for (const role of roles) {
        if (role.id === cfg.guildId || memberRoleSet.has(role.id)) {
          try {
            combined |= BigInt(role.permissions || '0');
          } catch {
            // ignore malformed permission string
          }
        }
      }
      if ((combined & ADMINISTRATOR_BIT) === ADMINISTRATOR_BIT) {
        return { isAdmin: true, adminRole: 'admin' };
      }
    }
  } catch {
    // Non-fatal
  }

  return { isAdmin: false, adminRole: 'member' };
}

export async function verifyDiscordServerMembership(
  userId: string,
  accessToken?: string,
  fallbackGuildId?: string | null,
): Promise<{
  inServer: boolean;
  checked: boolean;
  guildId: string | null;
  memberNick: string | null;
}> {
  const envGuildId = process.env['DISCORD_GUILD_ID']?.trim() ?? '';
  const targetGuildId = isValidDiscordSnowflake(envGuildId)
    ? envGuildId
    : fallbackGuildId && isValidDiscordSnowflake(fallbackGuildId)
      ? fallbackGuildId
      : null;

  if (!isValidDiscordSnowflake(userId) || !targetGuildId) {
    return { inServer: false, checked: false, guildId: targetGuildId, memberNick: null };
  }

  if (isUserBlacklisted(userId)) {
    return { inServer: false, checked: true, guildId: targetGuildId, memberNick: null };
  }

  const botToken = process.env['DISCORD_BOT_TOKEN']?.trim() ?? '';
  if (botToken) {
    try {
      const memberRes = await fetch(
        `https://discord.com/api/v10/guilds/${targetGuildId}/members/${userId}`,
        {
          headers: {
            Authorization: `Bot ${botToken}`,
            'User-Agent': 'MafiaRegistry/1.0',
          },
        },
      );
      if (memberRes.ok) {
        const member = (await memberRes.json()) as { nick?: string | null };
        return {
          inServer: true,
          checked: true,
          guildId: targetGuildId,
          memberNick: typeof member.nick === 'string' && member.nick.trim() ? member.nick.trim() : null,
        };
      }
      if (memberRes.status === 404) {
        return { inServer: false, checked: true, guildId: targetGuildId, memberNick: null };
      }
    } catch {
      // Fall through to OAuth guilds check if bot lookup fails transiently
    }
  }

  if (accessToken) {
    try {
      const guildsRes = await fetch('https://discord.com/api/v10/users/@me/guilds?with_counts=false', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'User-Agent': 'MafiaRegistry/1.0',
        },
      });
      if (guildsRes.ok) {
        const guilds = (await guildsRes.json()) as Array<{ id?: string }>;
        const isMember = Array.isArray(guilds) && guilds.some((g) => g.id === targetGuildId);
        return { inServer: isMember, checked: true, guildId: targetGuildId, memberNick: null };
      }
    } catch {
      // Non-fatal
    }
  }

  return { inServer: false, checked: false, guildId: targetGuildId, memberNick: null };
}

function buildDiscordHeaders(token: string, reason?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bot ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'MafiaRegistry/1.0',
  };
  const cleanReason = cleanModText(reason, 450);
  if (cleanReason) {
    headers['X-Audit-Log-Reason'] = encodeURIComponent(cleanReason);
  }
  return headers;
}

async function parseDiscordError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string; code?: number };
    if (data?.message) {
      return `${data.message}${data.code ? ` (Discord ${data.code})` : ''}`;
    }
  } catch {
    // ignore parse error
  }
  return `${fallback} (HTTP ${res.status})`;
}

export async function discordPatchMember(
  userId: string,
  body: {
    mute?: boolean;
    deaf?: boolean;
    communication_disabled_until?: string | null;
    nick?: string | null;
    channel_id?: string | null;
  },
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
  if (body.channel_id && !isValidDiscordSnowflake(body.channel_id)) {
    throw new Error('Invalid Discord voice channel ID.');
  }
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/members/${userId}`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Discord moderation update failed'));
  }
}

export async function discordSetMemberRole(
  userId: string,
  roleId: string,
  assign: boolean,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
  if (!isValidDiscordSnowflake(roleId)) throw new Error('Invalid Discord role ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(
    `https://discord.com/api/v10/guilds/${cfg.guildId}/members/${userId}/roles/${roleId}`,
    {
      method: assign ? 'PUT' : 'DELETE',
      headers: buildDiscordHeaders(cfg.token, reason),
    },
  );
  if (!res.ok) {
    throw new Error(
      await parseDiscordError(
        res,
        assign ? 'Failed to assign Discord role' : 'Failed to remove Discord role',
      ),
    );
  }
}

export async function discordFetchGuildRoles(): Promise<DiscordGuildRole[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/roles`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      position: number;
      color: number;
      managed?: boolean;
    }>;
    return raw
      .filter((r) => isValidDiscordSnowflake(r.id) && r.id !== cfg.guildId && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map((r) => ({
        id: r.id,
        name: cleanModText(r.name, 64),
        position: r.position,
        color: r.color,
      }));
  } catch {
    return [];
  }
}

export async function discordFetchGuildVoiceChannels(): Promise<DiscordVoiceChannel[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/channels`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      type: number;
      position?: number;
    }>;
    return raw
      .filter((c) => isValidDiscordSnowflake(c.id) && (c.type === 2 || c.type === 13))
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((c) => ({
        id: c.id,
        name: cleanModText(c.name, 64),
        type: c.type,
        position: c.position ?? 0,
      }));
  } catch {
    return [];
  }
}

export async function discordFetchGuildTextChannels(): Promise<DiscordTextChannel[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/channels`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      type: number;
      position?: number;
      topic?: string | null;
      rate_limit_per_user?: number;
      permission_overwrites?: Array<{ id: string; type: number; allow: string; deny: string }>;
    }>;
    return raw
      .filter((c) => isValidDiscordSnowflake(c.id) && (c.type === 0 || c.type === 5))
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((c) => {
        const everyoneOverwrite = Array.isArray(c.permission_overwrites)
          ? c.permission_overwrites.find((ow) => ow.id === cfg.guildId)
          : undefined;
        let locked = false;
        if (everyoneOverwrite?.deny) {
          try {
            locked = (BigInt(everyoneOverwrite.deny) & SEND_MESSAGES_BIT) === SEND_MESSAGES_BIT;
          } catch {
            locked = false;
          }
        }
        return {
          id: c.id,
          name: cleanModText(c.name, 64),
          position: c.position ?? 0,
          rateLimitPerUser:
            typeof c.rate_limit_per_user === 'number' && Number.isFinite(c.rate_limit_per_user)
              ? Math.max(0, Math.round(c.rate_limit_per_user))
              : 0,
          topic: c.topic ? cleanModText(c.topic, 240) : null,
          locked,
        };
      });
  } catch {
    return [];
  }
}

export async function discordSetChannelSlowmode(
  channelId: string,
  seconds: number,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const clamped = Math.max(0, Math.min(21_600, Math.round(seconds)));
  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ rate_limit_per_user: clamped }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to update channel slowmode'));
  }
}

export async function discordSetChannelTopic(
  channelId: string,
  topic: string,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ topic: cleanModText(topic, 1024) }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to update channel topic'));
  }
}

export async function discordSetChannelLock(
  channelId: string,
  locked: boolean,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  let allowBits = 0n;
  let denyBits = 0n;

  const chRes = await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
    headers: {
      Authorization: `Bot ${cfg.token}`,
      'User-Agent': 'MafiaRegistry/1.0',
    },
  });
  if (chRes.ok) {
    const ch = (await chRes.json()) as {
      permission_overwrites?: Array<{ id: string; allow?: string; deny?: string }>;
    };
    const existing = Array.isArray(ch.permission_overwrites)
      ? ch.permission_overwrites.find((ow) => ow.id === cfg.guildId)
      : undefined;
    try {
      if (existing?.allow) allowBits = BigInt(existing.allow);
      if (existing?.deny) denyBits = BigInt(existing.deny);
    } catch {
      allowBits = 0n;
      denyBits = 0n;
    }
  }

  if (locked) {
    denyBits |= SEND_MESSAGES_BIT;
    allowBits &= ~SEND_MESSAGES_BIT;
  } else {
    denyBits &= ~SEND_MESSAGES_BIT;
  }

  const res = await fetch(
    `https://discord.com/api/v10/channels/${channelId}/permissions/${cfg.guildId}`,
    {
      method: 'PUT',
      headers: buildDiscordHeaders(cfg.token, reason),
      body: JSON.stringify({
        type: 0,
        allow: allowBits.toString(),
        deny: denyBits.toString(),
      }),
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to update channel lock permissions'));
  }
}

export async function discordCreateChannelInvite(
  channelId: string,
  maxAgeSeconds: number,
  maxUses: number,
  reason?: string,
): Promise<{ code: string; url: string; maxAge: number; maxUses: number }> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const clampedAge = Math.max(0, Math.min(604_800, Math.round(maxAgeSeconds)));
  const clampedUses = Math.max(0, Math.min(100, Math.round(maxUses)));

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/invites`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({
      max_age: clampedAge,
      max_uses: clampedUses,
      unique: true,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create Discord invite'));
  }
  const data = (await res.json()) as { code?: string };
  if (!data.code) {
    throw new Error('Discord did not return an invite code.');
  }
  return {
    code: data.code,
    url: `https://discord.gg/${data.code}`,
    maxAge: clampedAge,
    maxUses: clampedUses,
  };
}

export function formatDiscordEmbedObject(embed: DiscordEmbedPayload): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const title = cleanModText(embed.title, 256);
  const description = cleanMultilineModText(embed.description, 4000);
  const url = sanitizeSafeHttpUrl(embed.url, 500);
  const authorName = cleanModText(embed.authorName, 256);
  const footerText = cleanModText(embed.footerText, 2048);
  const thumbnailUrl = sanitizeSafeHttpUrl(embed.thumbnailUrl, 500);
  const imageUrl = sanitizeSafeHttpUrl(embed.imageUrl, 500);

  if (title) out['title'] = title;
  if (description) out['description'] = description;
  if (url) out['url'] = url;
  if (typeof embed.color === 'number' && Number.isFinite(embed.color)) {
    out['color'] = Math.max(0, Math.min(0xffffff, Math.round(embed.color)));
  }
  if (authorName) out['author'] = { name: authorName };
  if (footerText) out['footer'] = { text: footerText };
  if (thumbnailUrl) out['thumbnail'] = { url: thumbnailUrl };
  if (imageUrl) out['image'] = { url: imageUrl };
  if (embed.timestamp) out['timestamp'] = new Date().toISOString();

  if (Array.isArray(embed.fields) && embed.fields.length > 0) {
    const cleanFields = embed.fields
      .slice(0, 10)
      .map((f) => ({
        name: cleanModText(f.name, 256),
        value: cleanMultilineModText(f.value, 1024),
        inline: Boolean(f.inline),
      }))
      .filter((f) => f.name.length > 0 && f.value.length > 0);
    if (cleanFields.length > 0) {
      out['fields'] = cleanFields;
    }
  }
  return out;
}

export async function discordSendChannelMessage(
  channelId: string,
  payload: {
    content?: string;
    embed?: DiscordEmbedPayload | null;
    replyToMessageId?: string | null;
    suppressMentions?: boolean;
    poll?: {
      question: string;
      answers: string[];
      durationHours: number;
      allowMultiselect: boolean;
    } | null;
  },
): Promise<{ id: string; channelId: string; pinned: boolean }> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const body: Record<string, unknown> = {};
  const cleanContent = cleanMultilineModText(payload.content, 2000);
  if (cleanContent) body['content'] = cleanContent;

  if (payload.embed) {
    const formatted = formatDiscordEmbedObject(payload.embed);
    if (Object.keys(formatted).length > 0) {
      body['embeds'] = [formatted];
    }
  }

  if (payload.poll) {
    const question = cleanModText(payload.poll.question, 300);
    const answers = payload.poll.answers
      .map((a) => cleanModText(a, 55))
      .filter(Boolean)
      .slice(0, 10);
    if (question && answers.length >= 2) {
      body['poll'] = {
        question: { text: question },
        answers: answers.map((text) => ({ poll_media: { text } })),
        duration: Math.max(1, Math.min(168, Math.round(payload.poll.durationHours || 24))),
        allow_multiselect: Boolean(payload.poll.allowMultiselect),
      };
    }
  }

  if (payload.replyToMessageId && isValidDiscordSnowflake(payload.replyToMessageId)) {
    body['message_reference'] = {
      message_id: payload.replyToMessageId,
      fail_if_not_exists: false,
    };
  }

  if (payload.suppressMentions) {
    body['allowed_mentions'] = { parse: [] };
  }

  if (!body['content'] && !body['embeds'] && !body['poll']) {
    throw new Error('Provide a message, embed content, or poll options to send.');
  }

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to send bot message'));
  }
  const msg = (await res.json()) as { id: string; channel_id: string; pinned?: boolean };
  return {
    id: msg.id,
    channelId: msg.channel_id || channelId,
    pinned: Boolean(msg.pinned),
  };
}

export async function discordEditChannelMessage(
  channelId: string,
  messageId: string,
  payload: { content?: string; embed?: DiscordEmbedPayload | null },
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
    throw new Error('Valid Discord channel and message IDs are required.');
  }
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const body: Record<string, unknown> = {};
  if (payload.content !== undefined) {
    body['content'] = cleanMultilineModText(payload.content, 2000);
  }
  if (payload.embed) {
    const formatted = formatDiscordEmbedObject(payload.embed);
    if (Object.keys(formatted).length > 0) {
      body['embeds'] = [formatted];
    }
  }

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/${messageId}`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to edit bot message'));
  }
}

export async function discordDeleteChannelMessage(
  channelId: string,
  messageId: string,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
    throw new Error('Valid Discord channel and message IDs are required.');
  }
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/${messageId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to delete message'));
  }
}

export async function discordSetMessagePin(
  channelId: string,
  messageId: string,
  pinned: boolean,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
    throw new Error('Valid Discord channel and message IDs are required.');
  }
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/pins/${messageId}`, {
    method: pinned ? 'PUT' : 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, pinned ? 'Failed to pin message' : 'Failed to unpin message'));
  }
}

export async function discordSendDirectMessage(
  userId: string,
  payload: { content?: string; embed?: DiscordEmbedPayload | null },
): Promise<{ id: string; channelId: string }> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const dmRes = await fetch('https://discord.com/api/v10/users/@me/channels', {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token),
    body: JSON.stringify({ recipient_id: userId }),
  });
  if (!dmRes.ok) {
    throw new Error(await parseDiscordError(dmRes, 'Unable to open DM channel with member'));
  }
  const dmChannel = (await dmRes.json()) as { id?: string };
  if (!dmChannel.id) throw new Error('DM channel unavailable.');

  const result = await discordSendChannelMessage(dmChannel.id, {
    content: payload.content,
    embed: payload.embed,
  });
  return { id: result.id, channelId: dmChannel.id };
}

export async function discordFetchChannelMessages(
  channelId: string,
  limit = 25,
): Promise<DiscordChannelMessageItem[]> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const clamped = Math.max(1, Math.min(50, Math.round(limit)));
  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=${clamped}`, {
    headers: {
      Authorization: `Bot ${cfg.token}`,
      'User-Agent': 'MafiaRegistry/1.0',
    },
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to load channel messages'));
  }
  const raw = (await res.json()) as Array<{
    id: string;
    content?: string;
    timestamp: string;
    pinned?: boolean;
    author?: { id: string; username: string; global_name?: string | null; avatar?: string | null; bot?: boolean };
    embeds?: Array<{ title?: string }>;
  }>;

  return raw.map((m) => {
    const authorId = m.author?.id || '';
    const avatarHash = m.author?.avatar;
    const authorAvatarUrl =
      authorId && avatarHash
        ? `https://cdn.discordapp.com/avatars/${authorId}/${avatarHash}.${
            avatarHash.startsWith('a_') ? 'gif' : 'png'
          }?size=64`
        : null;
    const embeds = Array.isArray(m.embeds) ? m.embeds : [];
    return {
      id: m.id,
      authorId,
      authorName:
        cleanModText(m.author?.global_name, 64) ||
        cleanModText(m.author?.username, 64) ||
        'Unknown',
      authorAvatarUrl,
      isBot: Boolean(m.author?.bot),
      content: cleanMultilineModText(m.content || '', 600),
      embedCount: embeds.length,
      embedTitle: embeds[0]?.title ? cleanModText(embeds[0].title, 120) : null,
      pinned: Boolean(m.pinned),
      timestamp: m.timestamp,
    };
  });
}

export async function discordPurgeChannelMessages(
  channelId: string,
  count: number,
  reason?: string,
): Promise<number> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const clamped = Math.max(2, Math.min(100, Math.round(count)));
  const msgsRes = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=${clamped}`, {
    headers: {
      Authorization: `Bot ${cfg.token}`,
      'User-Agent': 'MafiaRegistry/1.0',
    },
  });
  if (!msgsRes.ok) {
    throw new Error(await parseDiscordError(msgsRes, 'Unable to read messages for purge'));
  }
  const batch = (await msgsRes.json()) as Array<{ id: string; timestamp: string }>;
  const fourteenDaysAgo = Date.now() - 13.9 * 86_400_000;
  const eligibleIds = batch
    .filter((m) => isValidDiscordSnowflake(m.id) && Date.parse(m.timestamp) > fourteenDaysAgo)
    .map((m) => m.id);

  if (eligibleIds.length === 0) {
    throw new Error('No messages newer than 14 days found to bulk purge.');
  }
  if (eligibleIds.length === 1) {
    await discordDeleteChannelMessage(channelId, eligibleIds[0], reason);
    return 1;
  }

  const delRes = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/bulk-delete`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ messages: eligibleIds }),
  });
  if (!delRes.ok) {
    throw new Error(await parseDiscordError(delRes, 'Failed to bulk delete channel messages'));
  }
  return eligibleIds.length;
}

export async function discordKickMember(userId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/members/${userId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Discord kick failed'));
  }
}

export async function discordBanMember(
  userId: string,
  deleteMessageSeconds: number,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const clampedSeconds = Math.max(0, Math.min(604_800, Math.round(deleteMessageSeconds)));
  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/bans/${userId}`, {
    method: 'PUT',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ delete_message_seconds: clampedSeconds }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Discord ban failed'));
  }
}

export async function discordUnbanMember(userId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/bans/${userId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Discord unban failed'));
  }
}

export async function discordFetchGuildBans(): Promise<{
  bans: DiscordBanItem[];
  error: string | null;
}> {
  const cfg = getDiscordBotConfig();
  if (!cfg) {
    return { bans: [], error: null };
  }
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/bans?limit=100`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) {
      return {
        bans: [],
        error: await parseDiscordError(res, 'Unable to read Discord server bans'),
      };
    }
    const raw = (await res.json()) as Array<{
      reason?: string | null;
      user?: { id: string; username: string; global_name?: string | null; avatar?: string | null };
    }>;
    const bans: DiscordBanItem[] = [];
    for (const item of raw) {
      if (!item.user || !isValidDiscordSnowflake(item.user.id)) continue;
      const avatarUrl = item.user.avatar
        ? `https://cdn.discordapp.com/avatars/${item.user.id}/${item.user.avatar}.${
            item.user.avatar.startsWith('a_') ? 'gif' : 'png'
          }?size=128`
        : null;
      bans.push({
        userId: item.user.id,
        username: cleanModText(item.user.username, 64),
        displayName:
          cleanModText(item.user.global_name, 64) || cleanModText(item.user.username, 64),
        avatarUrl,
        reason: item.reason ? cleanModText(item.reason, 240) : null,
      });
    }
    return { bans, error: null };
  } catch (err) {
    return {
      bans: [],
      error: err instanceof Error ? err.message : 'Failed to fetch Discord bans',
    };
  }
}

export async function discordAddMessageReaction(
  channelId: string,
  messageId: string,
  emoji: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
    throw new Error('Valid Discord channel and message IDs are required.');
  }
  const cleanEmoji = emoji.trim().slice(0, 64);
  if (!cleanEmoji) throw new Error('Emoji is required.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(
    `https://discord.com/api/v10/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(cleanEmoji)}/@me`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to add reaction'));
  }
}

export async function discordFetchReactionUsers(
  channelId: string,
  messageId: string,
  emoji: string,
): Promise<{ userIds: string[]; notFound: boolean }> {
  if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
    return { userIds: [], notFound: true };
  }
  const cleanEmoji = emoji.trim().slice(0, 64);
  if (!cleanEmoji) return { userIds: [], notFound: false };
  const cfg = getDiscordBotConfig();
  if (!cfg) return { userIds: [], notFound: false };

  const res = await fetch(
    `https://discord.com/api/v10/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(cleanEmoji)}?limit=100`,
    {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    },
  );
  if (res.status === 404) {
    return { userIds: [], notFound: true };
  }
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to read message reactions'));
  }
  const users = (await res.json()) as Array<{ id?: string; bot?: boolean }>;
  const userIds = users
    .filter((u) => u && !u.bot && typeof u.id === 'string' && isValidDiscordSnowflake(u.id))
    .map((u) => u.id as string);
  return { userIds, notFound: false };
}

export async function discordCreateMessageThread(
  channelId: string,
  messageId: string,
  name: string,
  reason?: string,
): Promise<{ id: string; name: string }> {
  if (!isValidDiscordSnowflake(channelId) || !isValidDiscordSnowflake(messageId)) {
    throw new Error('Valid Discord channel and message IDs are required.');
  }
  const cleanName = cleanModText(name, 100);
  if (!cleanName) throw new Error('Thread name is required.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(
    `https://discord.com/api/v10/channels/${channelId}/messages/${messageId}/threads`,
    {
      method: 'POST',
      headers: buildDiscordHeaders(cfg.token, reason),
      body: JSON.stringify({
        name: cleanName,
        auto_archive_duration: 1440,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create thread'));
  }
  const data = (await res.json()) as { id: string; name: string };
  return { id: data.id, name: data.name || cleanName };
}

export async function discordFetchBotNickname(): Promise<string | null> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/members/@me`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { nick?: string | null; user?: { username?: string } };
    return cleanModText(data.nick || data.user?.username || '', 32) || null;
  } catch {
    return null;
  }
}

export async function discordSetBotNickname(nick: string, reason?: string): Promise<string | null> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const cleaned = cleanModText(nick, 32);
  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/members/@me`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ nick: cleaned || null }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to update bot server nickname'));
  }
  return cleaned || null;
}

export async function discordCreateGuildChannel(
  name: string,
  type: 0 | 2,
  options: { topic?: string; rateLimitPerUser?: number; reason?: string } = {},
): Promise<{ id: string; name: string; type: number }> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const cleanName = cleanModText(name, 80).toLowerCase().replace(/\s+/g, '-').slice(0, 80);
  if (!cleanName) throw new Error('Channel name is required.');

  const body: Record<string, unknown> = {
    name: cleanName,
    type,
  };
  if (type === 0 && options.topic) {
    body['topic'] = cleanModText(options.topic, 1024);
  }
  if (type === 0 && typeof options.rateLimitPerUser === 'number') {
    body['rate_limit_per_user'] = Math.max(0, Math.min(21_600, Math.round(options.rateLimitPerUser)));
  }

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/channels`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, options.reason),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create channel'));
  }
  const ch = (await res.json()) as { id: string; name: string; type: number };
  return { id: ch.id, name: ch.name, type: ch.type };
}

export async function discordDeleteChannel(channelId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to delete channel'));
  }
}

export async function discordCreateGuildRole(
  name: string,
  colorHex: string,
  hoist: boolean,
  mentionable: boolean,
  reason?: string,
): Promise<DiscordGuildRole> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const cleanName = cleanModText(name, 64);
  if (!cleanName) throw new Error('Role name is required.');
  const color = /^#[0-9a-fA-F]{6}$/.test(colorHex.trim())
    ? Number.parseInt(colorHex.trim().slice(1), 16)
    : 0;

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/roles`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({
      name: cleanName,
      color,
      hoist: Boolean(hoist),
      mentionable: Boolean(mentionable),
    }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create role'));
  }
  const role = (await res.json()) as { id: string; name: string; position: number; color: number };
  return {
    id: role.id,
    name: role.name,
    position: role.position ?? 0,
    color: role.color ?? 0,
  };
}

export async function discordUpdateGuildRole(
  roleId: string,
  patch: { name?: string; colorHex?: string },
  reason?: string,
): Promise<DiscordGuildRole> {
  if (!isValidDiscordSnowflake(roleId)) throw new Error('Invalid Discord role ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    const cleanName = cleanModText(patch.name, 64);
    if (!cleanName) throw new Error('Role name cannot be empty.');
    body['name'] = cleanName;
  }
  if (patch.colorHex && /^#[0-9a-fA-F]{6}$/.test(patch.colorHex.trim())) {
    body['color'] = Number.parseInt(patch.colorHex.trim().slice(1), 16);
  }

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/roles/${roleId}`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to update role'));
  }
  const role = (await res.json()) as { id: string; name: string; position: number; color: number };
  return {
    id: role.id,
    name: role.name,
    position: role.position ?? 0,
    color: role.color ?? 0,
  };
}

export async function discordDeleteGuildRole(roleId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(roleId)) throw new Error('Invalid Discord role ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/roles/${roleId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to delete role'));
  }
}

export async function discordFetchGuildInvites(): Promise<DiscordInviteItem[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/invites`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      code: string;
      uses?: number;
      max_uses?: number;
      expires_at?: string | null;
      channel?: { id?: string; name?: string };
      inviter?: { username?: string; global_name?: string | null };
    }>;
    return raw
      .filter((i) => typeof i.code === 'string' && /^[a-zA-Z0-9-]+$/.test(i.code))
      .slice(0, 30)
      .map((i) => ({
        code: i.code,
        url: `https://discord.gg/${i.code}`,
        channelId: i.channel?.id || '',
        channelName: cleanModText(i.channel?.name || 'channel', 64),
        inviterName:
          cleanModText(i.inviter?.global_name || i.inviter?.username || 'System', 64),
        uses: typeof i.uses === 'number' ? i.uses : 0,
        maxUses: typeof i.max_uses === 'number' && i.max_uses > 0 ? i.max_uses : null,
        expiresAt: i.expires_at ?? null,
      }));
  } catch {
    return [];
  }
}

export async function discordDeleteInvite(code: string, reason?: string): Promise<void> {
  if (!/^[a-zA-Z0-9-]{2,32}$/.test(code)) throw new Error('Invalid Discord invite code.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to revoke invite'));
  }
}

export async function discordFetchScheduledEvents(): Promise<DiscordScheduledEventItem[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(
      `https://discord.com/api/v10/guilds/${cfg.guildId}/scheduled-events?with_user_count=true`,
      {
        headers: {
          Authorization: `Bot ${cfg.token}`,
          'User-Agent': 'MafiaRegistry/1.0',
        },
      },
    );
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      description?: string | null;
      scheduled_start_time: string;
      scheduled_end_time?: string | null;
      status: number;
      entity_type: number;
      channel_id?: string | null;
      entity_metadata?: { location?: string | null } | null;
      user_count?: number | null;
    }>;
    return raw.map((ev) => ({
      id: ev.id,
      name: cleanModText(ev.name, 100),
      description: ev.description ? cleanModText(ev.description, 400) : null,
      scheduledStartTime: ev.scheduled_start_time,
      scheduledEndTime: ev.scheduled_end_time ?? null,
      status: ev.status,
      entityType: ev.entity_type,
      channelId: ev.channel_id ?? null,
      location: ev.entity_metadata?.location ? cleanModText(ev.entity_metadata.location, 100) : null,
      userCount: typeof ev.user_count === 'number' ? ev.user_count : null,
    }));
  } catch {
    return [];
  }
}

export async function discordCreateScheduledEvent(payload: {
  name: string;
  description?: string;
  scheduledStartTime: string;
  scheduledEndTime?: string;
  channelId?: string | null;
  location?: string | null;
  reason?: string;
}): Promise<DiscordScheduledEventItem> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const name = cleanModText(payload.name, 100);
  if (!name) throw new Error('Event title is required.');

  const startMs = Date.parse(payload.scheduledStartTime);
  if (!Number.isFinite(startMs) || startMs <= Date.now() - 60_000) {
    throw new Error('Event start time must be a valid future date and time.');
  }

  const isVoice = Boolean(payload.channelId && isValidDiscordSnowflake(payload.channelId));
  const body: Record<string, unknown> = {
    name,
    description: cleanMultilineModText(payload.description || '', 1000) || undefined,
    scheduled_start_time: new Date(startMs).toISOString(),
    privacy_level: 2, // Guild Only
  };

  if (isVoice) {
    body['entity_type'] = 2; // Voice
    body['channel_id'] = payload.channelId;
  } else {
    const endMs = payload.scheduledEndTime
      ? Date.parse(payload.scheduledEndTime)
      : startMs + 2 * 3_600_000;
    body['entity_type'] = 3; // External
    body['scheduled_end_time'] = new Date(
      Number.isFinite(endMs) && endMs > startMs ? endMs : startMs + 2 * 3_600_000,
    ).toISOString();
    body['entity_metadata'] = {
      location: cleanModText(payload.location, 100) || 'MafiaRegistry Hall',
    };
  }

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/scheduled-events`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, payload.reason),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create scheduled server event'));
  }
  const ev = (await res.json()) as {
    id: string;
    name: string;
    description?: string | null;
    scheduled_start_time: string;
    scheduled_end_time?: string | null;
    status: number;
    entity_type: number;
    channel_id?: string | null;
    entity_metadata?: { location?: string | null } | null;
    user_count?: number | null;
  };
  return {
    id: ev.id,
    name: ev.name,
    description: ev.description ?? null,
    scheduledStartTime: ev.scheduled_start_time,
    scheduledEndTime: ev.scheduled_end_time ?? null,
    status: ev.status,
    entityType: ev.entity_type,
    channelId: ev.channel_id ?? null,
    location: ev.entity_metadata?.location ?? null,
    userCount: ev.user_count ?? null,
  };
}

export async function discordDeleteScheduledEvent(eventId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(eventId)) throw new Error('Invalid Discord event ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');

  const res = await fetch(
    `https://discord.com/api/v10/guilds/${cfg.guildId}/scheduled-events/${eventId}`,
    {
      method: 'DELETE',
      headers: buildDiscordHeaders(cfg.token, reason),
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to cancel scheduled event'));
  }
}

const DISCORD_AUDIT_LABELS: Record<number, string> = {
  1: 'Guild Updated',
  10: 'Channel Created',
  11: 'Channel Updated',
  12: 'Channel Deleted',
  13: 'Permission Overwrite Created',
  14: 'Permission Overwrite Updated',
  15: 'Permission Overwrite Deleted',
  20: 'Member Kicked',
  21: 'Members Pruned',
  22: 'Member Banned',
  23: 'Member Unbanned',
  24: 'Member Updated',
  25: 'Member Roles Updated',
  26: 'Member Voice Moved',
  27: 'Member Voice Disconnected',
  28: 'Bot Added',
  30: 'Role Created',
  31: 'Role Updated',
  32: 'Role Deleted',
  40: 'Invite Created',
  42: 'Invite Deleted',
  72: 'Message Deleted',
  73: 'Bulk Messages Deleted',
  74: 'Message Pinned',
  75: 'Message Unpinned',
  100: 'Event Created',
  101: 'Event Updated',
  102: 'Event Deleted',
  110: 'Thread Created',
  112: 'Thread Deleted',
};

export async function discordFetchNativeAuditLogs(limit = 30): Promise<DiscordNativeAuditItem[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const clamped = Math.max(5, Math.min(50, Math.round(limit)));
  const res = await fetch(
    `https://discord.com/api/v10/guilds/${cfg.guildId}/audit-logs?limit=${clamped}`,
    {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Unable to read Discord audit log'));
  }
  const data = (await res.json()) as {
    audit_log_entries?: Array<{
      id: string;
      action_type: number;
      user_id?: string | null;
      target_id?: string | null;
      reason?: string | null;
    }>;
    users?: Array<{ id: string; username?: string; global_name?: string | null }>;
  };

  const userMap = new Map<string, string>();
  for (const u of data.users ?? []) {
    userMap.set(u.id, cleanModText(u.global_name || u.username || u.id, 64));
  }

  return (data.audit_log_entries ?? []).map((entry) => {
    let createdAt: string | null = null;
    if (isValidDiscordSnowflake(entry.id)) {
      try {
        const ms = Number((BigInt(entry.id) >> 22n) + 1420070400000n);
        if (Number.isFinite(ms)) createdAt = new Date(ms).toISOString();
      } catch {
        createdAt = null;
      }
    }
    return {
      id: entry.id,
      actionType: entry.action_type,
      actionLabel: DISCORD_AUDIT_LABELS[entry.action_type] || `Action #${entry.action_type}`,
      actorName: (entry.user_id && userMap.get(entry.user_id)) || entry.user_id || 'System',
      targetId: entry.target_id ?? null,
      reason: entry.reason ? cleanModText(entry.reason, 200) : null,
      createdAt,
    };
  });
}

let cachedPublicEventsState: { events: DiscordScheduledEventItem[]; fetchedAt: number } = {
  events: [],
  fetchedAt: 0,
};

export async function getCachedPublicEvents(): Promise<DiscordScheduledEventItem[]> {
  if (!getDiscordBotConfig()) return [];
  const now = Date.now();
  if (now - cachedPublicEventsState.fetchedAt < 45_000) {
    return cachedPublicEventsState.events;
  }
  const all = await discordFetchScheduledEvents();
  const visible = all
    .filter((ev) => ev.status === 1 || ev.status === 2)
    .sort((a, b) => Date.parse(a.scheduledStartTime) - Date.parse(b.scheduledStartTime))
    .slice(0, 6);
  cachedPublicEventsState = { events: visible, fetchedAt: now };
  return visible;
}

function isDisallowedIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const v4 = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized;
  if (net.isIPv4(v4)) {
    const parts = v4.split('.').map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((p) => !Number.isFinite(p))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true;
    }
    return false;
  }
  return true;
}

async function fetchSafeEmojiDataUri(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  const maxBytes = 256 * 1024;
  if (/^data:image\/(png|jpeg|jpg|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    const base64Part = trimmed.split(',')[1] || '';
    const byteLen = Math.floor((base64Part.length * 3) / 4);
    if (byteLen > maxBytes || byteLen < 16) {
      throw new Error('Emoji image must be under 256 KB.');
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Provide a valid https:// PNG, JPG, or GIF image URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Emoji image URL must use https://.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '[::1]'
  ) {
    throw new Error('Internal or local URLs are not permitted.');
  }
  if (net.isIP(host) && isDisallowedIpAddress(host)) {
    throw new Error('Private or reserved IP addresses are not permitted.');
  }
  const resolved = await dns.lookup(host, { all: true }).catch(() => []);
  if (resolved.length === 0 || resolved.some((addr) => isDisallowedIpAddress(addr.address))) {
    throw new Error('Unable to verify a public destination host for the emoji image.');
  }

  const res = await fetch(parsed.toString(), {
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'MafiaRegistry/1.0' },
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch emoji image (HTTP ${res.status}).`);
  }
  const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (
    contentType !== 'image/png' &&
    contentType !== 'image/jpeg' &&
    contentType !== 'image/gif' &&
    contentType !== 'image/webp'
  ) {
    throw new Error('Emoji image URL must return PNG, JPG, GIF, or WEBP.');
  }
  const declaredLen = Number(res.headers.get('content-length') || 0);
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new Error('Emoji image exceeds Discord 256 KB limit.');
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength === 0 || buf.byteLength > maxBytes) {
    throw new Error('Emoji image must be between 1 byte and 256 KB.');
  }
  return `data:${contentType};base64,${buf.toString('base64')}`;
}

export async function discordFetchGuildGovernance(): Promise<GuildGovernanceInfo | null> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return null;
    const g = (await res.json()) as {
      name?: string;
      verification_level?: number;
      default_message_notifications?: number;
      explicit_content_filter?: number;
    };
    return {
      name: cleanModText(g.name, 100) || 'Discord Server',
      verificationLevel: typeof g.verification_level === 'number' ? g.verification_level : 0,
      defaultMessageNotifications:
        typeof g.default_message_notifications === 'number' ? g.default_message_notifications : 0,
      explicitContentFilter:
        typeof g.explicit_content_filter === 'number' ? g.explicit_content_filter : 0,
    };
  } catch {
    return null;
  }
}

export async function discordUpdateGuildGovernance(
  patch: {
    name?: string;
    verificationLevel?: number;
    defaultMessageNotifications?: number;
    explicitContentFilter?: number;
  },
  reason?: string,
): Promise<GuildGovernanceInfo> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    const cleanName = cleanModText(patch.name, 100);
    if (cleanName.length < 2) throw new Error('Server name must be at least 2 characters.');
    body['name'] = cleanName;
  }
  if (typeof patch.verificationLevel === 'number' && Number.isFinite(patch.verificationLevel)) {
    body['verification_level'] = Math.max(0, Math.min(4, Math.round(patch.verificationLevel)));
  }
  if (
    typeof patch.defaultMessageNotifications === 'number' &&
    Number.isFinite(patch.defaultMessageNotifications)
  ) {
    body['default_message_notifications'] = patch.defaultMessageNotifications === 1 ? 1 : 0;
  }
  if (typeof patch.explicitContentFilter === 'number' && Number.isFinite(patch.explicitContentFilter)) {
    body['explicit_content_filter'] = Math.max(0, Math.min(2, Math.round(patch.explicitContentFilter)));
  }

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}`, {
    method: 'PATCH',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to update Discord server settings'));
  }
  const g = (await res.json()) as {
    name: string;
    verification_level: number;
    default_message_notifications: number;
    explicit_content_filter: number;
  };
  return {
    name: cleanModText(g.name, 100),
    verificationLevel: g.verification_level ?? 0,
    defaultMessageNotifications: g.default_message_notifications ?? 0,
    explicitContentFilter: g.explicit_content_filter ?? 0,
  };
}

export async function discordFetchGuildEmojis(): Promise<DiscordEmojiItem[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/emojis`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      animated?: boolean;
      available?: boolean;
    }>;
    return raw
      .filter((e) => e && isValidDiscordSnowflake(e.id) && e.available !== false)
      .slice(0, 60)
      .map((e) => {
        const animated = Boolean(e.animated);
        return {
          id: e.id,
          name: cleanModText(e.name, 32),
          animated,
          imageUrl: `https://cdn.discordapp.com/emojis/${e.id}.${animated ? 'gif' : 'png'}?size=96`,
        };
      });
  } catch {
    return [];
  }
}

export async function discordCreateGuildEmoji(payload: {
  name: string;
  imageUrl: string;
  reason?: string;
}): Promise<DiscordEmojiItem> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const name = cleanModText(payload.name, 32).replace(/[^a-zA-Z0-9_]/g, '_');
  if (name.length < 2) {
    throw new Error('Emoji name must be at least 2 alphanumeric or underscore characters.');
  }
  const imageDataUri = await fetchSafeEmojiDataUri(payload.imageUrl);
  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/emojis`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, payload.reason),
    body: JSON.stringify({ name, image: imageDataUri }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to upload custom emoji'));
  }
  const e = (await res.json()) as { id: string; name: string; animated?: boolean };
  const animated = Boolean(e.animated);
  return {
    id: e.id,
    name: cleanModText(e.name, 32),
    animated,
    imageUrl: `https://cdn.discordapp.com/emojis/${e.id}.${animated ? 'gif' : 'png'}?size=96`,
  };
}

export async function discordDeleteGuildEmoji(emojiId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(emojiId)) throw new Error('Invalid Discord emoji ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/emojis/${emojiId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to delete guild emoji'));
  }
}

export async function discordFetchAutoModRules(): Promise<DiscordAutoModRuleItem[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/auto-moderation/rules`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      enabled: boolean;
      trigger_type: number;
      trigger_metadata?: {
        keyword_filter?: string[];
        mention_total_limit?: number;
      };
      actions?: Array<{
        type: number;
        metadata?: { channel_id?: string; duration_seconds?: number };
      }>;
    }>;
    return raw.map((rule) => {
      const actions = Array.isArray(rule.actions) ? rule.actions : [];
      const timeoutAct = actions.find((a) => a.type === 3);
      const alertAct = actions.find((a) => a.type === 2);
      return {
        id: rule.id,
        name: cleanModText(rule.name, 100),
        enabled: Boolean(rule.enabled),
        triggerType: rule.trigger_type,
        keywordFilter: Array.isArray(rule.trigger_metadata?.keyword_filter)
          ? rule.trigger_metadata!.keyword_filter.slice(0, 25)
          : [],
        mentionTotalLimit:
          typeof rule.trigger_metadata?.mention_total_limit === 'number'
            ? rule.trigger_metadata.mention_total_limit
            : null,
        timeoutSeconds: timeoutAct?.metadata?.duration_seconds ?? null,
        alertChannelId: alertAct?.metadata?.channel_id ?? null,
      };
    });
  } catch {
    return [];
  }
}

export async function discordCreateAutoModRule(payload: {
  name: string;
  mode: 'keyword' | 'mention_spam';
  keywords?: string[];
  mentionLimit?: number;
  timeoutSeconds?: number;
  alertChannelId?: string | null;
  reason?: string;
}): Promise<DiscordAutoModRuleItem> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const name = cleanModText(payload.name, 100);
  if (!name) throw new Error('AutoMod rule name is required.');

  const actions: Array<Record<string, unknown>> = [{ type: 1 }];
  if (payload.alertChannelId && isValidDiscordSnowflake(payload.alertChannelId)) {
    actions.push({ type: 2, metadata: { channel_id: payload.alertChannelId } });
  }
  if (payload.timeoutSeconds && payload.timeoutSeconds >= 10) {
    actions.push({
      type: 3,
      metadata: { duration_seconds: Math.min(2_419_200, Math.round(payload.timeoutSeconds)) },
    });
  }

  let triggerType = 1;
  let triggerMetadata: Record<string, unknown>;
  if (payload.mode === 'mention_spam') {
    triggerType = 5;
    const limit = Math.max(2, Math.min(50, Math.round(payload.mentionLimit || 6)));
    triggerMetadata = { mention_total_limit: limit, mention_raid_protection_enabled: true };
  } else {
    const cleanKeywords = (payload.keywords ?? [])
      .map((k) => cleanModText(k, 60))
      .filter(Boolean)
      .slice(0, 40);
    if (cleanKeywords.length === 0) {
      throw new Error('Provide at least one blocked keyword or phrase.');
    }
    triggerMetadata = { keyword_filter: cleanKeywords };
  }

  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/auto-moderation/rules`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, payload.reason),
    body: JSON.stringify({
      name,
      event_type: 1,
      trigger_type: triggerType,
      trigger_metadata: triggerMetadata,
      actions,
      enabled: true,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create Discord AutoMod rule'));
  }
  const r = (await res.json()) as {
    id: string;
    name: string;
    enabled: boolean;
    trigger_type: number;
    trigger_metadata?: { keyword_filter?: string[]; mention_total_limit?: number };
  };
  return {
    id: r.id,
    name: cleanModText(r.name, 100),
    enabled: Boolean(r.enabled),
    triggerType: r.trigger_type,
    keywordFilter: r.trigger_metadata?.keyword_filter ?? [],
    mentionTotalLimit: r.trigger_metadata?.mention_total_limit ?? null,
    timeoutSeconds: payload.timeoutSeconds || null,
    alertChannelId: payload.alertChannelId || null,
  };
}

export async function discordToggleAutoModRule(
  ruleId: string,
  enabled: boolean,
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(ruleId)) throw new Error('Invalid AutoMod rule ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const res = await fetch(
    `https://discord.com/api/v10/guilds/${cfg.guildId}/auto-moderation/rules/${ruleId}`,
    {
      method: 'PATCH',
      headers: buildDiscordHeaders(cfg.token, reason),
      body: JSON.stringify({ enabled: Boolean(enabled) }),
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to toggle AutoMod rule'));
  }
}

export async function discordDeleteAutoModRule(ruleId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(ruleId)) throw new Error('Invalid AutoMod rule ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const res = await fetch(
    `https://discord.com/api/v10/guilds/${cfg.guildId}/auto-moderation/rules/${ruleId}`,
    {
      method: 'DELETE',
      headers: buildDiscordHeaders(cfg.token, reason),
    },
  );
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to delete AutoMod rule'));
  }
}

export async function discordFetchGuildWebhooks(
  textChannels?: DiscordTextChannel[],
): Promise<DiscordWebhookItem[]> {
  const cfg = getDiscordBotConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/webhooks`, {
      headers: {
        Authorization: `Bot ${cfg.token}`,
        'User-Agent': 'MafiaRegistry/1.0',
      },
    });
    if (!res.ok) return [];
    const chMap = new Map((textChannels ?? []).map((c) => [c.id, c.name]));
    const raw = (await res.json()) as Array<{
      id: string;
      name?: string | null;
      channel_id?: string | null;
      avatar?: string | null;
      type?: number;
    }>;
    return raw
      .filter((w) => w && isValidDiscordSnowflake(w.id) && w.channel_id && (w.type === 1 || !w.type))
      .slice(0, 40)
      .map((w) => ({
        id: w.id,
        name: cleanModText(w.name || 'Webhook', 80),
        channelId: w.channel_id || '',
        channelName: chMap.get(w.channel_id || '') || w.channel_id || 'channel',
        avatarUrl:
          w.avatar && isValidDiscordSnowflake(w.id)
            ? `https://cdn.discordapp.com/avatars/${w.id}/${w.avatar}.png?size=64`
            : null,
      }));
  } catch {
    return [];
  }
}

export async function discordCreateChannelWebhook(
  channelId: string,
  name: string,
  reason?: string,
): Promise<DiscordWebhookItem> {
  if (!isValidDiscordSnowflake(channelId)) throw new Error('Invalid Discord channel ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const cleanName = cleanModText(name, 80);
  if (!cleanName) throw new Error('Webhook name is required.');

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/webhooks`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ name: cleanName }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to create Discord webhook'));
  }
  const w = (await res.json()) as { id: string; name: string; channel_id: string };
  return {
    id: w.id,
    name: cleanModText(w.name, 80),
    channelId: w.channel_id || channelId,
    channelName: channelId,
    avatarUrl: null,
  };
}

export async function discordExecuteGuildWebhookTest(
  webhookId: string,
  content: string,
  senderName?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(webhookId)) throw new Error('Invalid Discord webhook ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const listRes = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/webhooks`, {
    headers: {
      Authorization: `Bot ${cfg.token}`,
      'User-Agent': 'MafiaRegistry/1.0',
    },
  });
  if (!listRes.ok) {
    throw new Error(await parseDiscordError(listRes, 'Unable to look up guild webhooks'));
  }
  const raw = (await listRes.json()) as Array<{ id: string; token?: string; name?: string }>;
  const target = raw.find((w) => w.id === webhookId);
  if (!target?.token) {
    throw new Error('Webhook token is unavailable (only incoming channel webhooks can be triggered).');
  }
  const cleanBody = cleanMultilineModText(content, 1800) || 'MafiaRegistry webhook signal verified.';
  const postRes = await fetch(
    `https://discord.com/api/v10/webhooks/${target.id}/${target.token}?wait=true`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: cleanBody,
        username: cleanModText(senderName || target.name || 'MafiaRegistry Dispatch', 80),
      }),
    },
  );
  if (!postRes.ok) {
    throw new Error(await parseDiscordError(postRes, 'Webhook test dispatch failed'));
  }
}

export async function discordDeleteGuildWebhook(webhookId: string, reason?: string): Promise<void> {
  if (!isValidDiscordSnowflake(webhookId)) throw new Error('Invalid Discord webhook ID.');
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const res = await fetch(`https://discord.com/api/v10/webhooks/${webhookId}`, {
    method: 'DELETE',
    headers: buildDiscordHeaders(cfg.token, reason),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to delete webhook'));
  }
}

export async function discordPreviewGuildPrune(days: number): Promise<number> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const clamped = Math.max(1, Math.min(30, Math.round(days)));
  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/prune?days=${clamped}`, {
    headers: {
      Authorization: `Bot ${cfg.token}`,
      'User-Agent': 'MafiaRegistry/1.0',
    },
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to preview inactive member prune'));
  }
  const data = (await res.json()) as { pruned?: number | null };
  return typeof data.pruned === 'number' ? data.pruned : 0;
}

export async function discordExecuteGuildPrune(days: number, reason?: string): Promise<number> {
  const cfg = getDiscordBotConfig();
  if (!cfg) throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are not configured.');
  const clamped = Math.max(1, Math.min(30, Math.round(days)));
  const res = await fetch(`https://discord.com/api/v10/guilds/${cfg.guildId}/prune`, {
    method: 'POST',
    headers: buildDiscordHeaders(cfg.token, reason),
    body: JSON.stringify({ days: clamped, compute_prune_count: true }),
  });
  if (!res.ok) {
    throw new Error(await parseDiscordError(res, 'Failed to execute guild prune'));
  }
  const data = (await res.json()) as { pruned?: number | null };
  return typeof data.pruned === 'number' ? data.pruned : 0;
}
