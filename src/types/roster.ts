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

export interface ServerAnnouncement {
  title: string;
  body: string;
  updatedBy: string;
  updatedAt: string;
}

export interface CustomRuleItem {
  id: string;
  title: string;
  summary: string;
  detail: string;
}

export interface CommunityTributeItem {
  id: string;
  authorName: string;
  targetMemberId: string | null;
  targetMemberName: string | null;
  message: string;
  pinned: boolean;
  createdAt: string;
}

export interface CommunityPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface CommunityPollItem {
  id: string;
  question: string;
  options: CommunityPollOption[];
  closed: boolean;
  createdBy: string;
  createdAt: string;
}

export type CommunitySuggestionCategory = 'event' | 'discord' | 'website' | 'general';
export type CommunitySuggestionStatus = 'open' | 'planned' | 'done';

export interface CommunitySuggestionItem {
  id: string;
  title: string;
  category: CommunitySuggestionCategory;
  authorName: string;
  votes: number;
  status: CommunitySuggestionStatus;
  createdAt: string;
}

export type CommunityCheckInMood = 'lfg' | 'voice' | 'mafia' | 'chill' | 'studying';

export interface CommunityCheckInItem {
  id: string;
  name: string;
  mood: CommunityCheckInMood;
  note: string;
  memberId: string | null;
  createdAt: string;
}

export interface CommunityHallPayload {
  salutes: Record<string, number>;
  tributes: CommunityTributeItem[];
  polls: CommunityPollItem[];
  suggestions?: CommunitySuggestionItem[];
  checkIns?: CommunityCheckInItem[];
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
  customRules?: CustomRuleItem[] | null;
  activityStats?: ActivityStats | null;
  publicEvents?: DiscordScheduledEventItem[];
  members: SyndicateMember[];
}

export interface AdminSessionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  inServer?: boolean;
  adminRole: 'owner' | 'admin' | 'passkey' | 'member';
  authMethod: 'discord_oauth' | 'passkey';
}

export interface AuthStatusPayload {
  connected: boolean;
  isAdmin: boolean;
  inServer?: boolean;
  canAccessHall?: boolean;
  user: AdminSessionUser | null;
  discordOAuthConfigured: boolean;
  passcodeConfigured: boolean;
  canClaimFirstAdmin: boolean;
}

export interface MemberModState {
  inVoice: boolean;
  voiceChannelId?: string | null;
  voiceChannelName: string | null;
  serverMuted: boolean;
  serverDeafened: boolean;
  communicationDisabledUntil: string | null;
  isBlacklisted: boolean;
  warningCount?: number;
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

export interface DiscordEmbedDraft {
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
  embed: DiscordEmbedDraft;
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

export type ScheduledDispatchRecurrence = 'once' | '6h' | '12h' | '24h' | '7d';

export interface ScheduledDispatchEntry {
  id: string;
  channelId: string;
  channelName: string;
  content: string;
  embed: DiscordEmbedDraft | null;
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
  lastSyncedAt: string | null;
  grantedCount: number;
  createdBy: string;
  createdAt: string;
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

export type ModAuditAction =
  | 'mute'
  | 'unmute'
  | 'deafen'
  | 'undeafen'
  | 'vc_disconnect'
  | 'vc_move'
  | 'vc_room_mute'
  | 'vc_room_unmute'
  | 'vc_room_disconnect'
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
  | 'channel_lock'
  | 'raid_lockdown'
  | 'channel_topic'
  | 'channel_purge'
  | 'channel_create'
  | 'channel_delete'
  | 'role_create'
  | 'role_update'
  | 'role_delete'
  | 'invite_create'
  | 'invite_revoke'
  | 'event_create'
  | 'event_delete'
  | 'guild_update'
  | 'automod_rule'
  | 'emoji_manage'
  | 'webhook_manage'
  | 'prune_members'
  | 'rules_update'
  | 'staff_note_add'
  | 'staff_note_remove'
  | 'bot_message'
  | 'bot_embed'
  | 'bot_poll'
  | 'bot_dm'
  | 'bot_broadcast'
  | 'bot_schedule'
  | 'bot_react'
  | 'thread_create'
  | 'bot_nick'
  | 'bot_welcome_config'
  | 'bot_responder'
  | 'bot_reaction_role'
  | 'bot_sticky'
  | 'message_edit'
  | 'message_delete'
  | 'message_pin';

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

export interface ModOverviewPayload {
  botConfigured: boolean;
  botNickname: string | null;
  guildId: string | null;
  ownerId: string | null;
  guildGovernance: GuildGovernanceInfo | null;
  memberModStates: Record<string, MemberModState>;
  roles: DiscordGuildRole[];
  voiceChannels: DiscordVoiceChannel[];
  textChannels: DiscordTextChannel[];
  warnings: ModWarningEntry[];
  staffNotes: StaffNoteEntry[];
  customRules: CustomRuleItem[] | null;
  announcement: ServerAnnouncement | null;
  blacklist: BlacklistEntry[];
  bans: DiscordBanItem[];
  bansError: string | null;
  auditLog: ModAuditEntry[];
  botDispatches: BotDispatchEntry[];
  botTemplates: BotEmbedTemplate[];
  scheduledDispatches: ScheduledDispatchEntry[];
  welcomeConfig: BotWelcomeConfig;
  autoResponders: BotAutoResponderRule[];
  reactionRolePanels: BotReactionRolePanel[];
  stickyMessages: BotStickyMessageRule[];
  invites: DiscordInviteItem[];
  scheduledEvents: DiscordScheduledEventItem[];
  emojis: DiscordEmojiItem[];
  autoModRules: DiscordAutoModRuleItem[];
  webhooks: DiscordWebhookItem[];
  tempRoles: TempRoleAssignment[];
}
