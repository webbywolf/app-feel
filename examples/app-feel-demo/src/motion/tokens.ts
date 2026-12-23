/**
 * Motion tokens. One small set for the whole app.
 * Change a value here, never at the call site.
 */
import { Easing } from 'react-native-reanimated';

/** Milliseconds. `instant` is for reduced motion and for state that must not wait. */
export const duration = {
  instant: 0,
  fast: 120, // press feedback, small fades, exits
  base: 200, // most enters, sheet settle, list item changes
  slow: 320, // full-screen changes, large distances
} as const;

/** Points. How far an element travels when it enters or leaves. */
export const distance = {
  nudge: 4, // press, focus
  short: 8, // enter and exit of small elements
  medium: 16, // enter of cards and panels
  long: 32, // only for full-width elements
} as const;

/** Easing curves. Enter decelerates, exit accelerates, move does both. */
export const easing = {
  enter: Easing.out(Easing.cubic),
  exit: Easing.in(Easing.cubic),
  move: Easing.inOut(Easing.cubic),
  linear: Easing.linear,
} as const;

/** Spring settings for the lively preset. Both settle without a visible wobble. */
export const spring = {
  /** Follows a finger release: sheets, swipe rows, zoom settle. */
  settle: { stiffness: 900, damping: 120, mass: 4 },
  /** A small, quick answer to a tap. */
  press: { stiffness: 1400, damping: 90, mass: 2 },
} as const;

/** Stagger between list items when a list first appears. Cap the count. */
export const stagger = { step: 30, maxItems: 6 } as const;

/** Gesture decision thresholds. */
export const gesture = {
  /** Points per second. Above this a release counts as a flick. */
  flickVelocity: 600,
  /** Seconds of velocity to add when projecting where a release would land. */
  projection: 0.15,
  /** Fraction of the travel that commits an action without a flick. */
  commitFraction: 0.4,
  /** Resistance when dragging past a limit. 1 is no resistance. */
  rubberBand: 0.35,
} as const;

export type PresetName = 'calm' | 'lively';

export type Preset = {
  name: PresetName;
  /** Springs may be used for settling after a gesture. */
  springs: boolean;
  /** Looping animations (skeleton pulse) may run. */
  loops: boolean;
  /** Press feedback may scale the element. Calm changes opacity only. */
  pressScale: boolean;
};

export const presets: Record<PresetName, Preset> = {
  calm: { name: 'calm', springs: false, loops: false, pressScale: false },
  lively: { name: 'lively', springs: true, loops: true, pressScale: true },
};
