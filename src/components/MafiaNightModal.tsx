import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Eye,
  EyeOff,
  Gavel,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface MafiaNightModalProps {
  open: boolean;
  lang: Language;
  members: SyndicateMember[];
  onClose: () => void;
}

type SecretRole = 'don' | 'mafia' | 'detective' | 'doctor' | 'citizen';
type SessionStage = 'setup' | 'deal' | 'table';

interface SeatedPlayer {
  id: string;
  name: string;
  avatarUrl: string | null;
  role: SecretRole;
  seen: boolean;
  alive: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function MafiaNightModal({ open, lang, members, onClose }: MafiaNightModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const skipMotion = Boolean(prefersReducedMotion) || features.tier === 'low';

  const [stage, setStage] = useState<SessionStage>('setup');
  const [candidates, setCandidates] = useState<Array<{ id: string; name: string; avatarUrl: string | null }>>([]);
  const [guestName, setGuestName] = useState('');
  const [mafiaCount, setMafiaCount] = useState(2);
  const [withDetective, setWithDetective] = useState(true);
  const [withDoctor, setWithDoctor] = useState(true);

  const [players, setPlayers] = useState<SeatedPlayer[]>([]);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [phaseKind, setPhaseKind] = useState<'night' | 'day'>('night');
  const [phaseNum, setPhaseNum] = useState(1);
  const [peekRoles, setPeekRoles] = useState(false);

  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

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

  useEffect(() => {
    if (!open || !timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          soundEngine.playGavelStrike(true);
          triggerHaptic(14);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, timerRunning]);

  const roleLabel = (role: SecretRole): string => {
    switch (role) {
      case 'don':
        return copy.mafiaNightRoleDon;
      case 'mafia':
        return copy.mafiaNightRoleMafia;
      case 'detective':
        return copy.mafiaNightRoleDetective;
      case 'doctor':
        return copy.mafiaNightRoleDoctor;
      default:
        return copy.mafiaNightRoleCitizen;
    }
  };

  const toggleMemberCandidate = (m: SyndicateMember) => {
    soundEngine.playTapDetent();
    setCandidates((prev) => {
      const exists = prev.some((c) => c.id === m.id);
      if (exists) return prev.filter((c) => c.id !== m.id);
      if (prev.length >= 16) return prev;
      return [...prev, { id: m.id, name: m.displayName, avatarUrl: m.avatarUrl }];
    });
  };

  const fillVoiceOrOnline = () => {
    const sorted = [...members]
      .filter((m) => m.inVoice || (m.status && m.status !== 'offline' && m.status !== 'unknown'))
      .sort((a, b) => (b.inVoice ? 1 : 0) - (a.inVoice ? 1 : 0) || a.rankOrder - b.rankOrder)
      .slice(0, 10);
    const pool = sorted.length >= 4 ? sorted : members.slice(0, 8);
    soundEngine.playCardShuffle();
    setCandidates(pool.map((m) => ({ id: m.id, name: m.displayName, avatarUrl: m.avatarUrl })));
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guestName.trim().slice(0, 28);
    if (!clean || candidates.length >= 16) return;
    soundEngine.playTapDetent();
    setCandidates((prev) => [
      ...prev,
      { id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: clean, avatarUrl: null },
    ]);
    setGuestName('');
  };

  const maxAllowedMafia = Math.max(1, Math.floor((candidates.length - 1) / 3));
  const effectiveMafia = Math.min(mafiaCount, maxAllowedMafia);

  const handleDealRoles = () => {
    if (candidates.length < 4) return;
    const deck: SecretRole[] = [];
    for (let i = 0; i < effectiveMafia; i++) {
      deck.push(i === 0 ? 'don' : 'mafia');
    }
    if (withDetective && deck.length < candidates.length) deck.push('detective');
    if (withDoctor && deck.length < candidates.length) deck.push('doctor');
    while (deck.length < candidates.length) {
      deck.push('citizen');
    }

    const shuffled = [...deck].sort(() => Math.random() - 0.5);
    const dealt: SeatedPlayer[] = candidates.map((c, idx) => ({
      id: c.id,
      name: c.name,
      avatarUrl: c.avatarUrl,
      role: shuffled[idx],
      seen: false,
      alive: true,
    }));

    soundEngine.playCardShuffle();
    triggerHaptic(10);
    setPlayers(dealt);
    setRevealingId(null);
    setPhaseKind('night');
    setPhaseNum(1);
    setPeekRoles(false);
    setTimerRunning(false);
    setTimerSeconds(90);
    setStage('deal');
  };

  const revealingPlayer = useMemo(
    () => players.find((p) => p.id === revealingId) ?? null,
    [players, revealingId],
  );

  const aliveCounts = useMemo(() => {
    let mafiaAlive = 0;
    let townAlive = 0;
    for (const p of players) {
      if (!p.alive) continue;
      if (p.role === 'don' || p.role === 'mafia') mafiaAlive += 1;
      else townAlive += 1;
    }
    return { mafiaAlive, townAlive };
  }, [players]);

  const memberPreviewList = useMemo(() => {
    return [...members]
      .sort((a, b) => (b.inVoice ? 1 : 0) - (a.inVoice ? 1 : 0) || a.rankOrder - b.rankOrder)
      .slice(0, 32);
  }, [members]);

  if (typeof document === 'undefined') return null;

  const mm = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const ss = String(timerSeconds % 60).padStart(2, '0');

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="mafia-night-backdrop"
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
          aria-label={copy.mafiaNightModalTitle}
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
                  <Gavel className="h-5 w-5" aria-hidden="true" />
                  <span>{copy.mafiaNightModalTitle}</span>
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.mafiaNightModalSubheading}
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

            {/* Stage 1: Table Setup */}
            {stage === 'setup' && (
              <div className="mt-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.14em] uppercase">
                    {copy.mafiaNightRosterLabel}: {candidates.length} / 16
                  </span>
                  <div className="flex items-center gap-2">
                    {members.length >= 4 && (
                      <button
                        type="button"
                        onClick={fillVoiceOrOnline}
                        className="btn-keycap min-h-[30px] cursor-pointer gap-1 px-2.5 py-1 font-mono text-[10px] uppercase"
                      >
                        <Users className="h-3 w-3" />
                        <span>{copy.mafiaNightFillVoiceBtn}</span>
                      </button>
                    )}
                    {candidates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setCandidates([]);
                        }}
                        className="font-mono text-[10px] text-neutral-500 underline underline-offset-4 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                      >
                        {copy.squadsClearPoolBtn}
                      </button>
                    )}
                  </div>
                </div>

