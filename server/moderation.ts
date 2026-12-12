import crypto from 'node:crypto';
import fs from 'node:fs/promises';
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

export interface ModAuditEntry {
  id: string;
  action:
    | 'mute'
    | 'unmute'
    | 'deafen'
    | 'undeafen'
    | 'timeout'
    | 'untimeout'
    | 'kick'
    | 'ban'
    | 'unban'
    | 'blacklist_add'
    | 'blacklist_remove';
  targetId: string;
  targetName: string;
  actorName: string;
  reason: string | null;
  detail: string | null;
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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BLACKLIST_FILE = path.resolve(DATA_DIR, 'blacklist.json');
const AUDIT_FILE = path.resolve(DATA_DIR, 'mod-audit.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');

const ADMINISTRATOR_BIT = 0x8n;
const MAX_AUDIT_ENTRIES = 250;

let blacklistStore: BlacklistStore = { guildId: null, updatedAt: null, entries: [] };
let modAuditStore: ModAuditStore = { updatedAt: null, entries: [] };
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
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AdminAuthStore;
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.passcodeHash === 'string') {
      adminAuthStore = parsed;
    }
  } catch {
    // No stored admin passkey hash
  }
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
  body: { mute?: boolean; deaf?: boolean; communication_disabled_until?: string | null },
  reason?: string,
): Promise<void> {
  if (!isValidDiscordSnowflake(userId)) throw new Error('Invalid Discord user ID.');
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
