import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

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
  suggestions: CommunitySuggestionItem[];
  checkIns: CommunityCheckInItem[];
}

interface CommunityHallStore extends CommunityHallPayload {
  updatedAt: string | null;
  pollVoters: Record<string, string[]>;
  suggestionVoters: Record<string, string[]>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const COMMUNITY_FILE = path.resolve(DATA_DIR, 'community-hall.json');
const MAX_TRIBUTES = 80;
const MAX_POLLS = 16;
const MAX_SUGGESTIONS = 48;
const MAX_CHECKINS = 24;
const CHECKIN_TTL_MS = 6 * 60 * 60 * 1000;

function cleanLine(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function createStarterPoll(): CommunityPollItem {
  return {
    id: 'starter-gathering-poll',
    question: 'Next Family Gathering Format',
    options: [
      { id: 'opt-voice', label: 'Late-Night Voice Lounge', votes: 0 },
      { id: 'opt-games', label: 'Team Game Night', votes: 0 },
      { id: 'opt-cinema', label: 'Cinema & Stream Watch', votes: 0 },
      { id: 'opt-council', label: 'Open Council & Q&A', votes: 0 },
    ],
    closed: false,
    createdBy: 'Registry Archive',
    createdAt: new Date().toISOString(),
  };
}

let store: CommunityHallStore = {
  updatedAt: null,
  salutes: {},
  tributes: [],
  polls: [createStarterPoll()],
  suggestions: [],
  checkIns: [],
  pollVoters: {},
  suggestionVoters: {},
};

let writeChain: Promise<void> = Promise.resolve();

async function persistCommunityStore(): Promise<void> {
  const snapshot: CommunityHallStore = {
    updatedAt: store.updatedAt,
    salutes: { ...store.salutes },
    tributes: [...store.tributes],
    polls: store.polls.map((p) => ({
      ...p,
      options: p.options.map((o) => ({ ...o })),
    })),
    suggestions: store.suggestions.map((s) => ({ ...s })),
    checkIns: store.checkIns.map((c) => ({ ...c })),
    pollVoters: Object.fromEntries(
      Object.entries(store.pollVoters).map(([k, v]) => [k, [...v]]),
    ),
    suggestionVoters: Object.fromEntries(
      Object.entries(store.suggestionVoters).map(([k, v]) => [k, [...v]]),
    ),
  };

  writeChain = writeChain
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = path.resolve(DATA_DIR, `community-hall.${crypto.randomUUID()}.tmp`);
      if (!tmp.startsWith(DATA_DIR + path.sep) || !COMMUNITY_FILE.startsWith(DATA_DIR + path.sep)) {
        throw new Error('Invalid storage path');
      }
      await fs.writeFile(tmp, JSON.stringify(snapshot, null, 2), 'utf8');
      await fs.rename(tmp, COMMUNITY_FILE);
    })
    .catch(() => {
      // Ignore transient disk errors
    });

  return writeChain;
}

