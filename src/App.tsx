import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Search, Shield, ShieldCheck, SlidersHorizontal, Sun, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { GraphicsProvider, useGraphics } from './context/GraphicsContext';
import { ArchivalAtmosphere } from './components/ArchivalAtmosphere';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { DeskBrassDie } from './components/DeskBrassDie';
import { DeskChessClock } from './components/DeskChessClock';
import { DeskChronometer } from './components/DeskChronometer';
import { DeskCompass } from './components/DeskCompass';
import { DeskFocusTimer } from './components/DeskFocusTimer';
import { DeskMetronome } from './components/DeskMetronome';
import { DeskMorseKey } from './components/DeskMorseKey';
import { DeskScratchpad } from './components/DeskScratchpad';
import { DeskServiceBell } from './components/DeskServiceBell';
import { DeskSoundboard } from './components/DeskSoundboard';
import { DeskSyndicateCoin } from './components/DeskSyndicateCoin';
import { DeskWaxStamp } from './components/DeskWaxStamp';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { PhysicalButton, triggerHaptic } from './components/PhysicalControl';
import { ScrollArtifact, type ScrollSectionTab } from './components/ScrollArtifact';
import { ServerChronometer } from './components/ServerChronometer';
import { getCopy, type Language, type ThemeMode } from './i18n';
import type { AuthStatusPayload, RosterPayload } from './types/roster';
import { soundEngine } from './utils/soundEngine';

const FALLBACK_API_BASE = 'https://mafia-e6uj.onrender.com';
const DEFAULT_GUILD_ID = '1580323520762744834';

function decodeSnowflakeIso(id: string | null | undefined): string {
  const target = id && /^\d{17,20}$/.test(id) ? id : DEFAULT_GUILD_ID;
  try {
    const ms = Number((BigInt(target) >> 22n) + 1420070400000n);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  } catch {
  }
  return '2026-12-09T20:41:23.758Z';
}

const EMPTY_ROSTER: RosterPayload = {
  guildId: DEFAULT_GUILD_ID,
  guildName: 'Mafia Family',
  guildIconUrl: null,
  createdAt: decodeSnowflakeIso(DEFAULT_GUILD_ID),
  syncedAt: null,
  syncSource: 'none',
  activityStats: null,
  members: [],
};

const DEFAULT_AUTH_STATUS: AuthStatusPayload = {
  connected: false,
  isAdmin: false,
  inServer: false,
  canAccessHall: false,
  user: null,
  discordOAuthConfigured: false,
  passcodeConfigured: false,
  canClaimFirstAdmin: false,
};

export default function App() {
  return (
    <GraphicsProvider>
      <AppContent />
    </GraphicsProvider>
  );
}

