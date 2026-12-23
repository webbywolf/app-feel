/**
 * A drag surface that holds a scroll view. TYPE-CHECKED ONLY: not run on a device.
 *
 * Rule: the scroll view owns the touch while it can still scroll up. When it
 * is at the top and the finger moves down, the sheet takes over.
 * `useNativeGesture` gives the scroll view a handle that the pan can refer to.
 */
import { type ReactNode } from 'react';
import { GestureDetector, useNativeGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

type Props = {
  /** Sheet offset, driven here while the sheet is being dragged. */
  y: SharedValue<number>;
  /** Called on release with the offset and the release speed. Must be a worklet. */
  onRelease: (y: number, velocityY: number) => void;
  children: ReactNode;
};

export function SheetScroll({ y, onRelease, children }: Props) {
  const scrollY = useSharedValue(0);
  const startY = useSharedValue(0);
  const dragging = useSharedValue(false);

  const scroll = useNativeGesture({});
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  // feel-ignore FEEL002: the sheet that owns this part provides the close button and the escape action
  const pan = usePanGesture({
    simultaneousWith: scroll,
    activeOffsetY: [-8, 8],
    onBegin: () => {
      startY.value = y.value;
      dragging.value = false;
    },
    onUpdate: (e) => {
      // Take over only at the top of the content, and only for a downward move.
      if (!dragging.value && scrollY.value <= 0 && e.translationY > 0) dragging.value = true;
      if (dragging.value) y.value = Math.max(startY.value + e.translationY, 0);
    },
    onDeactivate: (e) => {
      if (dragging.value) onRelease(y.value, e.velocityY);
      dragging.value = false;
    },
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1 }, style]}>
        <GestureDetector gesture={scroll}>
          <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} bounces={false}>
            {children}
          </Animated.ScrollView>
        </GestureDetector>
      </Animated.View>
    </GestureDetector>
  );
}
