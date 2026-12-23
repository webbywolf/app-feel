// The same work, done with a reduced-motion check.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, LayoutAnimation } from 'react-native';
import Reanimated, {
  ReduceMotion,
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export function Pulse() {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const glow = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(scale, { toValue: 1.1, duration: 200, useNativeDriver: true }),
    );
    loop.start();
    // feel-ignore FEEL001: stopped above when reduced, cancelled below on unmount
    glow.value = withRepeat(withTiming(1, { duration: 320 }), -1, true);
    return () => {
      loop.stop();
      cancelAnimation(glow);
    };
  }, [glow, reduced, scale]);

  const toggle = async () => {
    if (!(await AccessibilityInfo.isReduceMotionEnabled())) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
  };

  return <Animated.View onTouchEnd={toggle} style={{ transform: [{ scale }] }} />;
}

export function Fade() {
  const opacity = useSharedValue(0);
  // feel-ignore FEEL001: opacity only, kept on purpose
  opacity.value = withTiming(1, { duration: 120, reduceMotion: ReduceMotion.Never });
  // A string that only mentions Animated.timing( must not count: "Animated.timing("
  return <Reanimated.View />;
}
