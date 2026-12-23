// Planted faults: durations that are not tokens (tokens are 0, 120, 200, 320).
import Animated, { FadeIn, withTiming } from 'react-native-reanimated';

export function Card() {
  const a = withTiming(1, { duration: 250 }); // expect: FEEL005
  const b = withTiming(1, { duration: 200 });
  const c = { animationDuration: 500 }; // expect: FEEL005
  return <Animated.View entering={FadeIn.duration(450)} />; // expect: FEEL005
}
