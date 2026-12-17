import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  Check,
  Gamepad2,
  Grid3X3,
  Layers,
  RotateCcw,
  Scale,
  Shuffle,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface FamilyArcadeModalProps {
  open: boolean;
  lang: Language;
  members: SyndicateMember[];
  onClose: () => void;
}

type ArcadeGameTab = 'ttt' | 'memory' | 'highlow' | 'bracket';
type CellMark = 'X' | 'O' | null;

const WIN_LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function evaluateTttWinner(board: CellMark[]): { winner: 'X' | 'O' | null; line: readonly number[] | null } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: null, line: null };
}

function pickBotMove(board: CellMark[]): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  // Win if possible
  for (const idx of empty) {
    const test = [...board];
    test[idx] = 'O';
    if (evaluateTttWinner(test).winner === 'O') return idx;
  }
  // Block player X
  for (const idx of empty) {
    const test = [...board];
    test[idx] = 'X';
    if (evaluateTttWinner(test).winner === 'X') return idx;
  }
  // Take center
  if (board[4] === null) return 4;
  // Take corner
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

interface MemoryCard {
  uid: string;
  pairId: string;
  label: string;
  avatarUrl: string | null;
}

function buildMemoryDeck(members: SyndicateMember[]): MemoryCard[] {
  const pool = [...members].sort(() => Math.random() - 0.5).slice(0, 6);
  const fallbackLabels = ['Don', 'Consigliere', 'Capo', 'Enforcer', 'Broker', 'Archivist'];
  const items =
    pool.length >= 4
      ? pool.map((m) => ({ pairId: m.id, label: m.displayName, avatarUrl: m.avatarUrl }))
      : fallbackLabels.map((lbl, idx) => ({
          pairId: `fallback-${idx}`,
          label: lbl,
          avatarUrl: null,
        }));

  const cards: MemoryCard[] = [];
  items.forEach((item, idx) => {
    cards.push({ ...item, uid: `${item.pairId}-a-${idx}` });
    cards.push({ ...item, uid: `${item.pairId}-b-${idx}` });
  });
  return cards.sort(() => Math.random() - 0.5);
}

type HighLowMetric = 'messages' | 'voice' | 'tenure';

interface HighLowRound {
  metric: HighLowMetric;
  left: SyndicateMember;
  right: SyndicateMember;
}

function getMemberMessages(m: SyndicateMember): number {
  return m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0;
}

function getMemberVoiceMinutes(m: SyndicateMember): number {
  return m.voiceMinutesTotal ?? m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0;
}

function buildHighLowRound(members: SyndicateMember[]): HighLowRound | null {
  if (members.length < 2) return null;
  const metricPool: HighLowMetric[] = ['messages', 'voice', 'tenure'];
  const metric = metricPool[Math.floor(Math.random() * metricPool.length)];
  const shuffled = [...members].sort(() => Math.random() - 0.5);
  const left = shuffled[0];
  let right = shuffled[1];

  if (metric === 'messages') {
    const distinct = shuffled.find((m) => m.id !== left.id && getMemberMessages(m) !== getMemberMessages(left));
    if (distinct) right = distinct;
  } else if (metric === 'voice') {
    const distinct = shuffled.find(
      (m) => m.id !== left.id && Math.round(getMemberVoiceMinutes(m)) !== Math.round(getMemberVoiceMinutes(left)),
    );
    if (distinct) right = distinct;
  } else {
    const leftTs = left.joinedAt ? Date.parse(left.joinedAt) : Date.now();
    const distinct = shuffled.find(
      (m) => m.id !== left.id && Math.abs((m.joinedAt ? Date.parse(m.joinedAt) : Date.now()) - leftTs) > 86_400_000,
    );
    if (distinct) right = distinct;
  }

  return { metric, left, right };
}

function buildBracketSeeds(members: SyndicateMember[]): string[] {
  const pool = [...members].sort(() => Math.random() - 0.5).slice(0, 8).map((m) => m.displayName);
  const fallback = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
  while (pool.length < 8) {
    pool.push(fallback[pool.length]);
  }
  return pool;
}

