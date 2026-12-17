import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Bell,
  Check,
  Clock3,
  Coins,
  Compass,
  Cpu,
  Dices,
  FileText,
  Hourglass,
  Laptop,
  Monitor,
  Radio,
  Smartphone,
  Stamp,
  Volume2,
  X,
} from 'lucide-react';
import {
  useGraphics,
  type DeskInstrumentsSettings,
  type GraphicsPreference,
  type GraphicsTier,
} from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import { soundEngine, type AmbientSoundMode, type SoundVolumeLevel } from '../utils/soundEngine';
import { triggerHaptic } from './PhysicalControl';

interface GraphicsSettingsModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export function GraphicsSettingsModal({ open, lang, onClose }: GraphicsSettingsModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const [volumeLevel, setVolumeLevel] = useState<SoundVolumeLevel>(() => soundEngine.getVolumeLevel());
  const [ambientMode, setAmbientMode] = useState<AmbientSoundMode>(() => soundEngine.getAmbientMode());
  const {
    preference,
    setPreference,
    features,
    deskInstruments,
    setDeskInstrument,
    setAllDeskInstruments,
  } = useGraphics();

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

  if (typeof document === 'undefined') return null;

  const tierName = (tier: GraphicsTier): string => {
    switch (tier) {
      case 'low':
        return copy.graphicsPresetLowTitle;
      case 'medium':
        return copy.graphicsPresetMediumTitle;
      case 'high':
        return copy.graphicsPresetHighTitle;
    }
  };

  const presets: Array<{
    id: GraphicsPreference;
    title: string;
    desc: string;
    icon: typeof Cpu;
  }> = [
    {
      id: 'auto',
      title: copy.graphicsPresetAutoTitle,
      desc: copy.graphicsPresetAutoDesc(tierName(features.autoDetectedTier)),
      icon: Cpu,
    },
    {
      id: 'low',
      title: copy.graphicsPresetLowTitle,
      desc: copy.graphicsPresetLowDesc,
      icon: Smartphone,
    },
    {
      id: 'medium',
      title: copy.graphicsPresetMediumTitle,
      desc: copy.graphicsPresetMediumDesc,
      icon: Laptop,
    },
    {
      id: 'high',
      title: copy.graphicsPresetHighTitle,
      desc: copy.graphicsPresetHighDesc,
      icon: Monitor,
    },
  ];

  const breakdownRows = [
    {
      label: copy.graphicsEffectCanvasLabel,
      value:
        features.atmosphere === 'off'
          ? copy.graphicsValueOff
          : features.atmosphere === 'lite'
            ? copy.graphicsValueLite
            : copy.graphicsValueFull,
    },
    {
      label: copy.graphicsEffect3DLabel,
      value: features.tiltAndSensors ? copy.graphicsValueOn : copy.graphicsValueOff,
    },
    {
      label: copy.graphicsEffectPointerLabel,
      value:
        features.pointerEffects === 'off'
          ? copy.graphicsValueOff
          : features.pointerEffects === 'ripples'
            ? copy.graphicsValueRipplesOnly
            : copy.graphicsValueFullGlow,
    },
    {
      label: copy.graphicsEffectShadowsLabel,
      value:
        features.tier === 'low'
          ? copy.graphicsValueLightweight
          : features.tier === 'medium'
            ? copy.graphicsValueBalanced
            : copy.graphicsValueFullShadows,
    },
  ];

  const skipMotion = Boolean(prefersReducedMotion) || features.tier === 'low';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="graphics-settings-backdrop"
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
          aria-label={copy.graphicsModalTitle}
        >
          <motion.div
            initial={skipMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={
              skipMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 360, damping: 28 }
            }
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[3px] border border-neutral-400/80 bg-[#fbfaf6] p-4 text-neutral-950 shadow-[0_24px_60px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-[#0d0d10] dark:text-white sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
                  {copy.graphicsModalTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.graphicsModalSubheading}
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
                className="btn-keycap h-9 w-9 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label={copy.graphicsModalTitle}
              className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {presets.map((preset) => {
                const Icon = preset.icon;
                const selected = preference === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      triggerHaptic(6);
                      soundEngine.playToggleSwitch(preset.id === 'high');
                      setPreference(preset.id);
                    }}
                    className={`flex min-h-[76px] w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                      selected
                        ? 'btn-keycap-primary border-neutral-950 dark:border-white'
                        : 'btn-keycap'
                    }`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold whitespace-nowrap">
                          {preset.title}
                        </span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      </div>
                      <p
                        className={`mt-1 text-[11px] leading-snug ${
                          selected
                            ? 'text-neutral-300 dark:text-neutral-700'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {preset.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

              <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <div className="flex items-start justify-between gap-3 pb-3">
                  <div>
                    <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                      {copy.deskInstrumentsHeading}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                      {copy.deskInstrumentsSubheading}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const allEnabled =
                        deskInstruments.compass &&
                        deskInstruments.bell &&
                        deskInstruments.coin &&
                        deskInstruments.chronometer &&
                        deskInstruments.die &&
                        deskInstruments.stamp &&
                        deskInstruments.focusTimer &&
                        deskInstruments.scratchpad &&
                        deskInstruments.chessClock &&
                        deskInstruments.morseKey &&
                        deskInstruments.metronome &&
                        deskInstruments.soundboard;
                      const next = !allEnabled;
                      triggerHaptic(6);
                      soundEngine.playToggleSwitch(next);
                      setAllDeskInstruments(next);
                    }}
                    className="shrink-0 cursor-pointer font-mono text-[10.5px] text-neutral-700 underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-950 dark:text-neutral-300 dark:decoration-neutral-600 dark:hover:text-white"
                  >
                    {deskInstruments.compass &&
                    deskInstruments.bell &&
                    deskInstruments.coin &&
                    deskInstruments.chronometer &&
                    deskInstruments.die &&
                    deskInstruments.stamp &&
                    deskInstruments.focusTimer &&
                    deskInstruments.scratchpad &&
                    deskInstruments.chessClock &&
                    deskInstruments.morseKey &&
                    deskInstruments.metronome &&
                    deskInstruments.soundboard
                      ? copy.deskInstrumentsDisableAll
                      : copy.deskInstrumentsEnableAll}
                  </button>
                </div>

                <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                  {(
                    [
                      {
                        key: 'compass',
                        title: copy.deskInstrumentCompassName,
                        desc: copy.deskInstrumentCompassDesc,
                        icon: Compass,
                      },
                      {
                        key: 'bell',
                        title: copy.deskInstrumentBellName,
                        desc: copy.deskInstrumentBellDesc,
                        icon: Bell,
                      },
                      {
                        key: 'coin',
                        title: copy.deskInstrumentCoinName,
                        desc: copy.deskInstrumentCoinDesc,
                        icon: Coins,
                      },
                      {
                        key: 'chronometer',
                        title: copy.deskInstrumentChronometerName,
                        desc: copy.deskInstrumentChronometerDesc,
                        icon: Clock3,
                      },
                      {
                        key: 'die',
                        title: copy.deskInstrumentDieName,
                        desc: copy.deskInstrumentDieDesc,
                        icon: Dices,
                      },
                      {
                        key: 'stamp',
                        title: copy.deskInstrumentStampName,
                        desc: copy.deskInstrumentStampDesc,
                        icon: Stamp,
                      },
                      {
                        key: 'focusTimer',
                        title: copy.deskInstrumentFocusTimerName,
                        desc: copy.deskInstrumentFocusTimerDesc,
                        icon: Hourglass,
                      },
                      {
                        key: 'scratchpad',
                        title: copy.deskInstrumentScratchpadName,
                        desc: copy.deskInstrumentScratchpadDesc,
                        icon: FileText,
                      },
                      {
                        key: 'chessClock',
                        title: copy.deskInstrumentChessClockName,
                        desc: copy.deskInstrumentChessClockDesc,
                        icon: Clock3,
                      },
                      {
                        key: 'morseKey',
                        title: copy.deskInstrumentMorseKeyName,
                        desc: copy.deskInstrumentMorseKeyDesc,
                        icon: Radio,
                      },
                      {
                        key: 'metronome',
                        title: copy.deskInstrumentMetronomeName,
                        desc: copy.deskInstrumentMetronomeDesc,
                        icon: Activity,
                      },
                      {
                        key: 'soundboard',
                        title: copy.deskInstrumentSoundboardName,
                        desc: copy.deskInstrumentSoundboardDesc,
                        icon: Volume2,
                      },
                    ] as Array<{
                      key: keyof DeskInstrumentsSettings;
                      title: string;
                      desc: string;
                      icon: typeof Compass;
                    }>
                  ).map((item) => {
                    const Icon = item.icon;
                    const enabled = deskInstruments[item.key];
                    return (
                      <div
                        key={item.key}
                        className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2.5"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              enabled
                                ? 'text-neutral-950 dark:text-white'
                                : 'text-neutral-400 dark:text-neutral-500'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="font-display text-base font-semibold leading-tight text-neutral-950 dark:text-white">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-neutral-600 dark:text-neutral-400">
                              {item.desc}
                            </p>
                          </div>
                        </div>

                        <div
                          role="group"
                          aria-label={item.title}
                          className="dock-tray w-fit shrink-0 self-end sm:self-auto"
                        >
                          <button
                            type="button"
                            aria-pressed={!enabled}
                            onClick={() => {
                              if (enabled) {
                                triggerHaptic(5);
                                soundEngine.playToggleSwitch(false);
                                setDeskInstrument(item.key, false);
                              }
                            }}
                            className={`dock-key h-7 cursor-pointer px-2.5 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap ${
                              !enabled
                                ? 'dock-key-pill-active text-[#faf9f5] dark:text-neutral-950'
                                : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                            }`}
                          >
                            {copy.graphicsValueOff}
                          </button>
                          <button
                            type="button"
                            aria-pressed={enabled}
                            onClick={() => {
                              if (!enabled) {
                                triggerHaptic(6);
                                soundEngine.playToggleSwitch(true);
                                setDeskInstrument(item.key, true);
                              }
                            }}
                            className={`dock-key h-7 cursor-pointer px-2.5 font-mono text-[10px] font-medium tracking-wider uppercase whitespace-nowrap ${
                              enabled
                                ? 'dock-key-pill-active text-[#faf9f5] dark:text-neutral-950'
                                : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                            }`}
                          >
                            {copy.graphicsValueOn}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Volume2
                      className="mt-0.5 h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                        {copy.soundVolumeHeading}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                        {copy.soundVolumeSubheading}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        triggerHaptic(7);
                        soundEngine.playFoleyAudition();
                      }}
                      className="btn-keycap h-8 cursor-pointer px-2.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
                    >
                      {copy.soundTestFoleyBtn}
                    </button>
                    <div role="radiogroup" aria-label={copy.soundVolumeHeading} className="dock-tray shrink-0">
                      {(
                        [
                          { id: 'quiet', label: copy.soundVolumeQuiet },
                          { id: 'standard', label: copy.soundVolumeStandard },
                          { id: 'rich', label: copy.soundVolumeRich },
                        ] as const
                      ).map((opt) => {
                        const active = volumeLevel === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              setVolumeLevel(opt.id);
                              soundEngine.setVolumeLevel(opt.id);
                              soundEngine.unlock();
                              triggerHaptic(6);
                              soundEngine.playBrassDetent(opt.id === 'quiet' ? 0 : opt.id === 'standard' ? 1 : 2);
                            }}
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
                </div>

                {/* Optional Study Desk Ambience Loop (Off by Default) */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200/70 pt-4 dark:border-neutral-800/70">
                  <div className="flex items-start gap-2.5">
                    <Radio
                      className="mt-0.5 h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                        {copy.ambientSoundHeading}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                        {copy.ambientSoundSubheading}
                      </p>
                    </div>
                  </div>
                  <div role="radiogroup" aria-label={copy.ambientSoundHeading} className="dock-tray max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:shrink-0">
                    {(
                      [
                        { id: 'off', label: copy.ambientSoundOff },
                        { id: 'vinyl', label: copy.ambientSoundVinyl },
                        { id: 'rain', label: copy.ambientSoundRain },
                        { id: 'hearth', label: copy.ambientSoundHearth },
                      ] as const
                    ).map((opt) => {
                      const active = ambientMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setAmbientMode(opt.id);
                            soundEngine.unlock();
                            soundEngine.setAmbientMode(opt.id);
                            triggerHaptic(6);
                            soundEngine.playToggleSwitch(opt.id !== 'off');
                          }}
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
              </div>

              <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <h3 className="font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.graphicsActiveEffectsHeading}
                  </h3>
                  {preference !== 'auto' && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(5);
                        soundEngine.playTapDetent();
                        setPreference('auto');
                      }}
                      className="cursor-pointer font-mono text-[10.5px] text-neutral-700 underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-950 dark:text-neutral-300 dark:decoration-neutral-600 dark:hover:text-white"
                    >
                      {copy.graphicsResetAutoLabel}
                    </button>
                  )}
                </div>
                <dl className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                  {breakdownRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-baseline justify-between gap-3 py-2 text-xs"
                    >
                      <dt className="text-neutral-700 dark:text-neutral-300">{row.label}</dt>
                      <dd className="font-mono text-[11px] font-medium text-neutral-950 tabular-nums dark:text-white">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
