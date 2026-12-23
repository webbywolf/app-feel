/**
 * Enter, exit and layout animations built from the tokens.
 * Use these on `entering`, `exiting` and `layout` props of Animated views.
 */
import { Platform } from 'react-native';
import {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';

import type { MotionConfig } from './MotionProvider';
import { distance, duration, easing, spring, stagger } from './tokens';

/**
 * Web only. In our test (Reanimated 4.7.1, react-native-web 0.21) an entering
 * animation built with `withInitialValues` left its element pinned with
 * `position: absolute` after it finished, so a later list change left gaps.
 * The stock builders do not do this, so web gets a plain fade.
 */
export const WEB = Platform.OS === 'web';

/** Element appears: fade plus a short rise. Reduced: fade only. */
export function enter(motion: MotionConfig, index = 0) {
  const delay = Math.min(index, stagger.maxItems) * stagger.step;
  if (motion.reduced) {
    // feel-ignore FEEL001: opacity only
    return FadeIn.duration(duration.fast).reduceMotion(ReduceMotion.Never);
  }
  if (WEB) return FadeIn.duration(duration.base).delay(delay);
  const base = FadeInDown.withInitialValues({
    opacity: 0,
    transform: [{ translateY: distance.short }],
  }).delay(delay);
  return motion.springs
    ? base.springify().stiffness(spring.settle.stiffness).damping(spring.settle.damping).mass(spring.settle.mass)
    : base.duration(duration.base).easing(easing.enter);
}

/** Element leaves: shorter than the enter, and it does not travel far. */
export function exit(motion: MotionConfig) {
  if (WEB) return FadeOut.duration(duration.fast);
  if (motion.reduced) {
    // feel-ignore FEEL001: opacity only
    return FadeOut.duration(duration.fast).reduceMotion(ReduceMotion.Never);
  }
  return FadeOutUp.withTargetValues({
    opacity: 0,
    transform: [{ translateY: -distance.nudge }],
  })
    .duration(duration.fast)
    .easing(easing.exit);
}

/** Neighbours close the gap when an item is added, removed or resized. */
export function relayout(motion: MotionConfig) {
  if (motion.springs) {
    return LinearTransition.springify()
      .stiffness(spring.settle.stiffness)
      .damping(spring.settle.damping)
      .mass(spring.settle.mass);
  }
  return LinearTransition.duration(duration.base).easing(easing.move);
}
