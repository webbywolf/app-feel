// Durations from the token set, or computed from tokens.
import Animated, { FadeIn, withTiming } from 'react-native-reanimated';

const duration = { fast: 120, base: 200, slow: 320 };

export function Card() {
  const a = withTiming(1, { duration: duration.base });
  const b = withTiming(1, { duration: 200 });
  const c = withTiming(1, { duration: 0 });
  // duration: 999 inside a comment must not count
  return <Animated.View entering={FadeIn.duration(120)} />;
}
