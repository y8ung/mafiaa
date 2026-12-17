import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Award, Check, Eye, Sparkles, X } from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { getMemberHonors, type HonorId } from '../utils/memberHonors';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface MemberTriviaModalProps {
  open: boolean;
  lang: Language;
  members: SyndicateMember[];
  onClose: () => void;
  onInspectMember?: (member: SyndicateMember) => void;
}

interface TriviaRound {
  target: SyndicateMember;
  choices: SyndicateMember[];
}

const BEST_STORAGE_KEY = 'mafia-trivia-best';

function buildRound(members: SyndicateMember[], excludeId?: string): TriviaRound | null {
  if (members.length < 4) return null;
  const pool = excludeId && members.length > 4 ? members.filter((m) => m.id !== excludeId) : members;
  const target = pool[Math.floor(Math.random() * pool.length)];
  const decoys = [...members]
    .filter((m) => m.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const choices = [target, ...decoys].sort(() => Math.random() - 0.5);
  return { target, choices };
}

function getDaysSince(iso: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

function formatYear(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : String(d.getUTCFullYear());
}

export function MemberTriviaModal({
  open,
  lang,
  members,
  onClose,
  onInspectMember,
}: MemberTriviaModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const skipMotion = Boolean(prefersReducedMotion) || features.tier === 'low';

  const [round, setRound] = useState<TriviaRound | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [peekPortrait, setPeekPortrait] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const saved = Number(window.localStorage.getItem(BEST_STORAGE_KEY) || '0');
    return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
  });

  const nextRound = useCallback(
    (previousTargetId?: string) => {
      const built = buildRound(members, previousTargetId);
      setRound(built);
      setPickedId(null);
      setPeekPortrait(false);
    },
    [members],
  );

  useEffect(() => {
    if (open) {
      nextRound();
    }
  }, [open, nextRound]);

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

  const honorLabel = (id: HonorId): string => {
    switch (id) {
      case 'high_council':
        return copy.honorHighCouncil;
      case 'veteran':
        return copy.honorVeteran;
      case 'voice_sentinel':
        return copy.honorVoiceSentinel;
      case 'grand_orator':
        return copy.honorGrandOrator;
      case 'live_voice':
        return copy.honorLiveVoice;
    }
  };

  const handleChoose = (choiceId: string) => {
    if (!round || pickedId) return;
    setPickedId(choiceId);
    const isCorrect = choiceId === round.target.id;
    if (isCorrect) {
      triggerHaptic(12);
      soundEngine.playAccessGranted();
      setScore((s) => s + (peekPortrait ? 1 : 2));
      setStreak((prev) => {
        const next = prev + 1;
        setBestStreak((best) => {
          const updated = Math.max(best, next);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(BEST_STORAGE_KEY, String(updated));
          }
          return updated;
        });
        return next;
      });
    } else {
      triggerHaptic(6);
      soundEngine.playTapDetent();
      setStreak(0);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && round && (
        <motion.div
          key="member-trivia-backdrop"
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
          aria-label={copy.triviaModalTitle}
        >
          <motion.div
            initial={skipMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={skipMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[3px] border border-neutral-400/80 bg-[#fbfaf6] p-4 text-neutral-950 shadow-[0_24px_60px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-[#0d0d10] dark:text-white sm:p-7"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
                  {copy.triviaModalTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.triviaModalSubheading}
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

            {/* Score Strip */}
            <dl className="mt-4 grid grid-cols-3 divide-x divide-neutral-200 border-y border-neutral-200 py-2.5 text-center dark:divide-neutral-800 dark:border-neutral-800">
              <div>
                <dt className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                  {copy.triviaScoreLabel}
                </dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold tabular-nums">{score}</dd>
              </div>
              <div>
                <dt className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                  {copy.triviaStreakLabel}
                </dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold tabular-nums">{streak}</dd>
              </div>
              <div>
                <dt className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                  {copy.triviaBestLabel}
                </dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold tabular-nums">{bestStreak}</dd>
              </div>
            </dl>

            {/* Clues Dossier Card */}
            <div className="mt-4 rounded-[2px] border border-neutral-300/90 bg-neutral-950/[0.015] p-4 dark:border-neutral-800 dark:bg-white/[0.015]">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <div className="relative flex flex-col items-center gap-1.5">
                  {round.target.avatarUrl ? (
                    <img
                      src={round.target.avatarUrl}
                      alt="Target portrait"
                      referrerPolicy="no-referrer"
                      className={`h-16 w-16 rounded-full border border-neutral-400 object-cover grayscale contrast-125 transition-all duration-300 dark:border-neutral-600 ${
                        pickedId
                          ? 'blur-0 scale-100'
                          : peekPortrait
                            ? 'blur-[3px] scale-105'
                            : 'blur-[11px] scale-95 opacity-75'
                      }`}
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-neutral-400 bg-neutral-950 font-mono text-lg font-semibold text-white dark:border-neutral-600 dark:bg-white dark:text-neutral-950">
                      {pickedId ? round.target.displayName.slice(0, 2).toUpperCase() : '?'}
                    </div>
                  )}
                  {!pickedId && round.target.avatarUrl && !peekPortrait && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(5);
                        soundEngine.playLoupeToggle(true);
                        setPeekPortrait(true);
                      }}
                      className="btn-keycap cursor-pointer gap-1 px-2 py-0.5 font-mono text-[9px] tracking-wider uppercase whitespace-nowrap"
                    >
                      <Eye className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>{copy.triviaRevealAvatarBtn}</span>
                    </button>
                  )}
                </div>

                <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="font-mono text-[9.5px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                      {copy.triviaClueRank}
                    </dt>
                    <dd dir="auto" className="mt-0.5 truncate font-semibold text-neutral-950 dark:text-white">
                      {round.target.primaryRole}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[9.5px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                      {copy.triviaClueJoined}
                    </dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-neutral-800 tabular-nums dark:text-neutral-200">
                      {formatYear(round.target.joinedAt)} · {getDaysSince(round.target.joinedAt)}d
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[9.5px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                      {copy.triviaClueActivity}
                    </dt>
                    <dd className="mt-0.5 font-mono text-[11px] text-neutral-800 tabular-nums dark:text-neutral-200">
                      {(
                        round.target.messagesTotal ??
                        round.target.messagesMonth ??
                        round.target.messagesWeek ??
                        round.target.messagesToday ??
                        0
                      ).toLocaleString()}{' '}
                      ·{' '}
                      {formatVoiceDuration(
                        round.target.voiceMinutesTotal ??
                          round.target.voiceMinutesMonth ??
                          round.target.voiceMinutesWeek ??
                          round.target.voiceMinutesToday ??
                          0,
                        lang,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[9.5px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                      {copy.triviaClueHonors}
                    </dt>
                    <dd className="mt-0.5 truncate font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                      {(() => {
                        const honors = getMemberHonors(round.target);
                        return honors.length > 0 ? honors.map(honorLabel).join(' · ') : '—';
                      })()}
                    </dd>
                  </div>
                </dl>
              </div>

              {round.target.bio && (
                <p
                  dir="auto"
                  className="mt-3 border-t border-neutral-200 pt-2.5 font-display text-sm italic text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                >
                  “{round.target.bio}”
                </p>
              )}
            </div>

            {/* 4 Choices */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {round.choices.map((choice) => {
                const isTarget = choice.id === round.target.id;
                const isPicked = pickedId === choice.id;
                let stateClass = 'btn-keycap';
                if (pickedId) {
                  if (isTarget) {
                    stateClass = 'btn-keycap-primary';
                  } else if (isPicked) {
                    stateClass =
                      'btn-keycap border-red-800/70 bg-red-950/10 text-red-900 dark:border-red-400/60 dark:bg-red-950/30 dark:text-red-200';
                  } else {
                    stateClass = 'btn-keycap opacity-55';
                  }
                }
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={Boolean(pickedId)}
                    onClick={() => handleChoose(choice.id)}
                    className={`${stateClass} flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-start disabled:cursor-default`}
                  >
                    <div className="min-w-0">
                      <p dir="auto" className="truncate font-display text-lg font-semibold leading-tight">
                        {choice.displayName}
                      </p>
                      <p dir="ltr" className="truncate font-mono text-[10px] opacity-70">
                        @{choice.username}
                      </p>
                    </div>
                    {pickedId && isTarget && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {/* Feedback & Next */}
            {pickedId && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-neutral-900 dark:text-neutral-100">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {pickedId === round.target.id
                      ? copy.triviaCorrectFeedback
                      : copy.triviaWrongFeedback(round.target.displayName)}
                  </span>
                </span>

                <div className="flex items-center gap-2">
                  {onInspectMember && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onInspectMember(round.target);
                      }}
                      className="btn-keycap min-h-[36px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase"
                    >
                      <Award className="h-3 w-3" aria-hidden="true" />
                      <span>{copy.issueCredentialLabel}</span>
                    </button>
                  )}
                  <PhysicalButton
                    onClick={() => {
                      triggerHaptic(7);
                      soundEngine.playPageTurn();
                      nextRound(round.target.id);
                    }}
                    magneticStrength={2}
                    tiltStrength={6}
                    soundMode="none"
                    className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] font-medium tracking-wider uppercase"
                  >
                    <span className="relative z-10">{copy.triviaNextBtn}</span>
                    <ArrowRight className="relative z-10 h-3.5 w-3.5 rtl:rotate-180" />
                  </PhysicalButton>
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
