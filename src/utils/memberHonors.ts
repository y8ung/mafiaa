import type { SyndicateMember } from '../types/roster';

export type HonorId = 'high_council' | 'veteran' | 'voice_sentinel' | 'grand_orator' | 'live_voice';

export function getMemberHonors(member: SyndicateMember, nowMs = Date.now()): HonorId[] {
  const honors: HonorId[] = [];

  if (member.rankOrder > 0 && member.rankOrder <= 2) {
    honors.push('high_council');
  }

  if (member.joinedAt) {
    const joinedMs = new Date(member.joinedAt).getTime();
    if (!Number.isNaN(joinedMs)) {
      const days = Math.floor((nowMs - joinedMs) / 86_400_000);
      if (days >= 180) {
        honors.push('veteran');
      }
    }
  }

  const totalVoice =
    member.voiceMinutesTotal ??
    member.voiceMinutesMonth ??
    member.voiceMinutesWeek ??
    member.voiceMinutesToday ??
    0;
  if (totalVoice >= 600) {
    honors.push('voice_sentinel');
  }

  const totalMsgs =
    member.messagesTotal ??
    member.messagesMonth ??
    member.messagesWeek ??
    member.messagesToday ??
    0;
  if (totalMsgs >= 500) {
    honors.push('grand_orator');
  }

  if (member.inVoice) {
    honors.push('live_voice');
  }

  return honors;
}
