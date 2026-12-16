import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  BookOpen,
  Gamepad2,
  Gavel,
  History,
  Mic,
  Moon,
  Search,
  Settings2,
  Shield,
  Shuffle,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

type PaletteTab = 'roster' | 'activity' | 'chronicle' | 'hall' | 'games' | 'rules' | 'moderation';

interface CommandPaletteModalProps {
  open: boolean;
  lang: Language;
  theme: 'dark' | 'light';
  soundMuted: boolean;
  members: SyndicateMember[];
  isAdmin: boolean;
  onClose: () => void;
  onJumpToMember: (member: SyndicateMember) => void;
  onSwitchTab: (tab: PaletteTab) => void;
  onDrawRandom: () => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onToggleLoupe: () => void;
  onOpenArcade?: () => void;
  onOpenMafiaNight?: () => void;
}

interface PaletteEntry {
  key: string;
  kind: 'action' | 'member';
  label: string;
  sublabel: string;
  member?: SyndicateMember;
  icon: typeof Users;
  run: () => void;
}

export function CommandPaletteModal({
  open,
  lang,
  theme,
  soundMuted,
  members,
  isAdmin,
  onClose,
  onJumpToMember,
  onSwitchTab,
  onDrawRandom,
  onToggleTheme,
  onToggleSound,
  onOpenSettings,
  onToggleLoupe,
  onOpenArcade,
  onOpenMafiaNight,
}: CommandPaletteModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const isRtl = lang === 'ar';
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 35);
    return () => window.clearTimeout(id);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const baseActions: PaletteEntry[] = [
      {
        key: 'tab-roster',
        kind: 'action',
        label: copy.tabRoster,
        sublabel: copy.ledgerKicker,
        icon: Users,
        run: () => {
          onSwitchTab('roster');
          onClose();
        },
      },
      {
        key: 'tab-activity',
        kind: 'action',
        label: copy.tabTopActive,
        sublabel: copy.topActiveHeading,
        icon: Activity,
        run: () => {
          onSwitchTab('activity');
          onClose();
        },
      },
      {
        key: 'tab-chronicle',
        kind: 'action',
        label: copy.tabChronicle,
        sublabel: copy.chronicleHeading,
        icon: History,
        run: () => {
          onSwitchTab('chronicle');
          onClose();
        },
      },
      {
        key: 'tab-hall',
        kind: 'action',
        label: copy.tabCommunityHall,
        sublabel: copy.hallHeading,
        icon: Mic,
        run: () => {
          onSwitchTab('hall');
          onClose();
        },
      },
      {
        key: 'tab-games',
        kind: 'action',
        label: copy.tabGamesMenu,
        sublabel: copy.gamesMenuHeading,
        icon: Gamepad2,
        run: () => {
          onSwitchTab('games');
          onClose();
        },
      },
      {
        key: 'tab-rules',
        kind: 'action',
        label: copy.tabRules,
        sublabel: copy.rulesHeading,
        icon: BookOpen,
        run: () => {
          onSwitchTab('rules');
          onClose();
        },
      },
      ...(isAdmin
        ? [
            {
              key: 'tab-moderation',
              kind: 'action' as const,
              label: copy.tabModeration,
              sublabel: copy.modHeading,
              icon: Shield,
              run: () => {
                onSwitchTab('moderation');
                onClose();
              },
            },
          ]
        : []),
      {
        key: 'act-random',
        kind: 'action',
        label: copy.randomSpotlightLabel,
        sublabel: copy.tabRoster,
        icon: Shuffle,
        run: () => {
          onClose();
          onDrawRandom();
        },
      },
      {
        key: 'act-loupe',
        kind: 'action',
        label: copy.loupeLabel,
        sublabel: '1.65×',
        icon: Search,
        run: () => {
          onToggleLoupe();
          onClose();
        },
      },
      ...(onOpenArcade
        ? [
            {
              key: 'act-arcade',
              kind: 'action' as const,
              label: copy.arcadeBtnLabel,
              sublabel: copy.arcadeModalTitle,
              icon: Gamepad2,
              run: () => {
                onClose();
                onOpenArcade();
              },
            },
          ]
        : []),
      ...(onOpenMafiaNight
        ? [
            {
              key: 'act-mafia',
              kind: 'action' as const,
              label: copy.mafiaNightBtnLabel,
              sublabel: copy.mafiaNightModalTitle,
              icon: Gavel,
              run: () => {
                onClose();
                onOpenMafiaNight();
              },
            },
          ]
        : []),
      {
        key: 'act-theme',
        kind: 'action',
        label: theme === 'dark' ? copy.lightLabel : copy.darkLabel,
        sublabel: theme === 'dark' ? 'Alabaster' : 'Obsidian',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        key: 'act-sound',
        kind: 'action',
        label: soundMuted ? copy.soundOnLabel : copy.soundOffLabel,
        sublabel: 'Foley Audio',
        icon: soundMuted ? Volume2 : VolumeX,
        run: () => {
          onToggleSound();
          onClose();
        },
      },
      {
        key: 'act-settings',
        kind: 'action',
        label: copy.graphicsModalTitle,
        sublabel: copy.deskInstrumentsHeading,
        icon: Settings2,
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
    ];

    const filteredActions = q
      ? baseActions.filter(
          (a) =>
            a.label.toLowerCase().includes(q) || a.sublabel.toLowerCase().includes(q),
        )
      : baseActions.slice(0, 7);

    const matchedMembers = members
      .filter((m) => {
        if (!q) return Boolean(m.inVoice) || m.status === 'online';
        return (
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          (m.nickname && m.nickname.toLowerCase().includes(q)) ||
          m.primaryRole.toLowerCase().includes(q) ||
          m.id.includes(q)
        );
      })
      .sort((a, b) => {
        const av = a.inVoice ? 1 : 0;
        const bv = b.inVoice ? 1 : 0;
        if (av !== bv) return bv - av;
        if (a.rankOrder !== b.rankOrder) return a.rankOrder - b.rankOrder;
        return a.displayName.localeCompare(b.displayName);
      })
      .slice(0, q ? 9 : 5)
      .map<PaletteEntry>((m) => ({
        key: `member-${m.id}`,
        kind: 'member',
        label: m.displayName,
        sublabel: `${m.primaryRole}${m.voiceChannelName ? ` · ${m.voiceChannelName}` : ` · @${m.username}`}`,
        member: m,
        icon: m.inVoice ? Mic : Users,
        run: () => {
          onJumpToMember(m);
          onClose();
        },
      }));

    return [...matchedMembers, ...filteredActions];
  }, [
    copy,
    isAdmin,
    members,
    onClose,
    onDrawRandom,
    onJumpToMember,
    onOpenSettings,
    onSwitchTab,
    onToggleLoupe,
    onToggleSound,
    onToggleTheme,
    query,
    soundMuted,
    theme,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [entries.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        soundEngine.playDrawerShift(false);
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (entries.length > 0 ? (prev + 1) % entries.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length > 0 ? (prev - 1 + entries.length) % entries.length : 0,
        );
      } else if (e.key === 'Enter' && entries.length > 0) {
        e.preventDefault();
        const chosen = entries[activeIndex] ?? entries[0];
        if (chosen) {
          triggerHaptic(6);
          soundEngine.playTapDetent();
          chosen.run();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeIndex, entries, onClose, open]);

  if (typeof document === 'undefined') return null;

  const memberItems = entries.filter((e) => e.kind === 'member');
  const actionItems = entries.filter((e) => e.kind === 'action');

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="command-palette-backdrop"
          dir={isRtl ? 'rtl' : 'ltr'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            soundEngine.playDrawerShift(false);
            onClose();
          }}
          className="fixed inset-0 z-[105] flex items-start justify-center bg-black/55 px-4 pt-14 backdrop-blur-[2px] sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label={copy.commandPaletteTitle}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-sm border border-neutral-300 bg-[#fbfaf6] text-neutral-950 shadow-2xl dark:border-neutral-800 dark:bg-[#0e0e11] dark:text-white"
          >
            {/* Search Bar */}
            <div className="flex items-center gap-2.5 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
              <Search className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.commandPalettePlaceholder}
                className="w-full bg-transparent text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none dark:text-white dark:placeholder:text-neutral-500"
              />
              <button
                type="button"
                onClick={() => {
                  soundEngine.playDrawerShift(false);
                  onClose();
                }}
                aria-label={copy.closeModalLabel}
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[60vh] overflow-y-auto px-2 py-2.5">
              {entries.length === 0 ? (
                <p className="py-10 text-center font-mono text-xs text-neutral-500 dark:text-neutral-400">
                  {copy.commandPaletteEmpty}
                </p>
              ) : (
                <>
                  {memberItems.length > 0 && (
                    <div className="mb-2">
                      <p className="px-2.5 pb-1 font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                        {copy.commandPaletteMembersHeading}
                      </p>
                      <div className="space-y-0.5">
                        {memberItems.map((entry) => {
                          const globalIdx = entries.findIndex((x) => x.key === entry.key);
                          const active = globalIdx === activeIndex;
                          const Icon = entry.icon;
                          return (
                            <button
                              key={entry.key}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={() => {
                                triggerHaptic(6);
                                soundEngine.playTapDetent();
                                entry.run();
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-start transition-colors ${
                                active
                                  ? 'bg-neutral-950 text-[#faf9f5] dark:bg-white dark:text-neutral-950'
                                  : 'text-neutral-900 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-900'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {entry.member?.avatarUrl ? (
                                  <img
                                    src={entry.member.avatarUrl}
                                    alt={entry.label}
                                    className="h-6 w-6 shrink-0 rounded-full object-cover"
                                  />
                                ) : (
                                  <Icon className="h-4 w-4 shrink-0 opacity-75" />
                                )}
                                <div className="min-w-0">
                                  <p className="truncate font-display text-sm font-semibold">
                                    {entry.label}
                                  </p>
                                  <p
                                    className={`truncate font-mono text-[10.5px] ${
                                      active
                                        ? 'text-neutral-300 dark:text-neutral-600'
                                        : 'text-neutral-500 dark:text-neutral-400'
                                    }`}
                                  >
                                    {entry.sublabel}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 font-mono text-[10px] tabular-nums ${
                                  active
                                    ? 'text-neutral-300 dark:text-neutral-600'
                                    : 'text-neutral-400 dark:text-neutral-500'
                                }`}
                              >
                                #{String(entry.member?.rankOrder ?? 0).padStart(2, '0')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {actionItems.length > 0 && (
                    <div>
                      <p className="px-2.5 pb-1 font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                        {copy.commandPaletteActionsHeading}
                      </p>
                      <div className="space-y-0.5">
                        {actionItems.map((entry) => {
                          const globalIdx = entries.findIndex((x) => x.key === entry.key);
                          const active = globalIdx === activeIndex;
                          const Icon = entry.icon;
                          return (
                            <button
                              key={entry.key}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={() => {
                                triggerHaptic(6);
                                soundEngine.playTapDetent();
                                entry.run();
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-start transition-colors ${
                                active
                                  ? 'bg-neutral-950 text-[#faf9f5] dark:bg-white dark:text-neutral-950'
                                  : 'text-neutral-900 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-900'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon className="h-4 w-4 shrink-0 opacity-75" />
                                <span className="truncate text-sm font-medium">{entry.label}</span>
                              </div>
                              <span
                                className={`shrink-0 font-mono text-[10px] ${
                                  active
                                    ? 'text-neutral-300 dark:text-neutral-600'
                                    : 'text-neutral-500 dark:text-neutral-400'
                                }`}
                              >
                                {entry.sublabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer hint */}
            <div className="border-t border-neutral-200 bg-neutral-100/70 px-4 py-2 font-mono text-[10px] text-neutral-600 dark:border-neutral-800 dark:bg-[#131317] dark:text-neutral-400">
              {copy.commandPaletteHint}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