export function FamilyArcadeModal({ open, lang, members, onClose }: FamilyArcadeModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const skipMotion = Boolean(prefersReducedMotion) || features.tier === 'low';

  const [tab, setTab] = useState<ArcadeGameTab>('ttt');

  // 1. Tactical 3x3 Grid state
  const [tttMode, setTttMode] = useState<'bot' | '2p'>('bot');
  const [board, setBoard] = useState<CellMark[]>(() => Array<CellMark>(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [tttScores, setTttScores] = useState({ X: 0, O: 0, draw: 0 });

  const tttResult = useMemo(() => evaluateTttWinner(board), [board]);
  const isTttDraw = !tttResult.winner && board.every((c) => c !== null);

  // 2. Portrait Memory Match state
  const [deck, setDeck] = useState<MemoryCard[]>(() => buildMemoryDeck(members));
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryLock, setMemoryLock] = useState(false);

  // 3. High-Low Showdown state
  const [hlRound, setHlRound] = useState<HighLowRound | null>(() => buildHighLowRound(members));
  const [hlPickedSide, setHlPickedSide] = useState<'left' | 'right' | null>(null);
  const [hlStreak, setHlStreak] = useState(0);
  const [hlBest, setHlBest] = useState(0);

  // 4. 8-Player Championship Bracket state
  const [bracketSeeds, setBracketSeeds] = useState<string[]>(() => buildBracketSeeds(members));
  const [qfWinners, setQfWinners] = useState<Array<string | null>>([null, null, null, null]);
  const [sfWinners, setSfWinners] = useState<Array<string | null>>([null, null]);
  const [champion, setChampion] = useState<string | null>(null);
  const [copiedBracket, setCopiedBracket] = useState(false);

  const resetTtt = useCallback((nextMode?: 'bot' | '2p') => {
    if (nextMode) setTttMode(nextMode);
    setBoard(Array<CellMark>(9).fill(null));
    setTurn('X');
  }, []);

  const resetMemory = useCallback(() => {
    setDeck(buildMemoryDeck(members));
    setFlippedIndices([]);
    setMatchedPairIds([]);
    setMemoryMoves(0);
    setMemoryLock(false);
  }, [members]);

  const nextHighLow = useCallback(() => {
    setHlRound(buildHighLowRound(members));
    setHlPickedSide(null);
  }, [members]);

  const resetBracket = useCallback(() => {
    setBracketSeeds(buildBracketSeeds(members));
    setQfWinners([null, null, null, null]);
    setSfWinners([null, null]);
    setChampion(null);
  }, [members]);

  useEffect(() => {
    if (!open) return;
    setDeck(buildMemoryDeck(members));
    setFlippedIndices([]);
    setMatchedPairIds([]);
    setMemoryMoves(0);
    setHlRound(buildHighLowRound(members));
    setHlPickedSide(null);
    resetBracket();
  }, [open, members, resetBracket]);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const body = document.body;
    html.classList.add('overflow-hidden');
    body.classList.add('overflow-hidden');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        soundEngine.playDrawerShift(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      html.classList.remove('overflow-hidden');
      body.classList.remove('overflow-hidden');
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  // Trigger bot turn automatically when vs Bot
  useEffect(() => {
    if (!open || tab !== 'ttt' || tttMode !== 'bot' || turn !== 'O' || tttResult.winner || isTttDraw) {
      return;
    }
    const id = window.setTimeout(() => {
      const idx = pickBotMove(board);
      if (idx === -1) return;
      const next = [...board];
      next[idx] = 'O';
      const evalNext = evaluateTttWinner(next);
      setBoard(next);
      soundEngine.playChessClockSwitch('b', 0);
      if (evalNext.winner === 'O') {
        soundEngine.playTapDetent();
        setTttScores((s) => ({ ...s, O: s.O + 1 }));
      } else if (next.every((c) => c !== null)) {
        setTttScores((s) => ({ ...s, draw: s.draw + 1 }));
      } else {
        setTurn('X');
      }
    }, 340);
    return () => window.clearTimeout(id);
  }, [open, tab, tttMode, turn, board, tttResult.winner, isTttDraw]);

  const handleTttCell = (idx: number) => {
    if (board[idx] !== null || tttResult.winner || isTttDraw) return;
    if (tttMode === 'bot' && turn === 'O') return;

    const next = [...board];
    next[idx] = turn;
    setBoard(next);
    triggerHaptic(6);
    soundEngine.playChessClockSwitch(turn === 'X' ? 'a' : 'b', 0);

    const evalNext = evaluateTttWinner(next);
    if (evalNext.winner) {
      soundEngine.playAccessGranted();
      setTttScores((s) => ({ ...s, [evalNext.winner!]: s[evalNext.winner!] + 1 }));
      return;
    }
    if (next.every((c) => c !== null)) {
      soundEngine.playTapDetent();
      setTttScores((s) => ({ ...s, draw: s.draw + 1 }));
      return;
    }
    setTurn(turn === 'X' ? 'O' : 'X');
  };

  const handleMemoryFlip = (idx: number) => {
    if (memoryLock) return;
    const card = deck[idx];
    if (!card || flippedIndices.includes(idx) || matchedPairIds.includes(card.pairId)) return;

    triggerHaptic(5);
    soundEngine.playCardShuffle();
    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemoryMoves((m) => m + 1);
      const first = deck[nextFlipped[0]];
      const second = deck[nextFlipped[1]];
      if (first.pairId === second.pairId) {
        soundEngine.playAccessGranted();
        setMatchedPairIds((prev) => [...prev, first.pairId]);
        setFlippedIndices([]);
      } else {
        setMemoryLock(true);
        window.setTimeout(() => {
          setFlippedIndices([]);
          setMemoryLock(false);
        }, 680);
      }
    }
  };

  const memoryTotalPairs = deck.length / 2;
  const isMemoryCleared = matchedPairIds.length > 0 && matchedPairIds.length === memoryTotalPairs;

  const getMetricValue = (m: SyndicateMember, metric: HighLowMetric): number => {
    if (metric === 'messages') return getMemberMessages(m);
    if (metric === 'voice') return getMemberVoiceMinutes(m);
    const ms = m.joinedAt ? Date.parse(m.joinedAt) : Date.now();
    return Number.isFinite(ms) ? -ms : 0; // Earlier join timestamp = higher score
  };

  const formatMetricValue = (m: SyndicateMember, metric: HighLowMetric): string => {
    if (metric === 'messages') return `${getMemberMessages(m).toLocaleString()} ${copy.messagesMetricLabel}`;
    if (metric === 'voice') return formatVoiceDuration(getMemberVoiceMinutes(m), lang);
    if (!m.joinedAt) return '—';
    const d = new Date(m.joinedAt);
    return Number.isNaN(d.getTime())
      ? '—'
      : d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
  };

  const hlWinnerSide: 'left' | 'right' | 'tie' | null = useMemo(() => {
    if (!hlRound) return null;
    const l = getMetricValue(hlRound.left, hlRound.metric);
    const r = getMetricValue(hlRound.right, hlRound.metric);
    if (l === r) return 'tie';
    return l > r ? 'left' : 'right';
  }, [hlRound]);

  const handleHighLowPick = (side: 'left' | 'right') => {
    if (!hlRound || hlPickedSide) return;
    setHlPickedSide(side);
    const correct = hlWinnerSide === 'tie' || hlWinnerSide === side;
    if (correct) {
      triggerHaptic(10);
      soundEngine.playAccessGranted();
      setHlStreak((prev) => {
        const next = prev + 1;
        setHlBest((b) => Math.max(b, next));
        return next;
      });
    } else {
      triggerHaptic(6);
      soundEngine.playTapDetent();
      setHlStreak(0);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="family-arcade-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: skipMotion ? 0.08 : 0.2 }}
          onClick={() => {
            soundEngine.playDrawerShift(false);
            onClose();
          }}
          onWheel={(e) => e.stopPropagation()}
          className={`fixed inset-0 z-[80] flex items-center justify-center overflow-hidden overscroll-contain bg-black/65 p-3 sm:p-6 ${
            features.blurAndDeepShadows ? 'backdrop-blur-xs' : ''
          }`}
          role="dialog"
          aria-modal="true"
          aria-label={copy.arcadeModalTitle}
        >
          <motion.div
            initial={skipMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={skipMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-[3px] border border-neutral-400/80 bg-[#fbfaf6] p-4 text-neutral-950 shadow-[0_24px_60px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-[#0d0d10] dark:text-white sm:p-7"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
                  <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                  <span>{copy.arcadeModalTitle}</span>
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.arcadeModalSubheading}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playDrawerShift(false);
                  onClose();
                }}
                aria-label={copy.closeModalLabel}
                title={copy.closeModalLabel}
                className="btn-keycap h-9 w-9 shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Game Selector Tray */}
            <div className="mt-4 flex justify-center">
              <div role="tablist" className="dock-tray max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center">
                {(
                  [
                    { id: 'ttt', label: copy.arcadeTabTtt, icon: Grid3X3 },
                    { id: 'memory', label: copy.arcadeTabMemory, icon: Layers },
                    { id: 'highlow', label: copy.arcadeTabHighLow, icon: Scale },
                    { id: 'bracket', label: copy.arcadeTabBracket, icon: Trophy },
                  ] as const
                ).map((item, idx) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        soundEngine.playBrassDetent(idx);
                        triggerHaptic(5);
                        setTab(item.id);
                      }}
                      className={`dock-key shrink-0 cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10.5px] font-medium tracking-wider uppercase whitespace-nowrap ${
                        active
                          ? 'dock-key-pill-active text-white dark:text-neutral-950'
                          : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1. Tactical 3x3 Grid */}
            {tab === 'ttt' && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-neutral-200 py-2.5 dark:border-neutral-800">
                  <div className="dock-tray">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        resetTtt('bot');
                      }}
                      className={`dock-key cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] uppercase ${
                        tttMode === 'bot'
                          ? 'dock-key-pill-active text-white dark:text-neutral-950'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      <Bot className="h-3 w-3" />
                      <span>{copy.arcadeModeVsBot}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        resetTtt('2p');
                      }}
                      className={`dock-key cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] uppercase ${
                        tttMode === '2p'
                          ? 'dock-key-pill-active text-white dark:text-neutral-950'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      <Users className="h-3 w-3" />
                      <span>{copy.arcadeModeTwoPlayer}</span>
                    </button>
                  </div>

                  <div className="font-mono text-xs text-neutral-700 tabular-nums dark:text-neutral-300">
                    X {tttScores.X} · — {tttScores.draw} · O {tttScores.O}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-4">
                  <p className="font-mono text-xs tracking-[0.14em] text-neutral-800 uppercase dark:text-neutral-200">
                    {tttResult.winner
                      ? copy.arcadeWinnerLabel(tttResult.winner)
                      : isTttDraw
                        ? copy.arcadeDrawLabel
                        : copy.arcadeTurnLabel(turn)}
                  </p>

                  <div className="grid w-full max-w-[264px] grid-cols-3 gap-2">
                    {board.map((cell, idx) => {
                      const inWinLine = tttResult.line?.includes(idx) ?? false;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleTttCell(idx)}
                          className={`flex h-20 cursor-pointer items-center justify-center border font-display text-3xl font-semibold transition-colors ${
                            inWinLine
                              ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                              : 'border-neutral-300 bg-neutral-950/[0.02] text-neutral-950 hover:border-neutral-600 dark:border-neutral-700 dark:bg-white/[0.02] dark:text-white dark:hover:border-neutral-400'
                          }`}
                        >
                          {cell ?? ''}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTapDetent();
                      resetTtt();
                    }}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3.5 py-1 font-mono text-[10.5px] tracking-wider uppercase"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{copy.arcadeResetBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. Archival Portrait Memory Match */}
            {tab === 'memory' && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-neutral-200 py-2.5 dark:border-neutral-800">
                  <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                    <span>
                      {copy.arcadeMemoryMovesLabel}: <strong>{memoryMoves}</strong>
                    </span>
                    <span>
                      {copy.arcadeMemoryPairsLabel}:{' '}
                      <strong>
                        {matchedPairIds.length}/{memoryTotalPairs}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playCardShuffle();
                      resetMemory();
                    }}
                    className="btn-keycap min-h-[30px] cursor-pointer gap-1 px-2.5 py-0.5 font-mono text-[10px] uppercase"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{copy.arcadeResetBtn}</span>
                  </button>
                </div>

                {isMemoryCleared && (
                  <div className="border border-neutral-900 bg-neutral-950/[0.04] px-3 py-2 text-center font-mono text-xs font-semibold tracking-wider uppercase dark:border-white dark:bg-white/[0.06]">
                    {copy.arcadeMemoryCleared} ({memoryMoves} {copy.arcadeMemoryMovesLabel})
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {deck.map((card, idx) => {
                    const matched = matchedPairIds.includes(card.pairId);
                    const revealed = matched || flippedIndices.includes(idx);
                    return (
                      <button
                        key={card.uid}
                        type="button"
                        onClick={() => handleMemoryFlip(idx)}
                        className={`flex h-24 cursor-pointer flex-col items-center justify-center gap-1.5 border p-2 text-center transition-colors ${
                          matched
                            ? 'border-neutral-950 bg-neutral-950/[0.07] dark:border-white dark:bg-white/[0.09]'
                            : revealed
                              ? 'border-neutral-700 bg-white dark:border-neutral-400 dark:bg-neutral-900'
                              : 'border-neutral-300 bg-neutral-950/[0.03] hover:border-neutral-600 dark:border-neutral-800 dark:bg-white/[0.025] dark:hover:border-neutral-500'
                        }`}
                      >
                        {revealed ? (
                          <>
                            {card.avatarUrl ? (
                              <img
                                src={card.avatarUrl}
                                alt={card.label}
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 rounded-full object-cover grayscale"
                              />
                            ) : (
                              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-400 font-mono text-xs">
                                {getInitials(card.label)}
                              </span>
                            )}
                            <span className="w-full truncate text-[11px] font-medium">
                              {card.label}
                            </span>
                          </>
                        ) : (
                          <span className="font-display text-lg text-neutral-400 dark:text-neutral-600">
                            MF
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. High-Low Family Showdown */}
            {tab === 'highlow' && hlRound && (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-y border-neutral-200 py-2.5 font-mono text-xs tabular-nums dark:border-neutral-800">
                  <span>
                    {copy.triviaStreakLabel}: <strong>{hlStreak}</strong>
                  </span>
                  <span>
                    {copy.triviaBestLabel}: <strong>{hlBest}</strong>
                  </span>
                </div>

                <p className="text-center font-display text-lg font-semibold text-neutral-950 dark:text-white">
                  {hlRound.metric === 'messages'
                    ? copy.arcadeHighLowMessagesPrompt
                    : hlRound.metric === 'voice'
                      ? copy.arcadeHighLowVoicePrompt
                      : copy.arcadeHighLowTenurePrompt}
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      { side: 'left' as const, member: hlRound.left },
                      { side: 'right' as const, member: hlRound.right },
                    ]
                  ).map(({ side, member }) => {
                    const isPicked = hlPickedSide === side;
                    const isWinner = hlWinnerSide === side || hlWinnerSide === 'tie';
                    return (
                      <button
                        key={side}
                        type="button"
                        disabled={Boolean(hlPickedSide)}
                        onClick={() => handleHighLowPick(side)}
                        className={`flex flex-col items-center gap-2 border p-4 text-center transition-colors ${
                          hlPickedSide && isWinner
                            ? 'border-neutral-950 bg-neutral-950/[0.06] dark:border-white dark:bg-white/[0.09]'
                            : hlPickedSide && isPicked && !isWinner
                              ? 'border-neutral-400 opacity-60'
                              : 'cursor-pointer border-neutral-300 hover:border-neutral-950 dark:border-neutral-700 dark:hover:border-white'
                        }`}
                      >
                        {member.avatarUrl ? (
                          <img
                            src={member.avatarUrl}
                            alt={member.displayName}
                            referrerPolicy="no-referrer"
                            className="h-14 w-14 rounded-full object-cover grayscale"
                          />
                        ) : (
                          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-neutral-400 font-display text-lg">
                            {getInitials(member.displayName)}
                          </span>
                        )}
                        <span className="font-display text-base font-semibold">
                          {member.displayName}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-500 uppercase dark:text-neutral-400">
                          {member.primaryRole}
                        </span>
                        {hlPickedSide ? (
                          <span className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums">
                            {isWinner && <Check className="h-3.5 w-3.5" />}
                            <span>{formatMetricValue(member, hlRound.metric)}</span>
                          </span>
                        ) : (
                          <span className="mt-1 font-mono text-[10px] text-neutral-400">
                            —
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {hlPickedSide && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="font-mono text-xs font-semibold">
                      {hlWinnerSide === 'tie' || hlWinnerSide === hlPickedSide
                        ? copy.arcadeHighLowCorrect
                        : copy.arcadeHighLowWrong}
                    </span>
                    <PhysicalButton
                      type="button"
                      onClick={() => {
                        soundEngine.playCardShuffle();
                        nextHighLow();
                      }}
                      className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-4 py-1.5 font-mono text-[10.5px] tracking-wider uppercase"
                    >
                      <span>{copy.arcadeHighLowNextBtn}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </PhysicalButton>
                  </div>
                )}
              </div>
            )}

            {/* 4. 8-Player Championship Bracket */}
            {tab === 'bracket' && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-neutral-200 py-2.5 dark:border-neutral-800">
                  <span className="font-display text-sm font-semibold">{copy.arcadeBracketTitle}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playCardShuffle();
                        resetBracket();
                      }}
                      className="btn-keycap min-h-[30px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] uppercase"
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>{copy.arcadeBracketShuffleBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const text = [
                          `🏆 **${copy.arcadeBracketTitle}**`,
                          `QF: ${bracketSeeds[0]} vs ${bracketSeeds[1]} | ${bracketSeeds[2]} vs ${bracketSeeds[3]} | ${bracketSeeds[4]} vs ${bracketSeeds[5]} | ${bracketSeeds[6]} vs ${bracketSeeds[7]}`,
                          `SF: ${qfWinners[0] ?? '?'} vs ${qfWinners[1] ?? '?'} | ${qfWinners[2] ?? '?'} vs ${qfWinners[3] ?? '?'}`,
                          `Final: ${sfWinners[0] ?? '?'} vs ${sfWinners[1] ?? '?'}`,
                          champion ? `Champion: **${champion}**` : '',
                        ]
                          .filter(Boolean)
                          .join('\n');
                        try {
                          await navigator.clipboard.writeText(text);
                          soundEngine.playCopyChime();
                          setCopiedBracket(true);
                          window.setTimeout(() => setCopiedBracket(false), 1600);
                        } catch {
                        }
                      }}
                      className="btn-keycap min-h-[30px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] uppercase"
                    >
                      {copiedBracket ? <Check className="h-3 w-3" /> : null}
                      <span>{copiedBracket ? copy.copiedLabel : copy.arcadeBracketCopyDiscordBtn}</span>
                    </button>
                  </div>
                </div>

                {champion && (
                  <div className="border border-neutral-950 bg-neutral-950/[0.05] px-4 py-3 text-center dark:border-white dark:bg-white/[0.06]">
                    <div className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-500 uppercase">
                      {copy.arcadeBracketChampionLabel}
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-semibold text-neutral-950 dark:text-white">
                      {champion}
                    </div>
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-3">
                  {/* Quarterfinals */}
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase">
                      {copy.arcadeBracketQuarterfinals}
                    </div>
                    {[0, 1, 2, 3].map((matchIdx) => {
                      const a = bracketSeeds[matchIdx * 2];
                      const b = bracketSeeds[matchIdx * 2 + 1];
                      const winner = qfWinners[matchIdx];
                      return (
                        <div key={matchIdx} className="border border-neutral-200 dark:border-neutral-800">
                          {[a, b].map((name) => (
                            <button
                              key={name}
                              type="button"
                              onClick={() => {
                                soundEngine.playTapDetent();
                                const next = [...qfWinners];
                                next[matchIdx] = name;
                                setQfWinners(next);
                                setSfWinners([null, null]);
                                setChampion(null);
                              }}
                              className={`block w-full cursor-pointer truncate border-b last:border-b-0 border-neutral-200 px-2.5 py-1.5 text-start text-xs dark:border-neutral-800 ${
                                winner === name
                                  ? 'bg-neutral-950 font-semibold text-white dark:bg-white dark:text-neutral-950'
                                  : 'hover:bg-neutral-950/[0.04] dark:hover:bg-white/[0.04]'
                              }`}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>

                  {/* Semifinals */}
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase">
                      {copy.arcadeBracketSemifinals}
                    </div>
                    {[0, 1].map((sfIdx) => {
                      const a = qfWinners[sfIdx * 2];
                      const b = qfWinners[sfIdx * 2 + 1];
                      const winner = sfWinners[sfIdx];
                      return (
                        <div key={sfIdx} className="border border-neutral-200 dark:border-neutral-800">
                          {[a, b].map((name, slot) => (
                            <button
                              key={slot}
                              type="button"
                              disabled={!name}
                              onClick={() => {
                                if (!name) return;
                                soundEngine.playRuleStamp();
                                const next = [...sfWinners];
                                next[sfIdx] = name;
                                setSfWinners(next);
                                setChampion(null);
                              }}
                              className={`block w-full truncate border-b last:border-b-0 border-neutral-200 px-2.5 py-2 text-start text-xs dark:border-neutral-800 ${
                                name ? 'cursor-pointer' : 'cursor-default text-neutral-400'
                              } ${
                                winner && winner === name
                                  ? 'bg-neutral-950 font-semibold text-white dark:bg-white dark:text-neutral-950'
                                  : name
                                    ? 'hover:bg-neutral-950/[0.04] dark:hover:bg-white/[0.04]'
                                    : ''
                              }`}
                            >
                              {name ?? '—'}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>

                  {/* Finals */}
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase">
                      {copy.arcadeBracketFinals}
                    </div>
                    <div className="border border-neutral-300 dark:border-neutral-700">
                      {[sfWinners[0], sfWinners[1]].map((name, slot) => (
                        <button
                          key={slot}
                          type="button"
                          disabled={!name}
                          onClick={() => {
                            if (!name) return;
                            soundEngine.playAccessGranted();
                            triggerHaptic(12);
                            setChampion(name);
                          }}
                          className={`block w-full truncate border-b last:border-b-0 border-neutral-200 px-3 py-2.5 text-start text-xs dark:border-neutral-800 ${
                            name ? 'cursor-pointer' : 'cursor-default text-neutral-400'
                          } ${
                            champion && champion === name
                              ? 'bg-neutral-950 font-semibold text-white dark:bg-white dark:text-neutral-950'
                              : name
                                ? 'hover:bg-neutral-950/[0.04] dark:hover:bg-white/[0.04]'
                                : ''
                          }`}
                        >
                          {name ?? '—'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
