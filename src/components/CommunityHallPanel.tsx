import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowBigUp,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  BookMarked,
  Cake,
  Check,
  Copy,
  Feather,
  KeyRound,
  Lightbulb,
  Lock,
  LogOut,
  Mic,
  Pin,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Vote,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type {
  AuthStatusPayload,
  CommunityCheckInMood,
  CommunityHallPayload,
  CommunitySuggestionCategory,
  CommunitySuggestionStatus,
  SyndicateMember,
} from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface CommunityHallPanelProps {
  lang: Language;
  members: SyndicateMember[];
  hall: CommunityHallPayload;
  isAdmin: boolean;
  authStatus?: AuthStatusPayload;
  onAuthChanged?: () => Promise<AuthStatusPayload | null>;
  onRefreshHall: () => Promise<void> | void;
  onSaluteMember: (memberId: string) => Promise<void> | void;
  onInspectCredential: (member: SyndicateMember) => void;
  onFilterRole: (role: string) => void;
}

const VOTER_TOKEN_KEY = 'mafia-community-voter-token';
const VOTED_OPTIONS_KEY = 'mafia-community-voted-polls';
const UPVOTED_SUGGESTIONS_KEY = 'mafia-community-upvoted-suggestions';

function getOrCreateVoterToken(): string {
  if (typeof window === 'undefined') return 'server';
  let tok = window.localStorage.getItem(VOTER_TOKEN_KEY);
  if (!tok) {
    tok =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VOTER_TOKEN_KEY, tok);
  }
  return tok;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

const ARABIC_ARCHIVAL_ALPHABET = [
  'ا', 'أ', 'إ', 'آ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ',
  'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق',
  'ك', 'ل', 'م', 'ن', 'ه', 'ة', 'و', 'ؤ', 'ي', 'ى', 'ئ',
] as const;

const ARABIC_CHAR_INDEX = new Map<string, number>(
  ARABIC_ARCHIVAL_ALPHABET.map((ch, idx) => [ch, idx]),
);

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

const ABJAD_VALUES: Record<string, number> = {
  'ا': 1, 'أ': 1, 'إ': 1, 'آ': 1, 'ى': 1, 'ء': 1,
  'ب': 2,
  'ج': 3,
  'د': 4,
  'ه': 5, 'ة': 5,
  'و': 6, 'ؤ': 6,
  'ز': 7,
  'ح': 8,
  'ط': 9,
  'ي': 10, 'ئ': 10,
  'ك': 20,
  'ل': 30,
  'م': 40,
  'ن': 50,
  'س': 60,
  'ع': 70,
  'ف': 80,
  'ص': 90,
  'ق': 100,
  'ر': 200,
  'ش': 300,
  'ت': 400,
  'ث': 500,
  'خ': 600,
  'ذ': 700,
  'ض': 800,
  'ظ': 900,
  'غ': 1000,
};

const ABJAD_TO_LETTER: Record<number, string> = {
  1: 'ا', 2: 'ب', 3: 'ج', 4: 'د', 5: 'ه', 6: 'و', 7: 'ز', 8: 'ح', 9: 'ط',
  10: 'ي', 20: 'ك', 30: 'ل', 40: 'م', 50: 'ن', 60: 'س', 70: 'ع', 80: 'ف', 90: 'ص',
  100: 'ق', 200: 'ر', 300: 'ش', 400: 'ت', 500: 'ث', 600: 'خ', 700: 'ذ', 800: 'ض', 900: 'ظ', 1000: 'غ',
};

function computeAbjadSum(input: string): number {
  let sum = 0;
  for (const ch of input) {
    const val = ABJAD_VALUES[ch];
    if (val) sum += val;
  }
  return sum;
}

function applyCaesarCipher(input: string, shift: number): string {
  const arLen = ARABIC_ARCHIVAL_ALPHABET.length;
  let out = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      const norm = ((shift % 26) + 26) % 26;
      out += String.fromCharCode(((code - 65 + norm) % 26) + 65);
    } else if (code >= 97 && code <= 122) {
      const norm = ((shift % 26) + 26) % 26;
      out += String.fromCharCode(((code - 97 + norm) % 26) + 97);
    } else if (code >= 48 && code <= 57) {
      const norm = ((shift % 10) + 10) % 10;
      out += String.fromCharCode(((code - 48 + norm) % 10) + 48);
    } else if (code >= 0x0660 && code <= 0x0669) {
      const norm = ((shift % 10) + 10) % 10;
      out += ARABIC_INDIC_DIGITS[((code - 0x0660 + norm) % 10)];
    } else {
      const arIdx = ARABIC_CHAR_INDEX.get(ch);
      if (arIdx !== undefined) {
        const norm = ((shift % arLen) + arLen) % arLen;
        out += ARABIC_ARCHIVAL_ALPHABET[(arIdx + norm) % arLen];
      } else {
        out += ch;
      }
    }
  }
  return out;
}

function applyAtbashCipher(input: string): string {
  const arLen = ARABIC_ARCHIVAL_ALPHABET.length;
  let out = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      out += String.fromCharCode(65 + (25 - (code - 65)));
    } else if (code >= 97 && code <= 122) {
      out += String.fromCharCode(97 + (25 - (code - 97)));
    } else {
      const arIdx = ARABIC_CHAR_INDEX.get(ch);
      if (arIdx !== undefined) {
        out += ARABIC_ARCHIVAL_ALPHABET[arLen - 1 - arIdx];
      } else {
        out += ch;
      }
    }
  }
  return out;
}

function encodeAbjadCipher(input: string): string {
  const words = input.trim().split(/\s+/).filter(Boolean);
  return words
    .map((word) => {
      const tokens: string[] = [];
      for (const ch of word) {
        const val = ABJAD_VALUES[ch];
        if (val !== undefined) {
          tokens.push(String(val));
        } else {
          tokens.push(ch);
        }
      }
      return tokens.join('·');
    })
    .join(' / ');
}

function decodeAbjadCipher(input: string): string {
  return input
    .trim()
    .split('/')
    .map((wordBlock) =>
      wordBlock
        .trim()
        .split(/[·\-,\s]+/)
        .filter(Boolean)
        .map((tok) => {
          const num = Number(tok);
          if (Number.isInteger(num) && ABJAD_TO_LETTER[num]) {
            return ABJAD_TO_LETTER[num];
          }
          return tok;
        })
        .join(''),
    )
    .join(' ');
}

