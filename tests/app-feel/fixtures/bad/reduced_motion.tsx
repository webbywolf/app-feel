// Planted faults: animations that never ask whether motion is reduced.
import { useEffect, useRef } from 'react';
import { Animated, LayoutAnimation, View } from 'react-native';
import Reanimated, { ReduceMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

export function Pulse() {
  const scale = useRef(new Animated.Value(1)).current;
  const glow = useSharedValue(0);

  useEffect(() => {
    Animated.loop( // expect: FEEL001
      Animated.timing(scale, { toValue: 1.1, duration: 200, useNativeDriver: true }), // expect: FEEL001
    ).start();
    glow.value = withRepeat(withTiming(1, { duration: 320 }), -1, true); // expect: FEEL001
  }, [glow, scale]);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); // expect: FEEL001
  };

  return <Animated.View onTouchEnd={toggle} style={{ transform: [{ scale }] }} />;
}

export function Slide() {
  const x = useSharedValue(0);
  x.value = withTiming(100, { duration: 200, reduceMotion: ReduceMotion.Never }); // expect: FEEL001
  return <Reanimated.View />;
}