function AppContent() {
  const [isOpen, setIsOpen] = useState(false);
  const [roster, setRoster] = useState<RosterPayload>(EMPTY_ROSTER);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const { deskInstruments } = useGraphics();
  const [authStatus, setAuthStatus] = useState<AuthStatusPayload>(DEFAULT_AUTH_STATUS);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isGraphicsModalOpen, setIsGraphicsModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [requestedModTick, setRequestedModTick] = useState(0);
  const [requestedTabState, setRequestedTabState] = useState<{
    tab: ScrollSectionTab;
    tick: number;
  }>({ tab: 'roster', tick: 0 });
  const [drawRandomTick, setDrawRandomTick] = useState(0);
  const [toggleLoupeTick, setToggleLoupeTick] = useState(0);
  const [openArcadeTick, setOpenArcadeTick] = useState(0);
  const [openMafiaNightTick, setOpenMafiaNightTick] = useState(0);
  const [deepLinkMemberId, setDeepLinkMemberId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('member')?.trim() ?? '';
    return /^\d{17,20}$/.test(param) ? param : null;
  });
  const deepLinkOpenedRef = useRef(false);
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('mafia-theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });
  const [lang, setLang] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('mafia-lang') : null;
    return saved === 'ar' ? 'ar' : 'en';
  });

  const [themeFlash, setThemeFlash] = useState<{ id: number; to: ThemeMode } | null>(null);

  const applyTheme = useCallback(
    (next: ThemeMode) => {
      if (theme === next) return;
      setTheme(next);
      setThemeFlash({ id: Date.now(), to: next });
    },
    [theme],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('mafia-theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar' ? 'MafiaRegistry — السجل الرسمي' : 'MafiaRegistry — Official Family Registry';
    window.localStorage.setItem('mafia-lang', lang);

    if (typeof window !== 'undefined') {
      let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = window.location.origin + window.location.pathname;
    }
  }, [lang]);

  const fetchSyncedMembers = useCallback(async (options?: { manual?: boolean }) => {
    if (options?.manual) {
      setIsRefreshing(true);
    }
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 14_000);
    try {
      const qs = options?.manual ? '?refresh=1' : '';
      const endpoints = [`/api/members${qs}`, `${FALLBACK_API_BASE}/api/members`];
      let loaded = false;

      for (const url of endpoints) {
        try {
          const res = await fetch(url, { signal: controller.signal });
          const contentType = res.headers.get('content-type') ?? '';
          if (!res.ok || !contentType.includes('application/json')) {
            continue;
          }
          const data = (await res.json()) as RosterPayload;
          if (Array.isArray(data.members) && data.members.length > 0) {
            setRoster(data);
            setHasError(false);
            loaded = true;
            break;
          }
        } catch {
          // Try next endpoint
        }
      }

      if (!loaded) {
        setHasError(true);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
      if (options?.manual) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const fetchAuthStatus = useCallback(async (): Promise<AuthStatusPayload | null> => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) return null;
      const data = (await res.json()) as AuthStatusPayload;
      setAuthStatus(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void fetchSyncedMembers();
    void fetchAuthStatus();
  }, [fetchSyncedMembers, fetchAuthStatus]);

  useEffect(() => {
    if (!deepLinkMemberId || deepLinkOpenedRef.current) return;
    if (roster.members.some((m) => m.id === deepLinkMemberId)) {
      deepLinkOpenedRef.current = true;
      setIsOpen(true);
    }
  }, [deepLinkMemberId, roster.members]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void fetchSyncedMembers();
    }, isOpen ? 15_000 : 30_000);
    return () => window.clearInterval(intervalId);
  }, [fetchSyncedMembers, isOpen]);

  const handleOpenScroll = () => {
    if (isOpen) return;
    triggerHaptic(10);
    soundEngine.playScrollUnfurl();
    setIsOpen(true);
    void fetchSyncedMembers();
  };

  const handleCloseScroll = () => {
    if (!isOpen) return;
    triggerHaptic(7);
    soundEngine.playScrollRollUp();
    setIsOpen(false);
    window.scrollTo({
      top: 0,
      behavior: window.scrollY > 900 ? 'auto' : 'smooth',
    });
  };

  const handleToggleSound = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.unlock();
        soundEngine.playToggleSwitch(true);
      }
      return nextMuted;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => {
          const next = !prev;
          triggerHaptic(6);
          if (next) soundEngine.playPaletteOpen();
          else soundEngine.playDrawerShift(false);
          return next;
        });
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (isTyping) return;

      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleToggleSound();
      } else if (key === 't') {
        e.preventDefault();
        const next = theme === 'dark' ? 'light' : 'dark';
        triggerHaptic(6);
        soundEngine.playToggleSwitch(next === 'light');
        applyTheme(next);
      } else if (key === 'g') {
        e.preventDefault();
        setIsGraphicsModalOpen((prev) => {
          const next = !prev;
          triggerHaptic(6);
          soundEngine.playDrawerShift(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyTheme, handleToggleSound, theme]);

  const handleRefresh = () => {
    soundEngine.playPageTurn();
    void fetchSyncedMembers({ manual: true });
  };

  const liveChronoMembers =
    roster.members.length > 0 ? roster.members.length : (roster.inviteMemberCount ?? 0);
  const liveChronoVoice = Math.max(
    roster.activityStats?.activeInVoiceNow ?? 0,
    roster.members.filter((m) => m.inVoice).length,
  );
  const liveChronoOnline =
    roster.inviteOnlineCount ??
    roster.members.filter(
      (m) => m.inVoice || (m.status && m.status !== 'offline' && m.status !== 'unknown'),
    ).length;

  const copy = getCopy(lang);

  return (
    <MotionConfig reducedMotion="user">
      <div className="stage-canvas relative min-h-screen w-full text-neutral-950 transition-colors duration-250 dark:text-neutral-100">
        <ArchivalAtmosphere theme={theme} isOpen={isOpen} />
        <AnimatePresence>
          {themeFlash && (
            <motion.div
              key={themeFlash.id}
              aria-hidden="true"
              initial={{
                opacity: themeFlash.to === 'light' ? 0.38 : 0.44,
                clipPath: 'circle(0% at calc(100% - 56px) 32px)',
              }}
              animate={{
                opacity: 0,
                clipPath: 'circle(155% at calc(100% - 56px) 32px)',
              }}
              transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
              onAnimationComplete={() =>
                setThemeFlash((prev) => (prev?.id === themeFlash.id ? null : prev))
              }
              className={`pointer-events-none fixed inset-0 z-50 ${
                themeFlash.to === 'light'
                  ? 'bg-gradient-to-br from-white via-stone-100 to-white/60'
                  : 'bg-gradient-to-br from-black via-neutral-950 to-black/70'
              }`}
            />
          )}
        </AnimatePresence>

        {/* Engraved Archival Plate & Segmented Control Dock */}
        <motion.div
          dir="ltr"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-2 top-2.5 z-40 flex items-center justify-end gap-1 sm:inset-x-auto sm:top-6 sm:right-6 sm:gap-2.5"
        >
          <PhysicalButton
            magneticStrength={1.6}
            tiltStrength={8}
            hapticMs={6}
            soundMode="none"
            onClick={() => {
              triggerHaptic(6);
              soundEngine.playDrawerShift(true);
              setIsAuthModalOpen(true);
            }}
            aria-label={authStatus.isAdmin ? copy.modDeskLabel : copy.ownerAccessLabel}
            title={authStatus.isAdmin ? copy.modDeskLabel : copy.ownerAccessLabel}
            className={`h-9 min-w-9 cursor-pointer gap-1.5 px-2.5 font-mono text-[10.5px] font-medium tracking-[0.12em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-10 sm:px-3 ${
              authStatus.isAdmin ? 'btn-keycap-primary' : 'btn-keycap'
            }`}
          >
            {authStatus.isAdmin ? (
              <ShieldCheck className="relative z-10 h-3.5 w-3.5 shrink-0" />
            ) : (
              <Shield className="relative z-10 h-3.5 w-3.5 shrink-0 opacity-85" />
            )}
            {authStatus.isAdmin && (
              <span className="relative z-10 hidden lg:inline">{copy.modDeskLabel}</span>
            )}
          </PhysicalButton>

          <PhysicalButton
            magneticStrength={1.6}
            tiltStrength={8}
            hapticMs={6}
            soundMode="none"
            onClick={handleToggleSound}
            aria-pressed={!isMuted}
            aria-label={isMuted ? copy.soundOffLabel : copy.soundOnLabel}
            title={isMuted ? copy.soundOffLabel : copy.soundOnLabel}
            className="btn-keycap h-9 w-9 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-10 sm:w-10"
          >
            {isMuted ? (
              <VolumeX className="relative z-10 h-3.5 w-3.5 opacity-55" />
            ) : (
              <Volume2 className="relative z-10 h-3.5 w-3.5" />
            )}
          </PhysicalButton>

          <PhysicalButton
            magneticStrength={1.6}
            tiltStrength={8}
            hapticMs={6}
            soundMode="none"
            onClick={() => {
              triggerHaptic(6);
              soundEngine.playPaletteOpen();
              setIsCommandPaletteOpen(true);
            }}
            aria-label={copy.commandPaletteBtnLabel}
            title={copy.commandPaletteBtnLabel}
            className="btn-keycap h-9 w-9 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-10 sm:w-10"
          >
            <Search className="relative z-10 h-3.5 w-3.5" />
          </PhysicalButton>

          <PhysicalButton
            magneticStrength={1.6}
            tiltStrength={8}
            hapticMs={6}
            soundMode="none"
            onClick={() => {
              triggerHaptic(6);
              soundEngine.playDrawerShift(true);
              setIsGraphicsModalOpen(true);
            }}
            aria-label={copy.graphicsModalTitle}
            title={copy.graphicsModalTitle}
            className="btn-keycap h-9 w-9 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-10 sm:w-10"
          >
            <SlidersHorizontal className="relative z-10 h-3.5 w-3.5" />
          </PhysicalButton>

          {/* Language Segmented Control */}
          <div role="group" aria-label="Language" className="dock-tray">
            {(['en', 'ar'] as const).map((code) => {
              const active = lang === code;
              return (
                <PhysicalButton
                  key={code}
                  magneticStrength={1.5}
                  tiltStrength={8}
                  hapticMs={6}
                  onClick={() => setLang(code)}
                  className={`dock-key h-7.5 cursor-pointer px-2 text-[10.5px] font-medium tracking-[0.1em] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-8 sm:px-3.5 sm:text-[11px] sm:tracking-[0.12em] ${
                    code === 'en' ? 'font-mono uppercase' : 'tracking-normal'
                  } ${
                    active
                      ? 'text-[#faf9f5] dark:text-neutral-950'
                      : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="lang-active-bg"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="dock-key-pill-active absolute inset-0"
                    />
                  )}
                  <span className="relative z-10">{code === 'en' ? 'EN' : 'العربية'}</span>
                </PhysicalButton>
              );
            })}
          </div>

          {/* Dark / Light Mode Segmented Control */}
          <div role="group" aria-label="Theme mode" className="dock-tray">
            <PhysicalButton
              magneticStrength={1.5}
              tiltStrength={8}
              hapticMs={6}
              soundMode="toggle-dark"
              onClick={() => applyTheme('dark')}
              aria-label={copy.darkLabel}
              className={`dock-key h-7.5 cursor-pointer gap-1.5 px-2 font-mono text-[10.5px] font-medium tracking-[0.1em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-8 sm:px-3 ${
                theme === 'dark'
                  ? 'text-[#faf9f5] dark:text-neutral-950'
                  : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {theme === 'dark' && (
                <motion.span
                  layoutId="theme-active-bg"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="dock-key-pill-active absolute inset-0"
                />
              )}
              <motion.span
                className="relative z-10 inline-flex"
                animate={{ rotate: theme === 'dark' ? 0 : -20, scale: theme === 'dark' ? 1 : 0.92 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              >
                <Moon className="h-3.5 w-3.5" />
              </motion.span>
              <span className="relative z-10 hidden sm:inline">{copy.darkLabel}</span>
            </PhysicalButton>
            <PhysicalButton
              magneticStrength={1.5}
              tiltStrength={8}
              hapticMs={6}
              soundMode="toggle-bright"
              onClick={() => applyTheme('light')}
              aria-label={copy.lightLabel}
              className={`dock-key h-7.5 cursor-pointer gap-1.5 px-2 font-mono text-[10.5px] font-medium tracking-[0.1em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white sm:h-8 sm:px-3 ${
                theme === 'light'
                  ? 'text-[#faf9f5] dark:text-neutral-950'
                  : 'text-neutral-700 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {theme === 'light' && (
                <motion.span
                  layoutId="theme-active-bg"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="dock-key-pill-active absolute inset-0"
                />
              )}
              <motion.span
                className="relative z-10 inline-flex"
                animate={{ rotate: theme === 'light' ? 0 : 45, scale: theme === 'light' ? 1 : 0.92 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              >
                <Sun className="h-3.5 w-3.5" />
              </motion.span>
              <span className="relative z-10 hidden sm:inline">{copy.lightLabel}</span>
            </PhysicalButton>
          </div>
        </motion.div>

        <div className="pointer-events-none fixed top-3 left-3 z-30 hidden md:block sm:top-6 sm:left-6">
          <div className="pointer-events-auto">
            <ServerChronometer
              lang={lang}
              createdAtIso={roster.createdAt ?? decodeSnowflakeIso(roster.guildId)}
              isGlobalMuted={isMuted}
              memberCount={liveChronoMembers}
              onlineCount={liveChronoOnline}
              voiceCount={liveChronoVoice}
            />
          </div>
        </div>

        <main className="w-full">
          <div className="flex justify-center px-3 pt-14 pb-1 md:hidden">
            <ServerChronometer
              lang={lang}
              createdAtIso={roster.createdAt ?? decodeSnowflakeIso(roster.guildId)}
              isGlobalMuted={isMuted}
              memberCount={liveChronoMembers}
              onlineCount={liveChronoOnline}
              voiceCount={liveChronoVoice}
            />
          </div>
          <ScrollArtifact
            lang={lang}
            isOpen={isOpen}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            hasError={hasError}
            isAdmin={authStatus.isAdmin}
            authStatus={authStatus}
            onAuthChanged={fetchAuthStatus}
            requestedModTick={requestedModTick}
            requestedTab={requestedTabState.tab}
            requestedTabTick={requestedTabState.tick}
            drawRandomTick={drawRandomTick}
            toggleLoupeTick={toggleLoupeTick}
            openArcadeTick={openArcadeTick}
            openMafiaNightTick={openMafiaNightTick}
            initialMemberId={deepLinkMemberId}
            onClearInitialMember={() => setDeepLinkMemberId(null)}
            guildName={roster.guildName}
            createdAtIso={roster.createdAt ?? decodeSnowflakeIso(roster.guildId)}
            syncedAt={roster.syncedAt}
            members={roster.members}
            announcement={roster.announcement ?? null}
            customRules={roster.customRules ?? null}
            publicEvents={roster.publicEvents ?? []}
            activityStats={roster.activityStats}
            inviteMemberCount={roster.inviteMemberCount}
            inviteOnlineCount={roster.inviteOnlineCount}
            onOpen={handleOpenScroll}
            onClose={handleCloseScroll}
            onRefresh={handleRefresh}
            onOpenOwnerAuth={() => {
              triggerHaptic(6);
              soundEngine.playDrawerShift(true);
              setIsAuthModalOpen(true);
            }}
            onOpenGraphics={() => {
              triggerHaptic(6);
              soundEngine.playDrawerShift(true);
              setIsGraphicsModalOpen(true);
            }}
            onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          />
          {deskInstruments.compass && <DeskCompass lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.bell && <DeskServiceBell lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.coin && <DeskSyndicateCoin lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.chronometer && <DeskChronometer lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.die && <DeskBrassDie lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.stamp && <DeskWaxStamp lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.focusTimer && <DeskFocusTimer lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.scratchpad && <DeskScratchpad lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.chessClock && <DeskChessClock lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.morseKey && <DeskMorseKey lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.metronome && <DeskMetronome lang={lang} isScrollOpen={isOpen} />}
          {deskInstruments.soundboard && <DeskSoundboard lang={lang} isScrollOpen={isOpen} />}
        </main>

        <OwnerAuthModal
          open={isAuthModalOpen}
          lang={lang}
          authStatus={authStatus}
          onClose={() => setIsAuthModalOpen(false)}
          onAuthChanged={fetchAuthStatus}
          onOpenModDesk={() => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            setRequestedModTick((n) => n + 1);
          }}
        />
        <GraphicsSettingsModal
          open={isGraphicsModalOpen}
          lang={lang}
          onClose={() => setIsGraphicsModalOpen(false)}
        />
        <CommandPaletteModal
          open={isCommandPaletteOpen}
          lang={lang}
          theme={theme}
          soundMuted={isMuted}
          members={roster.members}
          isAdmin={authStatus.isAdmin}
          onClose={() => setIsCommandPaletteOpen(false)}
          onJumpToMember={(member) => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            setDeepLinkMemberId(member.id);
          }}
          onSwitchTab={(tab) => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            const mappedTab: ScrollSectionTab =
              tab === 'activity' ? 'active' : tab === 'moderation' ? 'mod' : tab;
            setRequestedTabState((prev) => ({ tab: mappedTab, tick: prev.tick + 1 }));
          }}
          onDrawRandom={() => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            setDrawRandomTick((n) => n + 1);
          }}
          onToggleTheme={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
          onToggleSound={handleToggleSound}
          onOpenSettings={() => setIsGraphicsModalOpen(true)}
          onToggleLoupe={() => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            setToggleLoupeTick((n) => n + 1);
          }}
          onOpenArcade={() => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            setOpenArcadeTick((n) => n + 1);
          }}
          onOpenMafiaNight={() => {
            if (!isOpen) {
              soundEngine.playScrollUnfurl();
              setIsOpen(true);
            }
            setOpenMafiaNightTick((n) => n + 1);
          }}
        />
      </div>
    </MotionConfig>
  );
}