function formatDateTime(iso: string, lang: Language): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CommunityHallPanel({
  lang,
  members,
  hall,
  isAdmin,
  authStatus,
  onAuthChanged,
  onRefreshHall,
  onSaluteMember,
  onInspectCredential,
  onFilterRole,
}: CommunityHallPanelProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [connectingDiscord, setConnectingDiscord] = useState(false);
  const [recheckingMember, setRecheckingMember] = useState(false);
  const [signingOutHall, setSigningOutHall] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateNotice, setGateNotice] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const isDiscordSignedIn = Boolean(
    authStatus?.connected && authStatus?.user?.authMethod === 'discord_oauth',
  );
  const canAccessHall = Boolean(isDiscordSignedIn && authStatus?.inServer);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingDiscord(false);
        setGateError(null);
        setGateNotice(null);
        void onAuthChanged?.().then((next) => {
          if (next?.inServer) {
            triggerHaptic(12);
            soundEngine.playAccessGranted();
            void onRefreshHall();
          }
        });
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingDiscord(false);
        setGateError(
          typeof event.data.error === 'string'
            ? event.data.error
            : 'Discord authentication failed.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onAuthChanged, onRefreshHall]);

  const handleDiscordLogin = async () => {
    setGateError(null);
    setGateNotice(null);
    setConnectingDiscord(true);
    triggerHaptic(6);
    soundEngine.playTapDetent();

    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Unable to start Discord OAuth');
      }

      const popup = window.open(data.url, 'discord_oauth_popup', 'width=540,height=720');
      if (!popup) {
        setConnectingDiscord(false);
        setGateError('Please allow popups for this site to sign in with Discord.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingDiscord(false);
        try {
          const next = await onAuthChanged?.();
          if (next?.inServer) {
            triggerHaptic(12);
            soundEngine.playAccessGranted();
            void onRefreshHall();
          }
        } catch {
          // Ignore transient polling error
        }
      }, 500);
    } catch (err) {
      setConnectingDiscord(false);
      setGateError(err instanceof Error ? err.message : 'Unable to start Discord OAuth');
    }
  };

  const handleRecheckMembership = async () => {
    if (recheckingMember) return;
    setGateError(null);
    setGateNotice(null);
    setRecheckingMember(true);
    triggerHaptic(6);
    soundEngine.playTapDetent();
    try {
      const res = await fetch('/api/auth/recheck-membership', {
        method: 'POST',
        credentials: 'include',
      });
      const data = (await res.json()) as { ok?: boolean; inServer?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to verify server membership.');
      }
      await onAuthChanged?.();
      if (data.inServer) {
        triggerHaptic(12);
        soundEngine.playAccessGranted();
        void onRefreshHall();
      } else {
        setGateNotice(copy.hallGateStillNotInServer);
      }
    } catch (err) {
      setGateError(err instanceof Error ? err.message : 'Unable to verify server membership.');
    } finally {
      setRecheckingMember(false);
    }
  };

  const handleHallLogout = async () => {
    if (signingOutHall) return;
    setGateError(null);
    setGateNotice(null);
    setSigningOutHall(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      await onAuthChanged?.();
      triggerHaptic(6);
      soundEngine.playTapDetent();
    } finally {
      setSigningOutHall(false);
    }
  };

  const [votedMap, setVotedMap] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(VOTED_OPTIONS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [votingPollId, setVotingPollId] = useState<string | null>(null);
  const [ballotError, setBallotError] = useState<string | null>(null);

  const [showCreatePoll, setShowCreatePoll] = useState(false);
  const [newPollQuestion, setNewPollQuestion] = useState('');
  const [newPollOptions, setNewPollOptions] = useState('');
  const [isCreatingPoll, setIsCreatingPoll] = useState(false);

  const [guestAuthor, setGuestAuthor] = useState('');
  const [guestTargetId, setGuestTargetId] = useState('');
  const [guestMessage, setGuestMessage] = useState('');
  const [isPostingGuest, setIsPostingGuest] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  const [cipherMode, setCipherMode] = useState<'caesar' | 'atbash' | 'abjad'>('caesar');
  const [cipherDir, setCipherDir] = useState<'encode' | 'decode'>('encode');
  const [cipherShift, setCipherShift] = useState(7);
  const [cipherInput, setCipherInput] = useState('');
  const [copiedCipher, setCopiedCipher] = useState(false);
  const [salutingId, setSalutingId] = useState<string | null>(null);

  const [upvotedSuggestions, setUpvotedSuggestions] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(UPVOTED_SUGGESTIONS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [suggestionCatFilter, setSuggestionCatFilter] = useState<'all' | CommunitySuggestionCategory>('all');
  const [newSugAuthor, setNewSugAuthor] = useState('');
  const [newSugCategory, setNewSugCategory] = useState<CommunitySuggestionCategory>('event');
  const [newSugTitle, setNewSugTitle] = useState('');
  const [isPostingSug, setIsPostingSug] = useState(false);
  const [sugError, setSugError] = useState<string | null>(null);
  const [upvotingSugId, setUpvotingSugId] = useState<string | null>(null);

  const [checkInName, setCheckInName] = useState('');
  const [checkInMood, setCheckInMood] = useState<CommunityCheckInMood>('lfg');
  const [checkInNote, setCheckInNote] = useState('');
  const [isPostingCheckIn, setIsPostingCheckIn] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const displayName = authStatus?.user?.displayName;
    if (!displayName || authStatus?.user?.authMethod !== 'discord_oauth') return;
    setGuestAuthor((prev) => prev || displayName);
    setNewSugAuthor((prev) => prev || displayName);
    setCheckInName((prev) => prev || displayName);
  }, [authStatus?.user?.displayName, authStatus?.user?.authMethod]);

  const voiceChambers = useMemo(() => {
    const grouped = new Map<string, SyndicateMember[]>();
    for (const m of members) {
      if (!m.inVoice) continue;
      const room = m.voiceChannelName?.trim() || 'Voice Lounge';
      const list = grouped.get(room) ?? [];
      list.push(m);
      grouped.set(room, list);
    }
    return Array.from(grouped.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [members]);

  const roleAtlas = useMemo(() => {
    const total = Math.max(1, members.length);
    const map = new Map<
      string,
      { role: string; count: number; online: number; inVoice: number; minRank: number }
    >();
    for (const m of members) {
      const role = m.primaryRole?.trim() || 'Member';
      const prev = map.get(role) ?? {
        role,
        count: 0,
        online: 0,
        inVoice: 0,
        minRank: m.rankOrder || 999,
      };
      prev.count += 1;
      if (m.inVoice) prev.inVoice += 1;
      if (m.inVoice || (m.status && m.status !== 'offline' && m.status !== 'unknown')) {
        prev.online += 1;
      }
      prev.minRank = Math.min(prev.minRank, m.rankOrder || 999);
      map.set(role, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => a.minRank - b.minRank || b.count - a.count)
      .slice(0, 10)
      .map((item) => ({
        ...item,
        sharePct: Math.round((item.count / total) * 100),
      }));
  }, [members]);

  const topSaluted = useMemo(() => {
    return members
      .map((m) => ({ member: m, count: hall.salutes[m.id] ?? 0 }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [members, hall.salutes]);

  const cipherOutput = useMemo(() => {
    if (!cipherInput) return '';
    if (cipherMode === 'caesar') {
      return applyCaesarCipher(cipherInput, cipherDir === 'encode' ? cipherShift : -cipherShift);
    }
    if (cipherMode === 'atbash') {
      return applyAtbashCipher(cipherInput);
    }
    return cipherDir === 'encode'
      ? encodeAbjadCipher(cipherInput)
      : decodeAbjadCipher(cipherInput);
  }, [cipherInput, cipherMode, cipherDir, cipherShift]);

  const cipherAbjadSum = useMemo(() => {
    const source = cipherDir === 'decode' && cipherMode === 'abjad' ? cipherOutput : cipherInput;
    return computeAbjadSum(source);
  }, [cipherInput, cipherOutput, cipherMode, cipherDir]);

  const upcomingAnniversaries = useMemo(() => {
    const today = new Date();
    const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const out: Array<{ member: SyndicateMember; years: number; daysUntil: number }> = [];

    for (const m of members) {
      if (!m.joinedAt) continue;
      const joined = new Date(m.joinedAt);
      if (Number.isNaN(joined.getTime())) continue;
      const month = joined.getUTCMonth();
      const day = joined.getUTCDate();
      let candidateYear = today.getUTCFullYear();
      let targetMs = Date.UTC(candidateYear, month, day);
      if (targetMs < todayUtc) {
        candidateYear += 1;
        targetMs = Date.UTC(candidateYear, month, day);
      }
      const daysUntil = Math.round((targetMs - todayUtc) / 86_400_000);
      const years = candidateYear - joined.getUTCFullYear();
      if (years >= 1 && daysUntil >= 0 && daysUntil <= 45) {
        out.push({ member: m, years, daysUntil });
      }
    }
    return out.sort((a, b) => a.daysUntil - b.daysUntil || b.years - a.years).slice(0, 8);
  }, [members]);

  const filteredSuggestions = useMemo(() => {
    const list = hall.suggestions ?? [];
    if (suggestionCatFilter === 'all') return list;
    return list.filter((s) => s.category === suggestionCatFilter);
  }, [hall.suggestions, suggestionCatFilter]);

  const almanac = useMemo(() => {
    if (members.length === 0) return null;
    const now = Date.now();
    const dayMs = 86_400_000;
    let oldestMember: SyndicateMember | null = null;
    let oldestMs = Infinity;
    let voiceLeader: SyndicateMember | null = null;
    let voiceMax = -1;
    let msgLeader: SyndicateMember | null = null;
    let msgMax = -1;
    let founders = 0;
    let veterans = 0;
    let initiates = 0;

    for (const m of members) {
      if (m.joinedAt) {
        const ms = Date.parse(m.joinedAt);
        if (Number.isFinite(ms)) {
          if (ms < oldestMs) {
            oldestMs = ms;
            oldestMember = m;
          }
          const ageDays = (now - ms) / dayMs;
          if (ageDays >= 365) founders += 1;
          else if (ageDays >= 90) veterans += 1;
          else initiates += 1;
        }
      }
      const v = m.voiceMinutesTotal ?? m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0;
      if (v > voiceMax) {
        voiceMax = v;
        voiceLeader = m;
      }
      const msg = m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0;
      if (msg > msgMax) {
        msgMax = msg;
        msgLeader = m;
      }
    }

    return {
      oldestMember,
      oldestDays: Number.isFinite(oldestMs) ? Math.max(0, Math.floor((now - oldestMs) / dayMs)) : 0,
      voiceLeader,
      voiceMax: Math.max(0, voiceMax),
      msgLeader,
      msgMax: Math.max(0, msgMax),
      commended: topSaluted[0] ?? null,
      founders,
      veterans,
      initiates,
      total: Math.max(1, members.length),
    };
  }, [members, topSaluted]);

  const handleVote = async (pollId: string, optionId: string) => {
    if (votingPollId) return;
    setBallotError(null);
    setVotingPollId(pollId);
    try {
      const res = await fetch('/api/community/poll/vote', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId,
          optionId,
          voterToken: getOrCreateVoterToken(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) void onAuthChanged?.();
        setBallotError(data.error ?? 'Vote could not be recorded.');
        return;
      }
      soundEngine.playRuleStamp();
      triggerHaptic(10);
      const nextMap = { ...votedMap, [pollId]: optionId };
      setVotedMap(nextMap);
      try {
        window.localStorage.setItem(VOTED_OPTIONS_KEY, JSON.stringify(nextMap));
      } catch {
      }
      await onRefreshHall();
    } catch {
      setBallotError('Unable to reach server.');
    } finally {
      setVotingPollId(null);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingPoll) return;
    setBallotError(null);
    const options = newPollOptions
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (newPollQuestion.trim().length < 3 || options.length < 2) {
      setBallotError('Enter a question and at least 2 options.');
      return;
    }
    setIsCreatingPoll(true);
    try {
      const res = await fetch('/api/mod/community/poll', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: newPollQuestion.trim(), options }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBallotError(data.error ?? 'Unable to create ballot.');
        return;
      }
      soundEngine.playRuleStamp();
      triggerHaptic(10);
      setNewPollQuestion('');
      setNewPollOptions('');
      setShowCreatePoll(false);
      await onRefreshHall();
    } finally {
      setIsCreatingPoll(false);
    }
  };

  const handleTogglePollClosed = async (pollId: string) => {
    await fetch(`/api/mod/community/poll/${pollId}`, {
      method: 'PATCH',
      credentials: 'include',
    });
    soundEngine.playTapDetent();
    await onRefreshHall();
  };

  const handleDeletePoll = async (pollId: string) => {
    await fetch(`/api/mod/community/poll/${pollId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    soundEngine.playTapDetent();
    await onRefreshHall();
  };

  const handlePostTribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPostingGuest || guestMessage.trim().length < 2) return;
    setGuestError(null);
    setIsPostingGuest(true);
    try {
      const res = await fetch('/api/community/tribute', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: guestAuthor.trim(),
          targetMemberId: guestTargetId || null,
          message: guestMessage.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) void onAuthChanged?.();
        setGuestError(data.error ?? 'Unable to inscribe note.');
        return;
      }
      soundEngine.playQuillWrite();
      triggerHaptic(10);
      setGuestMessage('');
      setGuestTargetId('');
      await onRefreshHall();
    } catch {
      setGuestError('Unable to connect to registry.');
    } finally {
      setIsPostingGuest(false);
    }
  };

  const handleTogglePinTribute = async (id: string) => {
    await fetch(`/api/mod/community/tribute/${id}`, {
      method: 'PATCH',
      credentials: 'include',
    });
    soundEngine.playPinLatch(true);
    await onRefreshHall();
  };

  const handleDeleteTribute = async (id: string) => {
    await fetch(`/api/mod/community/tribute/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    soundEngine.playTapDetent();
    await onRefreshHall();
  };

  const handleCopyCipher = async () => {
    if (!cipherOutput) return;
    try {
      await navigator.clipboard.writeText(cipherOutput);
      soundEngine.playCopyChime();
      triggerHaptic(7);
      setCopiedCipher(true);
      window.setTimeout(() => setCopiedCipher(false), 1600);
    } catch {
    }
  };

  const handleSaluteTap = async (memberId: string) => {
    if (salutingId) return;
    setSalutingId(memberId);
    try {
      await onSaluteMember(memberId);
    } finally {
      setSalutingId(null);
    }
  };

  const handleSubmitSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPostingSug || newSugTitle.trim().length < 3) return;
    setSugError(null);
    setIsPostingSug(true);
    try {
      const res = await fetch('/api/community/suggestion', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: newSugAuthor.trim(),
          category: newSugCategory,
          title: newSugTitle.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) void onAuthChanged?.();
        setSugError(data.error ?? 'Unable to post idea.');
        return;
      }
      soundEngine.playQuillWrite();
      triggerHaptic(8);
      setNewSugTitle('');
      await onRefreshHall();
    } catch {
      setSugError('Unable to reach server.');
    } finally {
      setIsPostingSug(false);
    }
  };

  const handleUpvoteSuggestion = async (suggestionId: string) => {
    if (upvotingSugId || upvotedSuggestions.includes(suggestionId)) return;
    setSugError(null);
    setUpvotingSugId(suggestionId);
    try {
      const res = await fetch('/api/community/suggestion/vote', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestionId,
          voterToken: getOrCreateVoterToken(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) void onAuthChanged?.();
        setSugError(data.error ?? 'Could not upvote.');
        return;
      }
      soundEngine.playRuleStamp();
      triggerHaptic(8);
      const next = [...upvotedSuggestions, suggestionId];
      setUpvotedSuggestions(next);
      try {
        window.localStorage.setItem(UPVOTED_SUGGESTIONS_KEY, JSON.stringify(next));
      } catch {
      }
      await onRefreshHall();
    } finally {
      setUpvotingSugId(null);
    }
  };

  const handleCycleSuggestionStatus = async (
    suggestionId: string,
    currentStatus: CommunitySuggestionStatus,
  ) => {
    const nextStatus: CommunitySuggestionStatus =
      currentStatus === 'open' ? 'planned' : currentStatus === 'planned' ? 'done' : 'open';
    await fetch(`/api/mod/community/suggestion/${suggestionId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    soundEngine.playTapDetent();
    await onRefreshHall();
  };

  const handleDeleteSuggestion = async (suggestionId: string) => {
    await fetch(`/api/mod/community/suggestion/${suggestionId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    soundEngine.playTapDetent();
    await onRefreshHall();
  };

  const suggestionCategoryLabel = (cat: CommunitySuggestionCategory): string => {
    switch (cat) {
      case 'event':
        return copy.hallSuggestionCatEvent;
      case 'discord':
        return copy.hallSuggestionCatDiscord;
      case 'website':
        return copy.hallSuggestionCatWebsite;
      default:
        return copy.hallSuggestionCatGeneral;
    }
  };

  const suggestionStatusLabel = (st: CommunitySuggestionStatus): string => {
    switch (st) {
      case 'planned':
        return copy.hallSuggestionStatusPlanned;
      case 'done':
        return copy.hallSuggestionStatusDone;
      default:
        return copy.hallSuggestionStatusOpen;
    }
  };

  const checkInMoodLabel = (mood: CommunityCheckInMood): string => {
    switch (mood) {
      case 'lfg':
        return copy.hallCheckInMoodLfg;
      case 'voice':
        return copy.hallCheckInMoodVoice;
      case 'mafia':
        return copy.hallCheckInMoodMafia;
      case 'studying':
        return copy.hallCheckInMoodStudying;
      default:
        return copy.hallCheckInMoodChill;
    }
  };

  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPostingCheckIn || checkInName.trim().length < 2) return;
    setCheckInError(null);
    setIsPostingCheckIn(true);
    try {
      const matched = members.find(
        (m) =>
          m.displayName.toLowerCase() === checkInName.trim().toLowerCase() ||
          m.username.toLowerCase() === checkInName.trim().toLowerCase(),
      );
      const res = await fetch('/api/community/checkin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: checkInName.trim(),
          mood: checkInMood,
          note: checkInNote.trim(),
          memberId: matched?.id ?? null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) void onAuthChanged?.();
        setCheckInError(data.error ?? 'Check-in failed.');
        return;
      }
      soundEngine.playRuleStamp();
      triggerHaptic(8);
      setCheckInNote('');
      await onRefreshHall();
    } catch {
      setCheckInError('Unable to reach server.');
    } finally {
      setIsPostingCheckIn(false);
    }
  };

  const handleRemoveCheckIn = async (id: string) => {
    await fetch(`/api/mod/community/checkin/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    soundEngine.playTapDetent();
    await onRefreshHall();
  };

  if (!canAccessHall) {
    const discordUser = isDiscordSignedIn ? authStatus?.user : null;
    const isPasskeyOnly = Boolean(
      authStatus?.connected && authStatus?.user?.authMethod === 'passkey',
    );

    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-6 py-8"
      >
        <div className="mx-auto max-w-2xl rounded-[3px] border border-neutral-300 bg-[#fbfaf6] p-6 shadow-sm dark:border-neutral-800 dark:bg-[#0e0e10] sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-5 dark:border-neutral-800">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-neutral-600 uppercase dark:text-neutral-400">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>{copy.hallGateBadge}</span>
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-3xl">
                {discordUser ? copy.hallGateNotMemberTitle : copy.hallGateLoginTitle}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-sm">
                {discordUser
                  ? copy.hallGateNotMemberDesc(`@${discordUser.username}`)
                  : copy.hallGateLoginDesc}
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100">
              {discordUser ? (
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
          </div>

          {discordUser ? (
            <div className="mt-5 space-y-5">
              <div className="flex items-center gap-3 rounded-[2px] border border-neutral-200 bg-white/80 p-3.5 dark:border-neutral-800 dark:bg-neutral-950/70">
                {discordUser.avatarUrl ? (
                  <img
                    src={discordUser.avatarUrl}
                    alt={discordUser.displayName}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-300 font-mono text-xs font-semibold dark:border-neutral-700">
                    {getInitials(discordUser.displayName)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                    {discordUser.displayName}
                  </p>
                  <p className="font-mono text-[10.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                    @{discordUser.username}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="https://discord.gg/zFkbjJKj4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-keycap-primary inline-flex min-h-[42px] cursor-pointer items-center gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase"
                >
                  <span className="relative z-10">{copy.hallGateJoinServerBtn}</span>
                  <ArrowUpRight className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                </a>

                <PhysicalButton
                  onClick={() => void handleRecheckMembership()}
                  disabled={recheckingMember}
                  className="btn-keycap min-h-[42px] cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] tracking-wider uppercase"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${recheckingMember ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {recheckingMember ? copy.hallGateRecheckingBtn : copy.hallGateRecheckBtn}
                  </span>
                </PhysicalButton>

                <button
                  type="button"
                  disabled={signingOutHall}
                  onClick={() => void handleHallLogout()}
                  className="btn-keycap min-h-[42px] cursor-pointer gap-1.5 px-3.5 py-2 font-mono text-[10.5px] tracking-wider uppercase"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.authSignOut}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <ul className="space-y-2 border-b border-neutral-200 pb-5 text-xs text-neutral-700 dark:border-neutral-800 dark:text-neutral-300">
                {copy.hallGatePerks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-900 dark:text-neutral-200" aria-hidden="true" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              {isPasskeyOnly && (
                <p className="rounded-[2px] border border-neutral-200 bg-white/70 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-300">
                  {copy.hallGatePasskeyNote}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {authStatus?.discordOAuthConfigured ? (
                  <PhysicalButton
                    onClick={() => void handleDiscordLogin()}
                    disabled={connectingDiscord}
                    className="btn-keycap-primary min-h-[44px] cursor-pointer gap-2 px-5 py-2.5 font-mono text-xs font-medium tracking-wider uppercase"
                  >
                    <Shield className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                    <span className="relative z-10">
                      {connectingDiscord ? copy.authDiscordConnecting : copy.authDiscordSignIn}
                    </span>
                  </PhysicalButton>
                ) : (
                  <p className="rounded-[2px] border border-neutral-200 px-3.5 py-2.5 font-mono text-[10.5px] leading-relaxed text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                    {copy.authDiscordUnavailable}
                  </p>
                )}

                <a
                  href="https://discord.gg/zFkbjJKj4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-keycap inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 py-2.5 font-mono text-[11px] tracking-wider uppercase"
                >
                  <span>{copy.hallGateJoinServerBtn}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {gateNotice && (
            <p className="mt-4 rounded-[2px] border border-neutral-300 bg-neutral-100 px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
              {gateNotice}
            </p>
          )}
          {gateError && (
            <p
              role="alert"
              className="mt-4 rounded-[2px] border border-neutral-900/40 bg-neutral-100 px-3.5 py-2.5 font-mono text-[11px] text-neutral-950 dark:border-white/35 dark:bg-neutral-900 dark:text-white"
            >
              {gateError}
            </p>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-8 py-6"
    >
      {/* Hall Header + Verified Discord Passport */}
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-5 dark:border-neutral-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950 text-balance dark:text-white sm:text-3xl">
            {copy.hallHeading}
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-sm">
            {copy.hallSubheading}
          </p>
        </div>

        {authStatus?.user && (
          <div className="flex items-center gap-2.5 self-start rounded-[2px] border border-neutral-200 bg-white/80 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950/70 sm:self-auto">
            {authStatus.user.avatarUrl ? (
              <img
                src={authStatus.user.avatarUrl}
                alt={authStatus.user.displayName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
              />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-300 font-mono text-[10px] font-semibold dark:border-neutral-700">
                {getInitials(authStatus.user.displayName)}
              </span>
            )}
            <div className="min-w-0">
              <p dir="auto" className="truncate text-xs font-semibold text-neutral-950 dark:text-white">
                {authStatus.user.displayName}
              </p>
              <p className="inline-flex items-center gap-1 font-mono text-[9.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                <span>{copy.hallVerifiedMemberBadge}</span>
              </p>
            </div>
            <button
              type="button"
              disabled={signingOutHall}
              onClick={() => void handleHallLogout()}
              title={copy.authSignOut}
              aria-label={copy.authSignOut}
              className="btn-keycap h-7 w-7 shrink-0 cursor-pointer"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* 01. Live Voice Chambers Floorplan */}
      <section aria-labelledby="hall-voice-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3
            id="hall-voice-heading"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.hallVoiceChambersHeading}</span>
          </h3>
          {voiceChambers.length > 0 && (
            <span className="font-mono text-[10.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
              {copy.inVoiceNowLabel(voiceChambers.reduce((acc, [, list]) => acc + list.length, 0))}
            </span>
          )}
        </div>

        {voiceChambers.length === 0 ? (
          <div className="border border-neutral-200/90 bg-neutral-950/[0.02] px-4 py-5 text-center dark:border-neutral-800 dark:bg-white/[0.02]">
            <p className="font-display text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              {copy.hallVoiceChambersQuiet}
            </p>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.hallVoiceChambersQuietHint}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {voiceChambers.map(([channelName, occupants]) => (
              <div
                key={channelName}
                className="border border-neutral-200/90 bg-neutral-950/[0.02] p-4 dark:border-neutral-800 dark:bg-white/[0.02]"
              >
                <div className="flex items-baseline justify-between gap-2 border-b border-neutral-200/70 pb-2 dark:border-neutral-800/70">
                  <span dir="auto" className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    {channelName}
                  </span>
                  <span className="font-mono text-[10px] text-neutral-500 tabular-nums uppercase dark:text-neutral-400">
                    {copy.hallVoiceActiveSpeakers(occupants.length)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {occupants.map((m) => {
                    const startMs = m.voiceJoinedAt ? Date.parse(m.voiceJoinedAt) : Number.NaN;
                    const liveMins = Number.isFinite(startMs)
                      ? Math.max(0, (nowMs - startMs) / 60_000)
                      : 0;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          soundEngine.playCredentialStamp();
                          onInspectCredential(m);
                        }}
                        className="btn-keycap inline-flex min-h-[34px] cursor-pointer items-center gap-2 px-2.5 py-1 text-start"
                      >
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.displayName}
                            referrerPolicy="no-referrer"
                            className="h-5 w-5 rounded-full object-cover grayscale"
                          />
                        ) : (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-neutral-400 font-mono text-[9px]">
                            {getInitials(m.displayName)}
                          </span>
                        )}
                        <span className="truncate text-xs font-medium">{m.displayName}</span>
                        {liveMins > 0 && (
                          <span className="font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                            · {formatVoiceDuration(liveMins, lang)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 02. Family Ballot (Open Community Voting) */}
      <section aria-labelledby="hall-ballot-heading" className="space-y-4 border-t border-neutral-200 pt-7 dark:border-neutral-800">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3
              id="hall-ballot-heading"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
            >
              <Vote className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.hallBallotHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.hallBallotSubheading}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playTapDetent();
                setShowCreatePoll((prev) => !prev);
              }}
              className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-wider uppercase"
            >
              <Plus className="h-3 w-3" />
              <span>{copy.hallBallotCreateBtn}</span>
            </button>
          )}
        </div>

        {isAdmin && showCreatePoll && (
          <form
            onSubmit={handleCreatePoll}
            className="space-y-3 border border-neutral-300 bg-neutral-950/[0.02] p-4 dark:border-neutral-700 dark:bg-white/[0.02]"
          >
            <input
              type="text"
              value={newPollQuestion}
              onChange={(e) => setNewPollQuestion(e.target.value)}
              placeholder={copy.hallBallotQuestionPlaceholder}
              maxLength={140}
              className="w-full border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
            />
            <textarea
              rows={3}
              value={newPollOptions}
              onChange={(e) => setNewPollOptions(e.target.value)}
              placeholder={copy.hallBallotOptionsPlaceholder}
              className="w-full border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
            />
            <div className="flex justify-end gap-2">
              <PhysicalButton
                type="submit"
                disabled={isCreatingPoll}
                className="btn-keycap-primary min-h-[36px] cursor-pointer px-4 py-1.5 font-mono text-[10.5px] tracking-wider uppercase"
              >
                {copy.hallBallotPublishBtn}
              </PhysicalButton>
            </div>
          </form>
        )}

        {ballotError && (
          <p className="font-mono text-[11px] text-neutral-800 dark:text-neutral-200">
            {ballotError}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {hall.polls.map((poll) => {
            const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0);
            const selectedOption = votedMap[poll.id] ?? null;
            const hasVoted = Boolean(selectedOption);

            return (
              <div
                key={poll.id}
                className="border border-neutral-200/90 bg-neutral-950/[0.018] p-4 dark:border-neutral-800 dark:bg-white/[0.018]"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 dir="auto" className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    {poll.question}
                  </h4>
                  <span className="shrink-0 font-mono text-[10px] text-neutral-500 tabular-nums uppercase dark:text-neutral-400">
                    {poll.closed
                      ? copy.hallBallotClosedLabel
                      : copy.hallBallotVotesCount(totalVotes)}
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {poll.options.map((opt) => {
                    const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                    const chosen = selectedOption === opt.id;
                    const disabled = poll.closed || hasVoted || votingPollId === poll.id;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => void handleVote(poll.id, opt.id)}
                        className={`relative block w-full overflow-hidden border px-3 py-2 text-start transition-colors ${
                          chosen
                            ? 'border-neutral-950 bg-neutral-950/[0.06] dark:border-white dark:bg-white/[0.09]'
                            : 'border-neutral-200 hover:border-neutral-500 dark:border-neutral-800 dark:hover:border-neutral-500'
                        } ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ width: `${hasVoted || poll.closed ? pct : 0}%` }}
                          className="pointer-events-none absolute inset-y-0 start-0 bg-neutral-950/[0.07] transition-[width] duration-300 dark:bg-white/[0.08]"
                        />
                        <span className="relative z-10 flex items-center justify-between gap-2 text-xs">
                          <span dir="auto" className="inline-flex items-center gap-1.5 font-medium text-neutral-900 dark:text-neutral-100">
                            {chosen && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                            <span>{opt.label}</span>
                          </span>
                          <span className="font-mono text-[10.5px] text-neutral-600 tabular-nums dark:text-neutral-300">
                            {hasVoted || poll.closed ? `${pct}% · ${opt.votes}` : `${opt.votes}`}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                  <span>
                    {hasVoted ? copy.hallBallotVotedLabel : poll.createdBy}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTogglePollClosed(poll.id)}
                        className="inline-flex cursor-pointer items-center gap-1 underline underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
                      >
                        {poll.closed ? <Unlock className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                        <span>{poll.closed ? copy.hallBallotReopen : copy.hallBallotToggleClose}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePoll(poll.id)}
                        className="inline-flex cursor-pointer items-center gap-1 underline underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                        <span>{copy.hallBallotDelete}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 03. Archival Guestbook & Commendations */}
      <section aria-labelledby="hall-guestbook-heading" className="space-y-4 border-t border-neutral-200 pt-7 dark:border-neutral-800">
        <div>
          <h3
            id="hall-guestbook-heading"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
          >
            <Feather className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.hallGuestbookHeading}</span>
          </h3>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {copy.hallGuestbookSubheading}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Guestbook Entry Form & Most Saluted */}
          <div className="space-y-5 lg:col-span-5">
            <form
              onSubmit={handlePostTribute}
              className="space-y-3 border border-neutral-200/90 bg-neutral-950/[0.018] p-4 dark:border-neutral-800 dark:bg-white/[0.018]"
            >
              <input
                type="text"
                value={guestAuthor}
                onChange={(e) => setGuestAuthor(e.target.value)}
                placeholder={copy.hallGuestbookAuthorPlaceholder}
                maxLength={40}
                className="w-full border-b border-neutral-300 bg-transparent px-1 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
              {members.length > 0 && (
                <select
                  value={guestTargetId}
                  onChange={(e) => setGuestTargetId(e.target.value)}
                  className="w-full border border-neutral-300 bg-white px-2.5 py-2 text-xs text-neutral-900 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-[#0e0e11] dark:text-neutral-100 dark:focus:border-white"
                >
                  <option value="">{copy.hallGuestbookTargetAll}</option>
                  {members.slice(0, 100).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName} (@{m.username})
                    </option>
                  ))}
                </select>
              )}
              <textarea
                rows={3}
                value={guestMessage}
                onChange={(e) => setGuestMessage(e.target.value)}
                placeholder={copy.hallGuestbookMessagePlaceholder}
                maxLength={260}
                required
                className="w-full border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
              />
              {guestError && (
                <p className="font-mono text-[10.5px] text-neutral-800 dark:text-neutral-200">
                  {guestError}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-neutral-500 tabular-nums">
                  {guestMessage.length} / 260
                </span>
                <PhysicalButton
                  type="submit"
                  disabled={isPostingGuest || guestMessage.trim().length < 2}
                  className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider uppercase disabled:opacity-50"
                >
                  <Send className="h-3 w-3" />
                  <span>{copy.hallGuestbookPostBtn}</span>
                </PhysicalButton>
              </div>
            </form>

            {topSaluted.length > 0 && (
              <div className="border border-neutral-200/90 p-4 dark:border-neutral-800">
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.hallTopSalutedHeading}
                </p>
                <div className="mt-3 divide-y divide-neutral-200/70 dark:divide-neutral-800/70">
                  {topSaluted.map(({ member, count }) => (
                    <div key={member.id} className="flex items-center justify-between gap-2 py-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playCredentialStamp();
                          onInspectCredential(member);
                        }}
                        className="flex min-w-0 cursor-pointer items-center gap-2 text-start hover:underline"
                      >
                        <span className="truncate font-display text-sm font-semibold text-neutral-950 dark:text-white">
                          {member.displayName}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={salutingId === member.id}
                        onClick={() => void handleSaluteTap(member.id)}
                        className="btn-keycap inline-flex min-h-[28px] shrink-0 cursor-pointer items-center gap-1 px-2 py-0.5 font-mono text-[10px] tabular-nums"
                      >
                        <Award className="h-3 w-3" />
                        <span>{count}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Guestbook Entries Feed */}
          <div className="space-y-2.5 lg:col-span-7">
            {hall.tributes.length === 0 ? (
              <div className="border border-neutral-200/90 px-4 py-8 text-center dark:border-neutral-800">
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  {copy.hallGuestbookEmpty}
                </p>
              </div>
            ) : (
              hall.tributes.slice(0, 18).map((entry) => {
                const targetMember = entry.targetMemberId
                  ? members.find((m) => m.id === entry.targetMemberId) ?? null
                  : null;
                return (
                  <div
                    key={entry.id}
                    className={`border px-4 py-3 ${
                      entry.pinned
                        ? 'border-neutral-900 bg-neutral-950/[0.03] dark:border-neutral-400 dark:bg-white/[0.035]'
                        : 'border-neutral-200/90 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span dir="auto" className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                          {entry.authorName}
                        </span>
                        {entry.targetMemberName && (
                          <>
                            <span className="text-neutral-400">·</span>
                            {targetMember ? (
                              <button
                                type="button"
                                onClick={() => onInspectCredential(targetMember)}
                                className="cursor-pointer font-mono text-[10px] text-neutral-700 underline-offset-4 hover:underline dark:text-neutral-300"
                              >
                                @{targetMember.displayName}
                              </button>
                            ) : (
                              <span className="font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
                                @{entry.targetMemberName}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {entry.pinned && (
                          <span className="inline-flex items-center gap-1 text-neutral-900 dark:text-neutral-100">
                            <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{copy.hallGuestbookPinned}</span>
                          </span>
                        )}
                        <span>{formatDateTime(entry.createdAt, lang)}</span>
                      </div>
                    </div>
                    <p dir="auto" className="mt-1.5 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {entry.message}
                    </p>
                    {isAdmin && (
                      <div className="mt-2 flex items-center gap-3 font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                        <button
                          type="button"
                          onClick={() => void handleTogglePinTribute(entry.id)}
                          className="cursor-pointer underline-offset-4 hover:text-neutral-950 hover:underline dark:hover:text-white"
                        >
                          {entry.pinned ? copy.hallGuestbookUnpinBtn : copy.hallGuestbookPinBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTribute(entry.id)}
                          className="cursor-pointer underline-offset-4 hover:text-neutral-950 hover:underline dark:hover:text-white"
                        >
                          {copy.hallGuestbookDeleteBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 04. Hierarchy & Role Atlas + Interactive Cipher Desk */}
      <section className="grid gap-6 border-t border-neutral-200 pt-7 dark:border-neutral-800 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div>
            <h3 className="font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200">
              {copy.hallRankAtlasHeading}
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.hallRankAtlasSubheading}
            </p>
          </div>
          <div className="space-y-2">
            {roleAtlas.map((tier) => (
              <button
                key={tier.role}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onFilterRole(tier.role);
                }}
                className="group block w-full cursor-pointer border border-neutral-200/80 px-3 py-2 text-start transition-colors hover:border-neutral-950 dark:border-neutral-800 dark:hover:border-white"
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span dir="auto" className="font-display font-semibold text-neutral-950 group-hover:underline dark:text-white">
                    {tier.role}
                  </span>
                  <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                    {copy.tierMembersCount(tier.count)}
                    {tier.online > 0 ? ` · ${tier.online} ${copy.presenceOnlineLabel}` : ''}
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full bg-neutral-200/80 dark:bg-neutral-800">
                  <div
                    style={{ width: `${Math.max(4, tier.sharePct)}%` }}
                    className="h-full bg-neutral-900 transition-[width] duration-300 dark:bg-neutral-200"
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Archival Cipher Desk */}
        <div className="space-y-3 border border-neutral-200/90 bg-neutral-950/[0.018] p-4 dark:border-neutral-800 dark:bg-white/[0.018] lg:col-span-5">
          <div>
            <h3 className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.hallCipherHeading}</span>
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.hallCipherSubheading}
            </p>
          </div>

          <div className="flex max-w-full flex-wrap items-center justify-between gap-2">
            <div className="dock-tray max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap">
              {(
                [
                  { id: 'caesar', label: copy.hallCipherModeCaesar },
                  { id: 'atbash', label: copy.hallCipherModeAtbash },
                  { id: 'abjad', label: copy.hallCipherModeAbjad },
                ] as const
              ).map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playBrassDetent(idx);
                    setCipherMode(m.id);
                  }}
                  className={`dock-key cursor-pointer px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase ${
                    cipherMode === m.id
                      ? 'dock-key-pill-active text-white dark:text-neutral-950'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="dock-tray">
              {(
                [
                  { id: 'encode', label: copy.hallCipherEncodeLabel },
                  { id: 'decode', label: copy.hallCipherDecodeLabel },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playTapDetent();
                    setCipherDir(d.id);
                  }}
                  className={`dock-key cursor-pointer px-2 py-1 font-mono text-[9.5px] uppercase ${
                    cipherDir === d.id
                      ? 'dock-key-pill-active text-white dark:text-neutral-950'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {cipherMode === 'caesar' && (
            <label className="flex items-center justify-between gap-3 font-mono text-[10.5px] text-neutral-700 tabular-nums dark:text-neutral-300">
              <span>
                {copy.hallCipherShiftLabel}: {cipherDir === 'encode' ? '+' : '−'}
                {cipherShift}
              </span>
              <input
                type="range"
                min={1}
                max={25}
                value={cipherShift}
                onChange={(e) => {
                  soundEngine.playTapDetent();
                  setCipherShift(Number(e.target.value));
                }}
                className="w-28 accent-neutral-950 dark:accent-white"
              />
            </label>
          )}

          <textarea
            dir="auto"
            rows={2}
            value={cipherInput}
            onChange={(e) => setCipherInput(e.target.value)}
            placeholder={copy.hallCipherInputPlaceholder}
            maxLength={240}
            className="w-full border border-neutral-300 bg-transparent px-3 py-2 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
          />

          <div
            dir="auto"
            className="min-h-[54px] border border-dashed border-neutral-300 px-3 py-2 font-mono text-xs break-words text-neutral-900 dark:border-neutral-700 dark:text-neutral-100"
          >
            {cipherOutput || '—'}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
              {cipherAbjadSum > 0 ? copy.hallCipherAbjadTotalLabel(cipherAbjadSum) : ''}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!cipherOutput}
                onClick={() => {
                  soundEngine.playTapDetent();
                  setCipherInput(cipherOutput);
                  setCipherDir((d) => (d === 'encode' ? 'decode' : 'encode'));
                }}
                className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase disabled:opacity-45"
              >
                <ArrowLeftRight className="h-3 w-3" />
                <span>{copy.hallCipherSwapBtn}</span>
              </button>
              <button
                type="button"
                disabled={!cipherOutput}
                onClick={() => void handleCopyCipher()}
                className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-wider uppercase disabled:opacity-45"
              >
                {copiedCipher ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedCipher ? copy.copiedLabel : copy.hallCipherCopySealed}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 05. Family Idea & Suggestion Box */}
      <section aria-labelledby="hall-suggestions-heading" className="space-y-4 border-t border-neutral-200 pt-7 dark:border-neutral-800">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3
              id="hall-suggestions-heading"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.hallSuggestionsHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.hallSuggestionsSubheading}
            </p>
          </div>

          <div className="dock-tray max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap">
            {(
              [
                { id: 'all', label: copy.hallSuggestionCatAll },
                { id: 'event', label: copy.hallSuggestionCatEvent },
                { id: 'discord', label: copy.hallSuggestionCatDiscord },
                { id: 'website', label: copy.hallSuggestionCatWebsite },
                { id: 'general', label: copy.hallSuggestionCatGeneral },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  soundEngine.playTapDetent();
                  setSuggestionCatFilter(cat.id);
                }}
                className={`dock-key cursor-pointer px-2.5 py-1 font-mono text-[10px] uppercase ${
                  suggestionCatFilter === cat.id
                    ? 'dock-key-pill-active text-white dark:text-neutral-950'
                    : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmitSuggestion}
          className="grid gap-2.5 border border-neutral-200/90 bg-neutral-950/[0.018] p-3.5 dark:border-neutral-800 dark:bg-white/[0.018] sm:grid-cols-12"
        >
          <input
            type="text"
            value={newSugAuthor}
            onChange={(e) => setNewSugAuthor(e.target.value)}
            placeholder={copy.hallSuggestionAuthorPlaceholder}
            maxLength={36}
            className="border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:col-span-3"
          />
          <select
            value={newSugCategory}
            onChange={(e) => setNewSugCategory(e.target.value as CommunitySuggestionCategory)}
            className="border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-[#0e0e11] dark:text-neutral-100 dark:focus:border-white sm:col-span-2"
          >
            <option value="event">{copy.hallSuggestionCatEvent}</option>
            <option value="discord">{copy.hallSuggestionCatDiscord}</option>
            <option value="website">{copy.hallSuggestionCatWebsite}</option>
            <option value="general">{copy.hallSuggestionCatGeneral}</option>
          </select>
          <input
            type="text"
            value={newSugTitle}
            onChange={(e) => setNewSugTitle(e.target.value)}
            placeholder={copy.hallSuggestionTitlePlaceholder}
            maxLength={180}
            required
            className="border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:col-span-5"
          />
          <PhysicalButton
            type="submit"
            disabled={isPostingSug || newSugTitle.trim().length < 3}
            className="btn-keycap-primary min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] tracking-wider uppercase disabled:opacity-50 sm:col-span-2"
          >
            {copy.hallSuggestionSubmitBtn}
          </PhysicalButton>
          {sugError && (
            <p className="font-mono text-[10.5px] text-neutral-800 dark:text-neutral-200 sm:col-span-12">
              {sugError}
            </p>
          )}
        </form>

        {filteredSuggestions.length === 0 ? (
          <div className="border border-neutral-200/90 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.hallSuggestionEmpty}
          </div>
        ) : (
          <div className="divide-y divide-neutral-200/80 border border-neutral-200/90 dark:divide-neutral-800/80 dark:border-neutral-800">
            {filteredSuggestions.map((item) => {
              const hasUpvoted = upvotedSuggestions.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] tracking-wider uppercase">
                      <span className="border border-neutral-300 px-1.5 py-0.5 text-neutral-700 dark:border-neutral-700 dark:text-neutral-300">
                        {suggestionCategoryLabel(item.category)}
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 ${
                          item.status === 'done'
                            ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                            : item.status === 'planned'
                              ? 'border-neutral-800 text-neutral-900 dark:border-neutral-300 dark:text-neutral-100'
                              : 'border-neutral-300 text-neutral-500 dark:border-neutral-700 dark:text-neutral-400'
                        }`}
                      >
                        {suggestionStatusLabel(item.status)}
                      </span>
                      <span dir="auto" className="text-neutral-500 normal-case dark:text-neutral-400">
                        {item.authorName}
                      </span>
                    </div>
                    <p dir="auto" className="text-xs font-medium text-neutral-950 dark:text-white">
                      {item.title}
                    </p>
                    {isAdmin && (
                      <div className="flex items-center gap-3 pt-0.5 font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                        <button
                          type="button"
                          onClick={() => void handleCycleSuggestionStatus(item.id, item.status)}
                          className="cursor-pointer underline underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
                        >
                          {copy.hallSuggestionCycleStatusBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSuggestion(item.id)}
                          className="cursor-pointer underline underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
                        >
                          {copy.hallBallotDelete}
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={hasUpvoted || upvotingSugId === item.id}
                    onClick={() => void handleUpvoteSuggestion(item.id)}
                    className={`btn-keycap min-h-[34px] shrink-0 gap-1 px-2.5 py-1 font-mono text-xs tabular-nums ${
                      hasUpvoted
                        ? 'cursor-default border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                        : 'cursor-pointer'
                    }`}
                  >
                    <ArrowBigUp className={`h-3.5 w-3.5 ${hasUpvoted ? 'fill-current' : ''}`} />
                    <span>{item.votes}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 06. Upcoming Member Join Anniversaries */}
      <section aria-labelledby="hall-anniversaries-heading" className="space-y-3 border-t border-neutral-200 pt-7 dark:border-neutral-800">
        <h3
          id="hall-anniversaries-heading"
          className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
        >
          <Cake className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.hallAnniversariesHeading}</span>
        </h3>

        {upcomingAnniversaries.length === 0 ? (
          <p className="border border-neutral-200/90 px-4 py-4 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.hallAnniversariesEmpty}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {upcomingAnniversaries.map(({ member, years, daysUntil }) => (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  soundEngine.playCredentialStamp();
                  onInspectCredential(member);
                }}
                className="flex cursor-pointer items-center justify-between gap-2.5 border border-neutral-200/90 bg-neutral-950/[0.015] px-3 py-2.5 text-start transition-colors hover:border-neutral-950 dark:border-neutral-800 dark:bg-white/[0.015] dark:hover:border-white"
              >
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-semibold text-neutral-950 dark:text-white">
                    {member.displayName}
                  </div>
                  <div className="truncate font-mono text-[9.5px] text-neutral-500 dark:text-neutral-400">
                    {member.primaryRole}
                  </div>
                </div>
                <span className="shrink-0 border border-neutral-300 px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-800 tabular-nums dark:border-neutral-700 dark:text-neutral-200">
                  {copy.hallAnniversaryBadge(years, daysUntil)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 07. Live Check-In Status Board */}
      <section aria-labelledby="hall-checkin-heading" className="space-y-4 border-t border-neutral-200 pt-7 dark:border-neutral-800">
        <div>
          <h3
            id="hall-checkin-heading"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.hallCheckInHeading}</span>
          </h3>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {copy.hallCheckInSubheading}
          </p>
        </div>

        <form
          onSubmit={handleSubmitCheckIn}
          className="grid gap-2.5 border border-neutral-200/90 bg-neutral-950/[0.018] p-3.5 dark:border-neutral-800 dark:bg-white/[0.018] sm:grid-cols-12"
        >
          <input
            type="text"
            value={checkInName}
            onChange={(e) => setCheckInName(e.target.value)}
            placeholder={copy.hallCheckInNamePlaceholder}
            maxLength={36}
            required
            className="border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:col-span-3"
          />
          <select
            value={checkInMood}
            onChange={(e) => setCheckInMood(e.target.value as CommunityCheckInMood)}
            className="border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-[#0e0e11] dark:text-neutral-100 dark:focus:border-white sm:col-span-3"
          >
            <option value="lfg">{copy.hallCheckInMoodLfg}</option>
            <option value="voice">{copy.hallCheckInMoodVoice}</option>
            <option value="mafia">{copy.hallCheckInMoodMafia}</option>
            <option value="studying">{copy.hallCheckInMoodStudying}</option>
            <option value="chill">{copy.hallCheckInMoodChill}</option>
          </select>
          <input
            type="text"
            value={checkInNote}
            onChange={(e) => setCheckInNote(e.target.value)}
            placeholder={copy.hallCheckInNotePlaceholder}
            maxLength={90}
            className="border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white sm:col-span-4"
          />
          <PhysicalButton
            type="submit"
            disabled={isPostingCheckIn || checkInName.trim().length < 2}
            className="btn-keycap-primary min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] tracking-wider uppercase disabled:opacity-50 sm:col-span-2"
          >
            {copy.hallCheckInSubmitBtn}
          </PhysicalButton>
          {checkInError && (
            <p className="font-mono text-[10.5px] text-neutral-800 dark:text-neutral-200 sm:col-span-12">
              {checkInError}
            </p>
          )}
        </form>

        {(hall.checkIns ?? []).length === 0 ? (
          <p className="border border-neutral-200/90 px-4 py-4 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.hallCheckInEmpty}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {(hall.checkIns ?? []).map((item) => {
              const linkedMember = item.memberId
                ? members.find((m) => m.id === item.memberId) ?? null
                : null;
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 border border-neutral-200/90 bg-neutral-950/[0.015] p-3 dark:border-neutral-800 dark:bg-white/[0.015]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {linkedMember ? (
                        <button
                          type="button"
                          onClick={() => onInspectCredential(linkedMember)}
                          className="cursor-pointer truncate font-display text-sm font-semibold text-neutral-950 hover:underline dark:text-white"
                        >
                          {item.name}
                        </button>
                      ) : (
                        <span className="truncate font-display text-sm font-semibold text-neutral-950 dark:text-white">
                          {item.name}
                        </span>
                      )}
                    </div>
                    <div className="inline-block border border-neutral-300 px-1.5 py-0.5 font-mono text-[9.5px] uppercase dark:border-neutral-700">
                      {checkInMoodLabel(item.mood)}
                    </div>
                    {item.note && (
                      <p dir="auto" className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        {item.note}
                      </p>
                    )}
                    <div className="font-mono text-[9px] text-neutral-400 tabular-nums">
                      {formatDateTime(item.createdAt, lang)}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveCheckIn(item.id)}
                      aria-label={copy.hallGuestbookDeleteBtn}
                      className="cursor-pointer p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 08. Guild Archive Almanac (Computed Standing Records) */}
      {almanac && (
        <section aria-labelledby="hall-almanac-heading" className="space-y-4 border-t border-neutral-200 pt-7 dark:border-neutral-800">
          <div>
            <h3
              id="hall-almanac-heading"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-800 uppercase dark:text-neutral-200"
            >
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.hallAlmanacHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.hallAlmanacSubheading}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {almanac.oldestMember && (
              <button
                type="button"
                onClick={() => onInspectCredential(almanac.oldestMember!)}
                className="cursor-pointer border border-neutral-200/90 p-3 text-start transition-colors hover:border-neutral-950 dark:border-neutral-800 dark:hover:border-white"
              >
                <div className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase">
                  {copy.hallAlmanacOldestVeteran}
                </div>
                <div className="mt-1 truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                  {almanac.oldestMember.displayName}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                  {almanac.oldestDays.toLocaleString()}d
                </div>
              </button>
            )}

            {almanac.voiceLeader && (
              <button
                type="button"
                onClick={() => onInspectCredential(almanac.voiceLeader!)}
                className="cursor-pointer border border-neutral-200/90 p-3 text-start transition-colors hover:border-neutral-950 dark:border-neutral-800 dark:hover:border-white"
              >
                <div className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase">
                  {copy.hallAlmanacVoiceLeader}
                </div>
                <div className="mt-1 truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                  {almanac.voiceLeader.displayName}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                  {formatVoiceDuration(almanac.voiceMax, lang)}
                </div>
              </button>
            )}

            {almanac.msgLeader && (
              <button
                type="button"
                onClick={() => onInspectCredential(almanac.msgLeader!)}
                className="cursor-pointer border border-neutral-200/90 p-3 text-start transition-colors hover:border-neutral-950 dark:border-neutral-800 dark:hover:border-white"
              >
                <div className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase">
                  {copy.hallAlmanacMessageLeader}
                </div>
                <div className="mt-1 truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                  {almanac.msgLeader.displayName}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                  {almanac.msgMax.toLocaleString()}
                </div>
              </button>
            )}

            {almanac.commended && (
              <button
                type="button"
                onClick={() => onInspectCredential(almanac.commended!.member)}
                className="cursor-pointer border border-neutral-200/90 p-3 text-start transition-colors hover:border-neutral-950 dark:border-neutral-800 dark:hover:border-white"
              >
                <div className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase">
                  {copy.hallAlmanacCommendedLeader}
                </div>
                <div className="mt-1 truncate font-display text-base font-semibold text-neutral-950 dark:text-white">
                  {almanac.commended.member.displayName}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
                  {copy.hallSalutesCount(almanac.commended.count)}
                </div>
              </button>
            )}
          </div>

          <div className="space-y-2 border border-neutral-200/90 p-3.5 dark:border-neutral-800">
            <div className="flex h-2 w-full overflow-hidden bg-neutral-200 dark:bg-neutral-800">
              <div
                style={{ width: `${(almanac.founders / almanac.total) * 100}%` }}
                className="h-full bg-neutral-950 dark:bg-white"
              />
              <div
                style={{ width: `${(almanac.veterans / almanac.total) * 100}%` }}
                className="h-full bg-neutral-500 dark:bg-neutral-400"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-neutral-600 tabular-nums dark:text-neutral-400">
              <span>{copy.hallAlmanacTierFounders}: {almanac.founders}</span>
              <span>{copy.hallAlmanacTierVeterans}: {almanac.veterans}</span>
              <span>{copy.hallAlmanacTierInitiates}: {almanac.initiates}</span>
            </div>
          </div>
        </section>
      )}
    </motion.div>
  );
}
