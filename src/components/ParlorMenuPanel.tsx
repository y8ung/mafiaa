import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Eye,
  Gamepad2,
  Gavel,
  Mic,
  Shuffle,
  Sparkles,
  Users,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface ParlorMenuPanelProps {
  lang: Language;
  members: SyndicateMember[];
  onOpenArcade: () => void;
  onOpenMafiaNight: () => void;
  onOpenTrivia: () => void;
  onOpenSquads: () => void;
  onInspectMember: (member: SyndicateMember) => void;
  onJumpToMember: (member: SyndicateMember) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function ParlorMenuPanel({
  lang,
  members,
  onOpenArcade,
  onOpenMafiaNight,
  onOpenTrivia,
  onOpenSquads,
  onInspectMember,
  onJumpToMember,
}: ParlorMenuPanelProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const [drawnMember, setDrawnMember] = useState<SyndicateMember | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const handleDrawRandom = () => {
    if (isDrawing || members.length === 0) return;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const pool = members.length > 1 && drawnMember
      ? members.filter((m) => m.id !== drawnMember.id)
      : members;
    const winner = pool[Math.floor(Math.random() * pool.length)];
    if (!winner) return;

    if (prefersReducedMotion || members.length < 3) {
      triggerHaptic(10);
      soundEngine.playCardDraw();
      setDrawnMember(winner);
      return;
    }

    setIsDrawing(true);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const id = window.setTimeout(() => {
        const preview = members[Math.floor(Math.random() * members.length)];
        if (preview) setDrawnMember(preview);
        soundEngine.playTapDetent();
      }, i * 55);
      timersRef.current.push(id);
    }
    const finalId = window.setTimeout(() => {
      setIsDrawing(false);
      triggerHaptic(12);
      soundEngine.playCardDraw();
      setDrawnMember(winner);
    }, steps * 55 + 30);
    timersRef.current.push(finalId);
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-8 py-6"
    >
      {/* Header */}
      <div className="border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <p className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-neutral-600 uppercase dark:text-neutral-400">
          <Gamepad2 className="h-3 w-3" aria-hidden="true" />
          <span>{copy.tabGamesMenu}</span>
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-neutral-950 text-balance dark:text-white sm:text-3xl">
          {copy.gamesMenuHeading}
        </h2>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-sm">
          {copy.gamesMenuSubheading}
        </p>
      </div>

      {/* Unified Parlor & Games Menu Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* 01. Parlor Games Arcade */}
        <article className="flex flex-col justify-between gap-4 rounded-[3px] border border-neutral-200 bg-white/75 p-4 dark:border-neutral-800 dark:bg-neutral-950/60 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                01 · {copy.arcadeTabTtt} / {copy.arcadeTabMemory} / {copy.arcadeTabHighLow} / {copy.arcadeTabBracket}
              </p>
              <Gamepad2 className="h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              {copy.arcadeModalTitle}
            </h3>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.arcadeModalSubheading}
            </p>
          </div>
          <div className="pt-1">
            <PhysicalButton
              onClick={() => {
                triggerHaptic(7);
                soundEngine.playDrawerShift(true);
                onOpenArcade();
              }}
              className="btn-keycap-primary min-h-[42px] w-full cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase sm:w-auto"
            >
              <Gamepad2 className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{copy.gamesMenuOpenBtn(copy.arcadeBtnLabel)}</span>
            </PhysicalButton>
          </div>
        </article>

        {/* 02. Mafia Night Referee */}
        <article className="flex flex-col justify-between gap-4 rounded-[3px] border border-neutral-200 bg-white/75 p-4 dark:border-neutral-800 dark:bg-neutral-950/60 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                02 · {copy.mafiaNightRoleDon} · {copy.mafiaNightRoleDetective} · {copy.mafiaNightRoleDoctor}
              </p>
              <Gavel className="h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              {copy.mafiaNightModalTitle}
            </h3>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.mafiaNightModalSubheading}
            </p>
          </div>
          <div className="pt-1">
            <PhysicalButton
              onClick={() => {
                triggerHaptic(7);
                soundEngine.playGavelStrike(true);
                onOpenMafiaNight();
              }}
              className="btn-keycap-primary min-h-[42px] w-full cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase sm:w-auto"
            >
              <Gavel className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{copy.gamesMenuOpenBtn(copy.mafiaNightBtnLabel)}</span>
            </PhysicalButton>
          </div>
        </article>

        {/* 03. Family Trivia Quiz */}
        <article className="flex flex-col justify-between gap-4 rounded-[3px] border border-neutral-200 bg-white/75 p-4 dark:border-neutral-800 dark:bg-neutral-950/60 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                03 · {copy.triviaScoreLabel} / {copy.triviaStreakLabel}
              </p>
              <Sparkles className="h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              {copy.triviaModalTitle}
            </h3>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.triviaModalSubheading}
            </p>
          </div>
          <div className="pt-1">
            {members.length >= 4 ? (
              <PhysicalButton
                onClick={() => {
                  triggerHaptic(7);
                  soundEngine.playDrawerShift(true);
                  onOpenTrivia();
                }}
                className="btn-keycap min-h-[42px] w-full cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase sm:w-auto"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.gamesMenuOpenBtn(copy.triviaBtnLabel)}</span>
              </PhysicalButton>
            ) : (
              <p className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                {copy.gamesMenuNeedMembers(4)}
              </p>
            )}
          </div>
        </article>

        {/* 04. Squad Randomizer */}
        <article className="flex flex-col justify-between gap-4 rounded-[3px] border border-neutral-200 bg-white/75 p-4 dark:border-neutral-800 dark:bg-neutral-950/60 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                04 · {copy.squadsModeTeams} / {copy.squadsModeOrder}
              </p>
              <Users className="h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              {copy.squadsModalTitle}
            </h3>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.squadsModalSubheading}
            </p>
          </div>
          <div className="pt-1">
            {members.length >= 2 ? (
              <PhysicalButton
                onClick={() => {
                  triggerHaptic(7);
                  soundEngine.playDrawerShift(true);
                  onOpenSquads();
                }}
                className="btn-keycap min-h-[42px] w-full cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase sm:w-auto"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.gamesMenuOpenBtn(copy.squadsBtnLabel)}</span>
              </PhysicalButton>
            ) : (
              <p className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                {copy.gamesMenuNeedMembers(2)}
              </p>
            )}
          </div>
        </article>
      </div>

      {/* 05. Random Member Spotlight Draw (Integrated inside the 1 Menu) */}
      <article className="rounded-[3px] border border-neutral-200 bg-white/75 p-4 dark:border-neutral-800 dark:bg-neutral-950/60 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
              05 · {copy.ledgerKicker}
            </p>
            <h3 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              {copy.randomSpotlightLabel}
            </h3>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.gamesMenuDrawDesc}
            </p>
          </div>
          <PhysicalButton
            disabled={isDrawing || members.length === 0}
            onClick={handleDrawRandom}
            className="btn-keycap min-h-[42px] shrink-0 cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase"
          >
            <Shuffle
              className={`h-3.5 w-3.5 ${isDrawing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isDrawing ? copy.drawingMemberLabel : copy.randomSpotlightLabel}</span>
          </PhysicalButton>
        </div>

        {drawnMember && (
          <div className="mt-5 flex flex-col gap-4 border-t border-neutral-200 pt-4 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
              {drawnMember.avatarUrl ? (
                <img
                  src={drawnMember.avatarUrl}
                  alt={drawnMember.displayName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-neutral-300 font-mono text-sm font-semibold dark:border-neutral-700">
                  {getInitials(drawnMember.displayName)}
                </span>
              )}
              <div className="min-w-0">
                <p dir="auto" className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white">
                  {drawnMember.displayName}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400">
                  <span>@{drawnMember.username}</span>
                  <span aria-hidden="true">·</span>
                  <span>{drawnMember.primaryRole}</span>
                  {(drawnMember.voiceMinutesTotal ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                        {formatVoiceDuration(drawnMember.voiceMinutesTotal ?? 0, lang)}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  soundEngine.playCredentialStamp();
                  onInspectMember(drawnMember);
                }}
                className="btn-keycap-primary min-h-[38px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider uppercase"
              >
                <Eye className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                <span className="relative z-10">{copy.gamesMenuInspectBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  soundEngine.playPageTurn();
                  onJumpToMember(drawnMember);
                }}
                className="btn-keycap min-h-[38px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider uppercase"
              >
                <span>{copy.tabRoster}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </article>
    </motion.div>
  );
}
