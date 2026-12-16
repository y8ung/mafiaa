import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type GraphicsPreference = 'auto' | 'low' | 'medium' | 'high';
export type GraphicsTier = 'low' | 'medium' | 'high';

export interface GraphicsFeatures {
  tier: GraphicsTier;
  preference: GraphicsPreference;
  autoDetectedTier: GraphicsTier;
  atmosphere: 'off' | 'lite' | 'full';
  tiltAndSensors: boolean;
  pointerEffects: 'off' | 'ripples' | 'full';
  blurAndDeepShadows: boolean;
  ambientLoops: boolean;
}

export interface DeskInstrumentsSettings {
  compass: boolean;
  bell: boolean;
  coin: boolean;
  chronometer: boolean;
  die: boolean;
  stamp: boolean;
  focusTimer: boolean;
  scratchpad: boolean;
  chessClock: boolean;
  morseKey: boolean;
  metronome: boolean;
  soundboard: boolean;
}

export const DEFAULT_DESK_INSTRUMENTS: DeskInstrumentsSettings = {
  compass: false,
  bell: false,
  coin: false,
  chronometer: false,
  die: false,
  stamp: false,
  focusTimer: false,
  scratchpad: false,
  chessClock: false,
  morseKey: false,
  metronome: false,
  soundboard: false,
};

interface GraphicsContextValue {
  preference: GraphicsPreference;
  setPreference: (next: GraphicsPreference) => void;
  features: GraphicsFeatures;
  deskInstruments: DeskInstrumentsSettings;
  setDeskInstrument: (key: keyof DeskInstrumentsSettings, enabled: boolean) => void;
  setAllDeskInstruments: (enabled: boolean) => void;
}

const STORAGE_KEY = 'mafia-graphics';
const DESK_STORAGE_KEY = 'mafia-desk-instruments';

export function detectRecommendedGraphicsTier(): GraphicsTier {
  if (typeof window === 'undefined') return 'high';

  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return 'low';
    }

    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };

    if (nav.connection?.saveData) {
      return 'low';
    }

    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const width = window.innerWidth || 1280;
    const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
    const memory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;

    if (memory <= 4 || cores <= 4) {
      return 'low';
    }

    if (isCoarsePointer && width < 768) {
      return 'low';
    }

    if (isCoarsePointer || width < 1024 || cores <= 6) {
      return 'medium';
    }
  } catch {
    return 'medium';
  }

  return 'high';
}

function buildFeatures(
  preference: GraphicsPreference,
  autoDetectedTier: GraphicsTier,
): GraphicsFeatures {
  const tier: GraphicsTier = preference === 'auto' ? autoDetectedTier : preference;

  if (tier === 'low') {
    return {
      tier,
      preference,
      autoDetectedTier,
      atmosphere: 'off',
      tiltAndSensors: false,
      pointerEffects: 'off',
      blurAndDeepShadows: false,
      ambientLoops: false,
    };
  }

  if (tier === 'medium') {
    return {
      tier,
      preference,
      autoDetectedTier,
      atmosphere: 'lite',
      tiltAndSensors: false,
      pointerEffects: 'ripples',
      blurAndDeepShadows: false,
      ambientLoops: false,
    };
  }

  return {
    tier,
    preference,
    autoDetectedTier,
    atmosphere: 'full',
    tiltAndSensors: true,
    pointerEffects: 'full',
    blurAndDeepShadows: true,
    ambientLoops: true,
  };
}

const DEFAULT_FEATURES = buildFeatures('high', 'high');

const GraphicsContext = createContext<GraphicsContextValue>({
  preference: 'auto',
  setPreference: () => {},
  features: DEFAULT_FEATURES,
  deskInstruments: DEFAULT_DESK_INSTRUMENTS,
  setDeskInstrument: () => {},
  setAllDeskInstruments: () => {},
});

function readStoredPreference(): GraphicsPreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'auto') {
      return saved;
    }
  } catch {
  }
  return 'auto';
}

function readStoredDeskInstruments(): DeskInstrumentsSettings {
  if (typeof window === 'undefined') return DEFAULT_DESK_INSTRUMENTS;
  try {
    const raw = window.localStorage.getItem(DESK_STORAGE_KEY);
    if (!raw) return DEFAULT_DESK_INSTRUMENTS;
    const parsed = JSON.parse(raw) as Partial<DeskInstrumentsSettings>;
    return {
      compass: parsed.compass === true,
      bell: parsed.bell === true,
      coin: parsed.coin === true,
      chronometer: parsed.chronometer === true,
      die: parsed.die === true,
      stamp: parsed.stamp === true,
      focusTimer: parsed.focusTimer === true,
      scratchpad: parsed.scratchpad === true,
      chessClock: parsed.chessClock === true,
      morseKey: parsed.morseKey === true,
      metronome: parsed.metronome === true,
      soundboard: parsed.soundboard === true,
    };
  } catch {
  }
  return DEFAULT_DESK_INSTRUMENTS;
}

export function GraphicsProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<GraphicsPreference>(readStoredPreference);
  const [deskInstruments, setDeskInstrumentsState] = useState<DeskInstrumentsSettings>(
    readStoredDeskInstruments,
  );
  const [autoDetectedTier, setAutoDetectedTier] = useState<GraphicsTier>(detectRecommendedGraphicsTier);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncAuto = () => {
      setAutoDetectedTier(detectRecommendedGraphicsTier());
    };
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mq?.addEventListener?.('change', syncAuto);
    window.addEventListener('resize', syncAuto, { passive: true });
    return () => {
      mq?.removeEventListener?.('change', syncAuto);
      window.removeEventListener('resize', syncAuto);
    };
  }, []);

  const features = useMemo(
    () => buildFeatures(preference, autoDetectedTier),
    [preference, autoDetectedTier],
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.graphics = features.tier;
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, preference);
      } catch {
      }
    }
  }, [features.tier, preference]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(DESK_STORAGE_KEY, JSON.stringify(deskInstruments));
      } catch {
      }
    }
  }, [deskInstruments]);

  const setPreference = useCallback((next: GraphicsPreference) => {
    setPreferenceState(next);
  }, []);

  const setDeskInstrument = useCallback(
    (key: keyof DeskInstrumentsSettings, enabled: boolean) => {
      setDeskInstrumentsState((prev) => (prev[key] === enabled ? prev : { ...prev, [key]: enabled }));
    },
    [],
  );

  const setAllDeskInstruments = useCallback((enabled: boolean) => {
    setDeskInstrumentsState({
      compass: enabled,
      bell: enabled,
      coin: enabled,
      chronometer: enabled,
      die: enabled,
      stamp: enabled,
      focusTimer: enabled,
      scratchpad: enabled,
      chessClock: enabled,
      morseKey: enabled,
      metronome: enabled,
      soundboard: enabled,
    });
  }, []);

  const value = useMemo<GraphicsContextValue>(
    () => ({
      preference,
      setPreference,
      features,
      deskInstruments,
      setDeskInstrument,
      setAllDeskInstruments,
    }),
    [preference, setPreference, features, deskInstruments, setDeskInstrument, setAllDeskInstruments],
  );

  return <GraphicsContext.Provider value={value}>{children}</GraphicsContext.Provider>;
}

export function useGraphics(): GraphicsContextValue {
  return useContext(GraphicsContext);
}