export async function loadCommunityStore(): Promise<void> {
  try {
    const raw = await fs.readFile(COMMUNITY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CommunityHallStore>;
    if (!parsed || typeof parsed !== 'object') return;

    const salutes: Record<string, number> = {};
    if (parsed.salutes && typeof parsed.salutes === 'object') {
      for (const [k, v] of Object.entries(parsed.salutes)) {
        if (/^\d{17,20}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
          salutes[k] = Math.min(1_000_000, Math.floor(v));
        }
      }
    }

    const tributes: CommunityTributeItem[] = Array.isArray(parsed.tributes)
      ? parsed.tributes
          .filter(
            (t): t is CommunityTributeItem =>
              Boolean(t) &&
              typeof t.id === 'string' &&
              typeof t.message === 'string' &&
              typeof t.createdAt === 'string',
          )
          .slice(0, MAX_TRIBUTES)
      : [];

    const polls: CommunityPollItem[] =
      Array.isArray(parsed.polls) && parsed.polls.length > 0
        ? parsed.polls
            .filter(
              (p): p is CommunityPollItem =>
                Boolean(p) &&
                typeof p.id === 'string' &&
                typeof p.question === 'string' &&
                Array.isArray(p.options) &&
                p.options.length >= 2,
            )
            .slice(0, MAX_POLLS)
        : [createStarterPoll()];

    const pollVoters: Record<string, string[]> = {};
    if (parsed.pollVoters && typeof parsed.pollVoters === 'object') {
      for (const [pollId, list] of Object.entries(parsed.pollVoters)) {
        if (Array.isArray(list)) {
          pollVoters[pollId] = list
            .filter((item): item is string => typeof item === 'string')
            .slice(-500);
        }
      }
    }

    const suggestionVoters: Record<string, string[]> = {};
    if (parsed.suggestionVoters && typeof parsed.suggestionVoters === 'object') {
      for (const [sugId, list] of Object.entries(parsed.suggestionVoters)) {
        if (Array.isArray(list)) {
          suggestionVoters[sugId] = list
            .filter((item): item is string => typeof item === 'string')
            .slice(-500);
        }
      }
    }

    const suggestions: CommunitySuggestionItem[] = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter(
            (s): s is CommunitySuggestionItem =>
              Boolean(s) && typeof s.id === 'string' && typeof s.title === 'string',
          )
          .slice(0, MAX_SUGGESTIONS)
      : [];

    const cutoff = Date.now() - CHECKIN_TTL_MS;
    const checkIns: CommunityCheckInItem[] = Array.isArray(parsed.checkIns)
      ? parsed.checkIns
          .filter(
            (c): c is CommunityCheckInItem =>
              Boolean(c) &&
              typeof c.id === 'string' &&
              typeof c.name === 'string' &&
              typeof c.createdAt === 'string' &&
              Date.parse(c.createdAt) >= cutoff,
          )
          .slice(0, MAX_CHECKINS)
      : [];

    store = {
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      salutes,
      tributes,
      polls,
      suggestions,
      checkIns,
      pollVoters,
      suggestionVoters,
    };
  } catch {
    // Initialize with starter poll cleanly if no prior file
  }
}

export function getPublicCommunityHall(): CommunityHallPayload {
  const sortedTributes = [...store.tributes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
  const sortedSuggestions = [...store.suggestions].sort((a, b) => {
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (a.status !== 'done' && b.status === 'done') return -1;
    if (b.votes !== a.votes) return b.votes - a.votes;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
  const cutoff = Date.now() - CHECKIN_TTL_MS;
  const activeCheckIns = store.checkIns
    .filter((c) => Date.parse(c.createdAt) >= cutoff)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    salutes: { ...store.salutes },
    tributes: sortedTributes,
    polls: store.polls.map((p) => ({
      ...p,
      options: p.options.map((o) => ({ ...o })),
    })),
    suggestions: sortedSuggestions.map((s) => ({ ...s })),
    checkIns: activeCheckIns.map((c) => ({ ...c })),
  };
}

export async function addMemberSalute(targetMemberId: string): Promise<number> {
  const nextCount = (store.salutes[targetMemberId] ?? 0) + 1;
  store.salutes[targetMemberId] = nextCount;
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return nextCount;
}

export async function addCommunityTribute(input: {
  authorName: string;
  message: string;
  targetMemberId?: string | null;
  targetMemberName?: string | null;
}): Promise<CommunityTributeItem> {
  const cleanedMsg = cleanLine(input.message, 260);
  if (cleanedMsg.length < 2) {
    throw new Error('Note must be at least 2 characters.');
  }
  const entry: CommunityTributeItem = {
    id: crypto.randomUUID(),
    authorName: cleanLine(input.authorName, 40) || 'Anonymous Visitor',
    targetMemberId:
      input.targetMemberId && /^\d{17,20}$/.test(input.targetMemberId)
        ? input.targetMemberId
        : null,
    targetMemberName: input.targetMemberName ? cleanLine(input.targetMemberName, 48) : null,
    message: cleanedMsg,
    pinned: false,
    createdAt: new Date().toISOString(),
  };

  store.tributes = [entry, ...store.tributes].slice(0, MAX_TRIBUTES);
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return entry;
}

export async function toggleTributePin(tributeId: string): Promise<boolean> {
  const target = store.tributes.find((t) => t.id === tributeId);
  if (!target) throw new Error('Guestbook entry not found.');
  target.pinned = !target.pinned;
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return target.pinned;
}

export async function removeCommunityTribute(tributeId: string): Promise<void> {
  const before = store.tributes.length;
  store.tributes = store.tributes.filter((t) => t.id !== tributeId);
  if (store.tributes.length === before) {
    throw new Error('Guestbook entry not found.');
  }
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
}

export async function castCommunityPollVote(input: {
  pollId: string;
  optionId: string;
  voterKey: string;
}): Promise<CommunityPollItem> {
  const poll = store.polls.find((p) => p.id === input.pollId);
  if (!poll) throw new Error('Ballot not found.');
  if (poll.closed) throw new Error('This ballot is closed.');
  const option = poll.options.find((o) => o.id === input.optionId);
  if (!option) throw new Error('Option not found.');

  const existingVoters = store.pollVoters[poll.id] ?? [];
  if (existingVoters.includes(input.voterKey)) {
    throw new Error('You have already voted on this ballot.');
  }

  option.votes += 1;
  store.pollVoters[poll.id] = [...existingVoters, input.voterKey].slice(-500);
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return {
    ...poll,
    options: poll.options.map((o) => ({ ...o })),
  };
}

export async function createCommunityPoll(input: {
  question: string;
  options: string[];
  createdBy: string;
}): Promise<CommunityPollItem> {
  const question = cleanLine(input.question, 140);
  const cleanedOptions = input.options
    .map((label) => cleanLine(label, 64))
    .filter((label) => label.length > 0)
    .slice(0, 6);

  if (question.length < 3) throw new Error('Question must be at least 3 characters.');
  if (cleanedOptions.length < 2) throw new Error('Provide at least 2 options.');

  const poll: CommunityPollItem = {
    id: crypto.randomUUID(),
    question,
    options: cleanedOptions.map((label, idx) => ({
      id: `opt-${idx}-${crypto.randomUUID().slice(0, 6)}`,
      label,
      votes: 0,
    })),
    closed: false,
    createdBy: cleanLine(input.createdBy, 48) || 'Administrator',
    createdAt: new Date().toISOString(),
  };

  store.polls = [poll, ...store.polls].slice(0, MAX_POLLS);
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return poll;
}

export async function toggleCommunityPollClosed(pollId: string): Promise<CommunityPollItem> {
  const poll = store.polls.find((p) => p.id === pollId);
  if (!poll) throw new Error('Ballot not found.');
  poll.closed = !poll.closed;
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return {
    ...poll,
    options: poll.options.map((o) => ({ ...o })),
  };
}

export async function removeCommunityPoll(pollId: string): Promise<void> {
  const before = store.polls.length;
  store.polls = store.polls.filter((p) => p.id !== pollId);
  delete store.pollVoters[pollId];
  if (store.polls.length === before) {
    throw new Error('Ballot not found.');
  }
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
}

export async function addCommunitySuggestion(input: {
  title: string;
  category: CommunitySuggestionCategory;
  authorName: string;
}): Promise<CommunitySuggestionItem> {
  const title = cleanLine(input.title, 180);
  if (title.length < 3) {
    throw new Error('Idea must be at least 3 characters.');
  }
  const category: CommunitySuggestionCategory =
    input.category === 'event' ||
    input.category === 'discord' ||
    input.category === 'website'
      ? input.category
      : 'general';

  const item: CommunitySuggestionItem = {
    id: crypto.randomUUID(),
    title,
    category,
    authorName: cleanLine(input.authorName, 36) || 'Family Member',
    votes: 1,
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  store.suggestions = [item, ...store.suggestions].slice(0, MAX_SUGGESTIONS);
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return item;
}

export async function upvoteCommunitySuggestion(input: {
  suggestionId: string;
  voterKey: string;
}): Promise<CommunitySuggestionItem> {
  const target = store.suggestions.find((s) => s.id === input.suggestionId);
  if (!target) throw new Error('Suggestion not found.');
  const voters = store.suggestionVoters[target.id] ?? [];
  if (voters.includes(input.voterKey)) {
    throw new Error('You already supported this idea.');
  }
  target.votes += 1;
  store.suggestionVoters[target.id] = [...voters, input.voterKey].slice(-500);
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return { ...target };
}

export async function setCommunitySuggestionStatus(
  suggestionId: string,
  status: CommunitySuggestionStatus,
): Promise<CommunitySuggestionItem> {
  const target = store.suggestions.find((s) => s.id === suggestionId);
  if (!target) throw new Error('Suggestion not found.');
  target.status = status;
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return { ...target };
}

export async function removeCommunitySuggestion(suggestionId: string): Promise<void> {
  const before = store.suggestions.length;
  store.suggestions = store.suggestions.filter((s) => s.id !== suggestionId);
  delete store.suggestionVoters[suggestionId];
  if (store.suggestions.length === before) {
    throw new Error('Suggestion not found.');
  }
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
}

export async function addCommunityCheckIn(input: {
  name: string;
  mood: CommunityCheckInMood;
  note?: string;
  memberId?: string | null;
}): Promise<CommunityCheckInItem> {
  const name = cleanLine(input.name, 36);
  if (name.length < 2) {
    throw new Error('Name must be at least 2 characters.');
  }
  const mood: CommunityCheckInMood =
    input.mood === 'lfg' ||
    input.mood === 'voice' ||
    input.mood === 'mafia' ||
    input.mood === 'studying'
      ? input.mood
      : 'chill';
  const cutoff = Date.now() - CHECKIN_TTL_MS;
  const fresh = store.checkIns.filter(
    (c) => Date.parse(c.createdAt) >= cutoff && c.name.toLowerCase() !== name.toLowerCase(),
  );
  const item: CommunityCheckInItem = {
    id: crypto.randomUUID(),
    name,
    mood,
    note: cleanLine(input.note ?? '', 90),
    memberId:
      input.memberId && /^\d{17,20}$/.test(input.memberId) ? input.memberId : null,
    createdAt: new Date().toISOString(),
  };
  store.checkIns = [item, ...fresh].slice(0, MAX_CHECKINS);
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
  return item;
}

export async function removeCommunityCheckIn(checkInId: string): Promise<void> {
  const before = store.checkIns.length;
  store.checkIns = store.checkIns.filter((c) => c.id !== checkInId);
  if (store.checkIns.length === before) {
    throw new Error('Check-in entry not found.');
  }
  store.updatedAt = new Date().toISOString();
  await persistCommunityStore();
}
