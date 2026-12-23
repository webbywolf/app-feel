// Planted faults: animation work on the JS thread.
import { useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { Gesture, GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export function Box() {
  useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  const [x, setX] = useState(0);
  const sv = useSharedValue(0);

  const open = () => {
    Animated.timing(y, { toValue: 1, duration: 200, useNativeDriver: false }).start(); // expect: FEEL004
    Animated.spring(y, { toValue: 0 }).start(); // expect: FEEL004
  };
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y } } }]); // expect: FEEL004

  const old = Gesture.Pan().onUpdate((e) => {
    runOnJS(setX)(e.translationX); // expect: FEEL004
  });
  const pan = usePanGesture({
    onUpdate: (e) => {
      sv.value = e.translationX;
      scheduleOnRN(setX, e.translationX); // expect: FEEL004
    },
    onDeactivate: () => {
      scheduleOnRN(setX, 0);
    },
  });
  const style = useAnimatedStyle(() => {
    runOnJS(setX)(sv.value); // expect: FEEL004
    return { opacity: 1 };
  });

  return (
    <GestureDetector gesture={pan}>
      <View accessibilityActions={[{ name: 'activate' }]} onTouchEnd={open} />
    </GestureDetector>
  );
}
