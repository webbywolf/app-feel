// The same work kept off the JS thread.
import { useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const USE_NATIVE = true;

export function Box() {
  const reduced = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  const [, setDone] = useState(false);
  const sv = useSharedValue(0);

  const open = () => {
    Animated.timing(y, { toValue: 1, duration: reduced ? 0 : 200, useNativeDriver: true }).start();
    Animated.spring(y, { toValue: 0, useNativeDriver: USE_NATIVE }).start();
  };
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true });

  const pan = usePanGesture({
    onUpdate: (e) => {
      sv.value = e.translationX;
    },
    onDeactivate: () => {
      sv.value = withTiming(0, { duration: 200 });
      scheduleOnRN(setDone, true);
    },
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: sv.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <View accessibilityActions={[{ name: 'activate' }]} onTouchEnd={open} />
    </GestureDetector>
  );
}