                {/* Add custom guest */}
                <form onSubmit={handleAddGuest} className="flex gap-2">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder={copy.mafiaNightAddGuestPlaceholder}
                    maxLength={28}
                    className="flex-1 border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <button
                    type="submit"
                    disabled={!guestName.trim()}
                    className="btn-keycap min-h-[34px] cursor-pointer gap-1 px-3 py-1 font-mono text-[10px] uppercase disabled:opacity-45"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{copy.mafiaNightAddGuestBtn}</span>
                  </button>
                </form>

                {/* Selected seats */}
                {candidates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 border border-neutral-200/90 p-2.5 dark:border-neutral-800">
                    {candidates.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setCandidates((prev) => prev.filter((item) => item.id !== c.id));
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 border border-neutral-900 bg-neutral-950 px-2 py-1 text-[11px] font-medium text-white dark:border-white dark:bg-white dark:text-neutral-950"
                      >
                        <span>{c.name}</span>
                        <X className="h-2.5 w-2.5" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Synced guild members picker */}
                {memberPreviewList.length > 0 && (
                  <div className="max-h-44 overflow-y-auto border border-neutral-200/80 p-2.5 dark:border-neutral-800">
                    <div className="grid gap-1.5 sm:grid-cols-3">
                      {memberPreviewList.map((m) => {
                        const selected = candidates.some((c) => c.id === m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleMemberCandidate(m)}
                            className={`flex cursor-pointer items-center justify-between gap-2 border px-2.5 py-1.5 text-start text-xs transition-colors ${
                              selected
                                ? 'border-neutral-950 bg-neutral-950/[0.06] font-semibold dark:border-white dark:bg-white/[0.08]'
                                : 'border-neutral-200 hover:border-neutral-500 dark:border-neutral-800 dark:hover:border-neutral-500'
                            }`}
                          >
                            <span className="truncate">{m.displayName}</span>
                            {selected && <Check className="h-3 w-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Role configuration */}
                <div className="grid gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800 sm:grid-cols-3">
                  <label className="flex items-center justify-between gap-2 border border-neutral-200 px-3 py-2 text-xs dark:border-neutral-800">
                    <span className="font-mono text-[10.5px] uppercase">
                      {copy.mafiaNightMafiaCountLabel}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono">
                      {[1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => {
                            soundEngine.playTapDetent();
                            setMafiaCount(n);
                          }}
                          className={`h-6 w-6 cursor-pointer border text-xs ${
                            mafiaCount === n
                              ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                              : 'border-neutral-300 dark:border-neutral-700'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playToggleSwitch(!withDetective);
                      setWithDetective((v) => !v);
                    }}
                    className={`flex cursor-pointer items-center justify-between border px-3 py-2 text-xs ${
                      withDetective
                        ? 'border-neutral-950 bg-neutral-950/[0.05] dark:border-white dark:bg-white/[0.06]'
                        : 'border-neutral-200 text-neutral-500 dark:border-neutral-800'
                    }`}
                  >
                    <span>{copy.mafiaNightDetectiveToggle}</span>
                    {withDetective && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playToggleSwitch(!withDoctor);
                      setWithDoctor((v) => !v);
                    }}
                    className={`flex cursor-pointer items-center justify-between border px-3 py-2 text-xs ${
                      withDoctor
                        ? 'border-neutral-950 bg-neutral-950/[0.05] dark:border-white dark:bg-white/[0.06]'
                        : 'border-neutral-200 text-neutral-500 dark:border-neutral-800'
                    }`}
                  >
                    <span>{copy.mafiaNightDoctorToggle}</span>
                    {withDoctor && <Check className="h-3.5 w-3.5" />}
                  </button>
                </div>

                <div className="flex justify-end">
                  <PhysicalButton
                    type="button"
                    disabled={candidates.length < 4}
                    onClick={handleDealRoles}
                    className="btn-keycap-primary min-h-[38px] cursor-pointer gap-2 px-5 py-2 font-mono text-[11px] tracking-wider uppercase disabled:opacity-45"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>{copy.mafiaNightDealBtn}</span>
                  </PhysicalButton>
                </div>
              </div>
            )}

            {/* Stage 2: Pass-and-Play Secret Envelope */}
            {stage === 'deal' && (
              <div className="mt-5 space-y-4">
                <div className="border-b border-neutral-200 pb-3 dark:border-neutral-800">
                  <h3 className="font-display text-lg font-semibold">{copy.mafiaNightPassTitle}</h3>
                  <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                    {copy.mafiaNightPassHint}
                  </p>
                </div>

                {revealingPlayer ? (
                  <div className="space-y-4 border border-neutral-950 bg-neutral-950/[0.04] p-6 text-center dark:border-white dark:bg-white/[0.05]">
                    <p className="font-mono text-[10.5px] tracking-[0.16em] text-neutral-500 uppercase">
                      {revealingPlayer.name}
                    </p>
                    <p className="font-display text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                      {roleLabel(revealingPlayer.role)}
                    </p>
                    <PhysicalButton
                      type="button"
                      onClick={() => {
                        soundEngine.playRuleStamp();
                        setPlayers((prev) =>
                          prev.map((p) => (p.id === revealingPlayer.id ? { ...p, seen: true } : p)),
                        );
                        setRevealingId(null);
                      }}
                      className="btn-keycap-primary min-h-[36px] cursor-pointer px-5 py-1.5 font-mono text-[10.5px] tracking-wider uppercase"
                    >
                      {copy.mafiaNightHideNextBtn}
                    </PhysicalButton>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {players.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playCredentialStamp();
                          triggerHaptic(7);
                          setRevealingId(p.id);
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-3 border px-3.5 py-2.5 text-start transition-colors ${
                          p.seen
                            ? 'border-neutral-200 bg-neutral-950/[0.02] text-neutral-500 dark:border-neutral-800 dark:bg-white/[0.02] dark:text-neutral-400'
                            : 'border-neutral-900 hover:bg-neutral-950/[0.04] dark:border-neutral-300 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {p.avatarUrl ? (
                            <img
                              src={p.avatarUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="h-7 w-7 rounded-full object-cover grayscale"
                            />
                          ) : (
                            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-400 font-mono text-[10px]">
                              {getInitials(p.name)}
                            </span>
                          )}
                          <span className="truncate text-xs font-semibold">{p.name}</span>
                        </div>
                        <span className="font-mono text-[10px] uppercase">
                          {p.seen ? '✓' : copy.mafiaNightRevealBtn}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setStage('setup');
                    }}
                    className="font-mono text-[10.5px] text-neutral-600 underline underline-offset-4 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                  >
                    ← {copy.mafiaNightNewSessionBtn}
                  </button>
                  <PhysicalButton
                    type="button"
                    onClick={() => {
                      soundEngine.playGavelStrike(true);
                      setStage('table');
                    }}
                    className="btn-keycap-primary min-h-[36px] cursor-pointer px-4 py-1.5 font-mono text-[10.5px] tracking-wider uppercase"
                  >
                    {copy.mafiaNightStartGameBtn}
                  </PhysicalButton>
                </div>
              </div>
            )}

            {/* Stage 3: Live Host Referee Table */}
            {stage === 'table' && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-300 bg-neutral-950/[0.025] p-3.5 dark:border-neutral-700 dark:bg-white/[0.025]">
                  <div className="flex items-center gap-2.5">
                    {phaseKind === 'night' ? (
                      <Moon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Sun className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span className="font-display text-lg font-semibold">
                      {phaseKind === 'night' ? copy.mafiaNightPhaseNight : copy.mafiaNightPhaseDay} #{phaseNum}
                    </span>
                    <span className="font-mono text-[10.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                      ({aliveCounts.mafiaAlive}M / {aliveCounts.townAlive}T)
                    </span>
                  </div>

                  {/* Discussion Timer */}
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="min-w-[48px] text-sm font-semibold tabular-nums">
                      {mm}:{ss}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playChronometerToggle(!timerRunning, 0);
                        setTimerRunning((r) => !r);
                      }}
                      className="btn-keycap h-7 w-7 cursor-pointer"
                    >
                      {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setTimerRunning(false);
                        setTimerSeconds(90);
                      }}
                      className="btn-keycap h-7 w-7 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setPeekRoles((v) => !v);
                    }}
                    className="btn-keycap min-h-[30px] cursor-pointer gap-1.5 px-2.5 py-1 font-mono text-[10px] uppercase"
                  >
                    {peekRoles ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{copy.mafiaNightRevealBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playGavelStrike(false);
                      if (phaseKind === 'night') {
                        setPhaseKind('day');
                      } else {
                        setPhaseKind('night');
                        setPhaseNum((n) => n + 1);
                      }
                      setTimerRunning(false);
                      setTimerSeconds(90);
                    }}
                    className="btn-keycap-primary min-h-[32px] cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] uppercase"
                  >
                    <Gavel className="h-3 w-3" />
                    <span>{copy.mafiaNightNextPhaseBtn}</span>
                  </button>
                </div>

                <div className="divide-y divide-neutral-200/80 border border-neutral-200/90 dark:divide-neutral-800/80 dark:border-neutral-800">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                        p.alive ? '' : 'opacity-45'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className={`truncate text-xs font-semibold ${p.alive ? '' : 'line-through'}`}>
                          {p.name}
                        </span>
                        {peekRoles && (
                          <span className="border border-neutral-300 px-1.5 py-0.5 font-mono text-[9.5px] uppercase dark:border-neutral-700">
                            {roleLabel(p.role)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setPlayers((prev) =>
                            prev.map((item) => (item.id === p.id ? { ...item, alive: !item.alive } : item)),
                          );
                        }}
                        className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase ${
                          p.alive
                            ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                            : 'border-neutral-300 text-neutral-500 dark:border-neutral-700 dark:text-neutral-400'
                        }`}
                      >
                        {p.alive ? copy.mafiaNightAliveBadge : copy.mafiaNightEliminatedBadge}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTapDetent();
                      setStage('setup');
                    }}
                    className="font-mono text-[10.5px] text-neutral-600 underline underline-offset-4 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                  >
                    ← {copy.mafiaNightNewSessionBtn}
                  </button>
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
