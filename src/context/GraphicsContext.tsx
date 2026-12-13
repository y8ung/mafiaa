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

interface GraphicsContextValue {
  preference: GraphicsPreference;
  setPreference: (next: GraphicsPreference) => void;
  features: GraphicsFeatures;
}

const STORAGE_KEY = 'mafia-graphics';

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

export function GraphicsProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<GraphicsPreference>(readStoredPreference);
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

  const setPreference = useCallback((next: GraphicsPreference) => {
    setPreferenceState(next);
  }, []);

  const value = useMemo<GraphicsContextValue>(
    () => ({ preference, setPreference, features }),
    [preference, setPreference, features],
  );

  return <GraphicsContext.Provider value={value}>{children}</GraphicsContext.Provider>;
}

export function useGraphics(): GraphicsContextValue {
  return useContext(GraphicsContext);
}
