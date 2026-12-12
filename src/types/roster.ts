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

export interface ActivityLeader {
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
  topActive: ActivityLeader[];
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

export interface AdminSessionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  adminRole: 'owner' | 'admin' | 'passkey' | 'member';
  authMethod: 'discord_oauth' | 'passkey';
}

export interface AuthStatusPayload {
  connected: boolean;
  isAdmin: boolean;
  user: AdminSessionUser | null;
  discordOAuthConfigured: boolean;
  passcodeConfigured: boolean;
  canClaimFirstAdmin: boolean;
}

export interface MemberModState {
  inVoice: boolean;
  voiceChannelName: string | null;
  serverMuted: boolean;
  serverDeafened: boolean;
  communicationDisabledUntil: string | null;
  isBlacklisted: boolean;
}

export interface BlacklistEntry {
  userId: string;
  username: string | null;
  displayName: string | null;
  reason: string;
  addedBy: string;
  addedAt: string;
  autoBan: boolean;
}

export interface DiscordBanItem {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reason: string | null;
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

export interface ModOverviewPayload {
  botConfigured: boolean;
  guildId: string | null;
  ownerId: string | null;
  memberModStates: Record<string, MemberModState>;
  blacklist: BlacklistEntry[];
  bans: DiscordBanItem[];
  bansError: string | null;
  auditLog: ModAuditEntry[];
}
