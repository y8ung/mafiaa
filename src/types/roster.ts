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
