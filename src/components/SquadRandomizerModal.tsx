import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy, Mic, Scale, Shuffle, Users, X } from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface SquadRandomizerModalProps {
  open: boolean;
  lang: Language;
  members: SyndicateMember[];
  filteredMembers: SyndicateMember[];
  pinnedIds: string[];
  onClose: () => void;
}

type PoolPreset = 'voice' | 'online' | 'pinned' | 'filtered';
type DraftMode = 'teams' | 'order';

function getMemberScore(m: SyndicateMember): number {
  const voice = m.voiceMinutesTotal ?? m.voiceMinutesMonth ?? m.voiceMinutesWeek ?? m.voiceMinutesToday ?? 0;
  const msgs = m.messagesTotal ?? m.messagesMonth ?? m.messagesWeek ?? m.messagesToday ?? 0;
  return voice * 2 + msgs * 0.25 + (100 - Math.min(99, m.rankOrder * 5));
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function SquadRandomizerModal({
  open,
  lang,
  members,
  filteredMembers,
  pinnedIds,
  onClose,
}: SquadRandomizerModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const skipMotion = Boolean(prefersReducedMotion) || features.tier === 'low';

  const voicePool = useMemo(() => members.filter((m) => m.inVoice), [members]);
  const onlinePool = useMemo(
    () => members.filter((m) => m.inVoice || (m.status && m.status !== 'offline' && m.status !== 'unknown')),
    [members],
  );
  const pinnedPool = useMemo(
    () => members.filter((m) => pinnedIds.includes(m.id)),
    [members, pinnedIds],
  );

  const [preset, setPreset] = useState<PoolPreset>('filtered');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draftMode, setDraftMode] = useState<DraftMode>('teams');
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(2);
  const [balanceSkill, setBalanceSkill] = useState(true);
  const [draftSeed, setDraftSeed] = useState(1);
  const [copiedDiscord, setCopiedDiscord] = useState(false);

  const poolMembers = useMemo(() => {
    switch (preset) {
      case 'voice':
        return voicePool;
      case 'online':
        return onlinePool;
      case 'pinned':
        return pinnedPool;
      case 'filtered':
        return filteredMembers;
    }
  }, [filteredMembers, onlinePool, pinnedPool, preset, voicePool]);

  useEffect(() => {
    if (!open) return;
    if (voicePool.length >= 2) {
      setPreset('voice');
      setSelectedIds(voicePool.map((m) => m.id));
    } else if (onlinePool.length >= 2) {
      setPreset('online');
      setSelectedIds(onlinePool.map((m) => m.id));
    } else if (pinnedPool.length >= 2) {
      setPreset('pinned');
      setSelectedIds(pinnedPool.map((m) => m.id));
    } else {
      setPreset('filtered');
      setSelectedIds(filteredMembers.slice(0, 12).map((m) => m.id));
    }
    setDraftSeed((s) => s + 1);
  }, [open, voicePool, onlinePool, pinnedPool, filteredMembers]);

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

  const applyPreset = useCallback(
    (next: PoolPreset) => {
      soundEngine.playBrassDetent(1);
      triggerHaptic(5);
      setPreset(next);
      const source =
        next === 'voice'
          ? voicePool
          : next === 'online'
            ? onlinePool
            : next === 'pinned'
              ? pinnedPool
              : filteredMembers;
      setSelectedIds(source.slice(0, next === 'filtered' ? 16 : source.length).map((m) => m.id));
      setDraftSeed((s) => s + 1);
    },
    [filteredMembers, onlinePool, pinnedPool, voicePool],
  );

  const selectedMembers = useMemo(() => {
    const idSet = new Set(selectedIds);
    return poolMembers.filter((m) => idSet.has(m.id));
  }, [poolMembers, selectedIds]);

  const draftResult = useMemo(() => {
    if (selectedMembers.length < 2) {
      return { teams: [] as SyndicateMember[][], order: [] as SyndicateMember[] };
    }
    // Depend on draftSeed explicitly so reshuffling always rolls a new permutation
    void draftSeed;

    if (draftMode === 'order') {
      return {
        teams: [],
        order: shuffleArray(selectedMembers),
      };
    }

    const effectiveTeamCount = Math.min(teamCount, selectedMembers.length);
    const teams: SyndicateMember[][] = Array.from({ length: effectiveTeamCount }, () => []);

    if (balanceSkill) {
      // Shuffle first to break ties fairly, then serpentine draft by activity score
      const jittered = shuffleArray(selectedMembers).sort((a, b) => getMemberScore(b) - getMemberScore(a));
      jittered.forEach((member, idx) => {
        const round = Math.floor(idx / effectiveTeamCount);
        const offset = idx % effectiveTeamCount;
        const targetTeam = round % 2 === 0 ? offset : effectiveTeamCount - 1 - offset;
        teams[targetTeam].push(member);
      });
    } else {
      const shuffled = shuffleArray(selectedMembers);
      shuffled.forEach((member, idx) => {
        teams[idx % effectiveTeamCount].push(member);
      });
    }

    return { teams, order: [] };
  }, [balanceSkill, draftMode, draftSeed, selectedMembers, teamCount]);

  const handleCopyDiscord = async () => {
    if (selectedMembers.length < 2) return;
    let text = '';
    if (draftMode === 'order') {
      const lines = draftResult.order.map((m, idx) => `${idx + 1}. <@${m.id}> (${m.displayName})`);
      text = `**${copy.squadsModeOrder}**\n${lines.join('\n')}`;
    } else {
      const blocks = draftResult.teams.map((team, idx) => {
        const rosterLines = team.map(
          (m, mIdx) => `${mIdx === 0 ? '★ ' : '• '}<@${m.id}> (${m.displayName})`,
        );
        return `**${copy.squadsTeamTitle(idx + 1)}**\n${rosterLines.join('\n')}`;
      });
      text = blocks.join('\n\n');
    }

    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }

    if (ok) {
      triggerHaptic(8);
      soundEngine.playCopyChime();
      setCopiedDiscord(true);
      window.setTimeout(() => setCopiedDiscord(false), 1800);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="squad-randomizer-backdrop"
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
          aria-label={copy.squadsModalTitle}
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
                <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
                  {copy.squadsModalTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.squadsModalSubheading}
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

            {/* Pool Preset + Draft Controls */}
            <div className="mt-4 space-y-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.squadsPoolLabel}
                </span>
                <div className="dock-tray max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap">
                  {(
                    [
                      { id: 'voice', label: `${copy.squadsPoolVoice} (${voicePool.length})`, icon: Mic },
                      { id: 'online', label: `${copy.squadsPoolOnline} (${onlinePool.length})`, icon: Users },
                      { id: 'pinned', label: `${copy.squadsPoolPinned} (${pinnedPool.length})`, icon: Users },
                      { id: 'filtered', label: `${copy.squadsPoolFiltered} (${filteredMembers.length})`, icon: Users },
                    ] as const
                  ).map((opt) => {
                    const active = preset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyPreset(opt.id)}
                        className={`dock-key h-7 cursor-pointer px-2.5 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap ${
                          active
                            ? 'dock-key-pill-active text-[#faf9f5] dark:text-neutral-950'
                            : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Member checkboxes */}
              {poolMembers.length > 0 && (
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
                    <span className="tabular-nums">
                      {copy.squadsSelectedCount(selectedMembers.length, poolMembers.length)}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(5);
                          soundEngine.playTapDetent();
                          setSelectedIds(poolMembers.map((m) => m.id));
                        }}
                        className="cursor-pointer underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
                      >
                        {copy.squadsSelectAllBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(5);
                          soundEngine.playTapDetent();
                          setSelectedIds([]);
                        }}
                        className="cursor-pointer underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
                      >
                        {copy.squadsClearPoolBtn}
                      </button>
                    </div>
                  </div>
                  <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain border border-neutral-200 p-2 dark:border-neutral-800 sm:grid-cols-3">
                    {poolMembers.map((m) => {
                      const checked = selectedIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic(4);
                            soundEngine.playTapDetent();
                            setSelectedIds((prev) =>
                              prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                            );
                          }}
                          className={`flex cursor-pointer items-center gap-2 rounded-[2px] border px-2 py-1.5 text-start text-[11px] transition-colors ${
                            checked
                              ? 'border-neutral-900 bg-neutral-950/[0.06] font-medium text-neutral-950 dark:border-neutral-400 dark:bg-white/[0.08] dark:text-white'
                              : 'border-neutral-200 text-neutral-600 hover:border-neutral-400 dark:border-neutral-800 dark:text-neutral-400'
                          }`}
                        >
                          <span
                            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center border ${
                              checked
                                ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                                : 'border-neutral-400 dark:border-neutral-600'
                            }`}
                          >
                            {checked && <Check className="h-2.5 w-2.5" />}
                          </span>
                          <span dir="auto" className="truncate">
                            {m.displayName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode + Count + Balance controls */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="dock-tray">
                    {(
                      [
                        { id: 'teams', label: copy.squadsModeTeams },
                        { id: 'order', label: copy.squadsModeOrder },
                      ] as const
                    ).map((mOpt) => (
                      <button
                        key={mOpt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(5);
                          soundEngine.playBrassDetent(1);
                          setDraftMode(mOpt.id);
                        }}
                        className={`dock-key h-7 cursor-pointer px-2.5 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap ${
                          draftMode === mOpt.id
                            ? 'dock-key-pill-active text-[#faf9f5] dark:text-neutral-950'
                            : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                        }`}
                      >
                        {mOpt.label}
                      </button>
                    ))}
                  </div>

                  {draftMode === 'teams' && (
                    <>
                      <div className="dock-tray">
                        {([2, 3, 4] as const).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => {
                              triggerHaptic(5);
                              soundEngine.playBrassDetent(n - 1);
                              setTeamCount(n);
                            }}
                            className={`dock-key h-7 cursor-pointer px-2.5 font-mono text-[10px] font-medium tabular-nums ${
                              teamCount === n
                                ? 'dock-key-pill-active text-[#faf9f5] dark:text-neutral-950'
                                : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                            }`}
                          >
                            {n} {copy.squadsTeamsCountLabel}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        aria-pressed={balanceSkill}
                        onClick={() => {
                          triggerHaptic(5);
                          soundEngine.playToggleSwitch(!balanceSkill);
                          setBalanceSkill((v) => !v);
                        }}
                        className={`h-8 cursor-pointer gap-1.5 px-2.5 font-mono text-[10px] tracking-wider uppercase whitespace-nowrap ${
                          balanceSkill ? 'btn-keycap-active' : 'btn-keycap'
                        }`}
                      >
                        <Scale className="h-3 w-3" aria-hidden="true" />
                        <span>{copy.squadsBalanceSkillLabel}</span>
                      </button>
                    </>
                  )}
                </div>

                <PhysicalButton
                  onClick={() => {
                    triggerHaptic(10);
                    soundEngine.playCardShuffle();
                    setDraftSeed((s) => s + 1);
                  }}
                  disabled={selectedMembers.length < 2}
                  magneticStrength={2}
                  tiltStrength={6}
                  soundMode="none"
                  className="btn-keycap-primary min-h-[34px] cursor-pointer gap-1.5 px-3.5 py-1.5 font-mono text-[10.5px] font-medium tracking-wider uppercase whitespace-nowrap disabled:opacity-45"
                >
                  <Shuffle className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{copy.squadsShuffleBtn}</span>
                </PhysicalButton>
              </div>
            </div>

            {/* Generated Squads / Turn Order Output */}
            <div className="mt-4">
              {selectedMembers.length < 2 ? (
                <p className="py-8 text-center text-xs text-neutral-600 dark:text-neutral-400">
                  {copy.squadsPoolEmpty}
                </p>
              ) : draftMode === 'order' ? (
                <ol className="divide-y divide-neutral-200 border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                  {draftResult.order.map((member, idx) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-mono text-xs font-semibold text-neutral-500 tabular-nums dark:text-neutral-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span dir="auto" className="truncate font-display text-lg font-semibold">
                          {member.displayName}
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-neutral-600 dark:text-neutral-400">
                        {member.primaryRole}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {draftResult.teams.map((team, tIdx) => (
                    <div
                      key={tIdx}
                      className="rounded-[2px] border border-neutral-300/90 bg-neutral-950/[0.015] p-3.5 dark:border-neutral-800 dark:bg-white/[0.015]"
                    >
                      <div className="mb-2 flex items-baseline justify-between border-b border-neutral-200 pb-2 dark:border-neutral-800">
                        <h3 className="font-mono text-[10.5px] font-semibold tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
                          {copy.squadsTeamTitle(tIdx + 1)}
                        </h3>
                        <span className="font-mono text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                          {team.length}
                        </span>
                      </div>
                      <ul className="space-y-1.5">
                        {team.map((m, mIdx) => (
                          <li key={m.id} className="flex items-baseline justify-between gap-2 text-xs">
                            <span dir="auto" className="truncate font-medium text-neutral-900 dark:text-neutral-100">
                              {m.displayName}
                            </span>
                            <span className="shrink-0 font-mono text-[9.5px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                              {mIdx === 0 ? copy.squadsCaptainLabel : m.primaryRole}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Copy Discord Button */}
            {selectedMembers.length >= 2 && (
              <div className="mt-5 flex justify-end border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <PhysicalButton
                  onClick={() => void handleCopyDiscord()}
                  magneticStrength={2}
                  tiltStrength={6}
                  soundMode="none"
                  className="btn-keycap min-h-[38px] cursor-pointer gap-2 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider uppercase"
                >
                  {copiedDiscord ? (
                    <>
                      <Check className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{copy.copiedLabel}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{copy.squadsCopyDiscordBtn}</span>
                    </>
                  )}
                </PhysicalButton>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
