/**
 * Motion context: which preset is active and whether motion is reduced.
 *
 * `reduced` is true when the system setting is on or when the app-level
 * override is on. Read it with `useMotion()`; never read the system setting
 * directly in a screen.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  ReduceMotion,
  ReducedMotionConfig,
  cancelAnimation,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { duration, easing, presets, spring, type Preset, type PresetName } from './tokens';

/** Plain values only, so a worklet can capture the whole object. */
export type MotionConfig = {
  preset: PresetName;
  reduced: boolean;
  springs: boolean;
  loops: boolean;
  pressScale: boolean;
};

type MotionContextValue = MotionConfig & {
  setPreset: (name: PresetName) => void;
  /** App-level switch. `true` forces reduced motion; `false` follows the system. */
  forceReduced: boolean;
  setForceReduced: (on: boolean) => void;
  systemReduced: boolean;
};

const MotionContext = createContext<MotionContextValue | null>(null);

export function MotionProvider({
  children,
  initialPreset = 'calm',
}: {
  children: ReactNode;
  initialPreset?: PresetName;
}) {
  const [presetName, setPreset] = useState<PresetName>(initialPreset);
  const [forceReduced, setForceReduced] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);

  // The system setting can change while the app is open. Listen for it.
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (alive) setSystemReduced(on);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const value = useMemo<MotionContextValue>(() => {
    const preset: Preset = presets[presetName];
    const reduced = forceReduced || systemReduced;
    return {
      preset: preset.name,
      reduced,
      springs: preset.springs && !reduced,
      loops: preset.loops && !reduced,
      pressScale: preset.pressScale && !reduced,
      setPreset,
      forceReduced,
      setForceReduced,
      systemReduced,
    };
  }, [presetName, forceReduced, systemReduced]);

  return (
    <MotionContext.Provider value={value}>
      {/* Makes every Reanimated animation obey the same switch. */}
      <ReducedMotionConfig mode={forceReduced ? ReduceMotion.Always : ReduceMotion.System} />
      {children}
    </MotionContext.Provider>
  );
}

export function useMotion(): MotionContextValue {
  const ctx = useContext(MotionContext);
  if (!ctx) throw new Error('useMotion must be used inside <MotionProvider>');
  return ctx;
}

/**
 * Move a shared value to a resting place after a gesture or a state change.
 * Calm: a timed ease. Lively: a spring that starts at the release velocity.
 * Reduced: jump. Safe to call from a worklet.
 */
export function settle(
  value: SharedValue<number>,
  to: number,
  motion: MotionConfig,
  velocity = 0,
  onDone?: (finished?: boolean) => void,
) {
  'worklet';
  if (motion.reduced) {
    cancelAnimation(value);
    value.value = to;
    if (onDone) onDone(true);
    return;
  }
  if (motion.springs) {
    value.value = withSpring(to, { ...spring.settle, velocity, overshootClamping: true }, onDone);
    return;
  }
  value.value = withTiming(to, { duration: duration.base, easing: easing.enter }, onDone);
}

/**
 * A fade that still runs under reduced motion. Opacity does not move anything,
 * so it is the replacement for movement, not a thing to remove.
 */
export function fade(to: number, ms: number = duration.fast) {
  'worklet';
  // feel-ignore FEEL001: opacity only, kept on purpose when motion is reduced
  return withTiming(to, { duration: ms, easing: easing.linear, reduceMotion: ReduceMotion.Never });
}
