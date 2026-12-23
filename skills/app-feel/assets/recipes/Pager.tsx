/**
 * Swipe between pages. TYPE-CHECKED ONLY: not run on a device.
 *
 * One shared value holds the offset. A release goes to the next page when the
 * drag passed a fraction of the width or was a flick. The edges resist.
 * Without the swipe: previous and next buttons, and a page indicator that
 * screen readers can adjust.
 */
import { useState, type ReactNode } from 'react';
import { I18nManager, StyleSheet, Text, View, useWindowDimensions, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../motion/haptics';
import { settle, useMotion, type MotionConfig } from '../motion/MotionProvider';
import { gesture } from '../motion/tokens';
import { Button } from '../ui/Button';
import { MIN_TARGET, space, useTheme } from '../ui/theme';

/** Keep this many points free at the leading edge for the system back swipe. */
const EDGE_GUARD = 24;

export function Pager({ pages, label }: { pages: ReactNode[]; label: string }) {
  const { width } = useWindowDimensions();
  const theme = useTheme();
  const motion = useMotion();
  const config: MotionConfig = {
    preset: motion.preset,
    reduced: motion.reduced,
    springs: motion.springs,
    loops: motion.loops,
    pressScale: motion.pressScale,
  };
  const [index, setIndex] = useState(0);
  const last = pages.length - 1;
  // In a right-to-left layout the next page sits on the left.
  const dir = I18nManager.isRTL ? -1 : 1;

  const x = useSharedValue(0); // offset of the strip, 0 at page 0
  const startX = useSharedValue(0);
  const page = useSharedValue(0);

  const commit = (next: number) => {
    setIndex(next);
    haptic('select');
  };

  const goTo = (next: number, velocity = 0) => {
    'worklet';
    const clamped = Math.min(Math.max(next, 0), last);
    if (clamped !== page.value) scheduleOnRN(commit, clamped);
    page.value = clamped;
    settle(x, -clamped * width * dir, config, velocity);
  };

  const pan = usePanGesture({
    // Horizontal intent only, so a vertical list inside a page still scrolls.
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    // The first page leaves the screen edge to the system back gesture.
    hitSlop: index === 0 ? { left: -EDGE_GUARD } : undefined,
    onBegin: () => {
      cancelAnimation(x);
      startX.value = x.value;
    },
    onUpdate: (e) => {
      const next = startX.value + e.translationX;
      const min = Math.min(0, -last * width * dir);
      const max = Math.max(0, -last * width * dir);
      if (next > max) x.value = max + (next - max) * gesture.rubberBand;
      else if (next < min) x.value = min + (next - min) * gesture.rubberBand;
      else x.value = next;
    },
    onDeactivate: (e) => {
      const moved = (e.translationX * -dir) / width; // positive means towards the next page
      const flick = Math.abs(e.velocityX) > gesture.flickVelocity;
      const forward = flick ? e.velocityX * -dir > 0 : moved > gesture.commitFraction;
      const back = flick ? e.velocityX * -dir < 0 : moved < -gesture.commitFraction;
      goTo(page.value + (forward ? 1 : back ? -1 : 0), e.velocityX);
    },
  });

  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') goTo(index + 1);
    if (event.nativeEvent.actionName === 'decrement') goTo(index - 1);
  };

  return (
    <View style={styles.wrap}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.strip, { width: width * pages.length }, strip]}>
          {pages.map((child, i) => (
            <View key={i} style={{ width }} importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>
              {child}
            </View>
          ))}
        </Animated.View>
      </GestureDetector>
      <View style={styles.buttons}>
        <Button label="Previous" disabled={index === 0} onPress={() => goTo(index - 1)} />
        {/* The indicator is the adjustable element. The pages stay readable on their own. */}
        <Text
          style={[styles.position, { color: theme.textMuted }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: `Page ${index + 1} of ${pages.length}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAccessibilityAction}
        >
          {index + 1} / {pages.length}
        </Text>
        <Button label="Next" disabled={index === last} onPress={() => goTo(index + 1)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden' },
  strip: { flex: 1, flexDirection: 'row' },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.md },
  position: { minWidth: MIN_TARGET, minHeight: MIN_TARGET, textAlign: 'center', textAlignVertical: 'center', fontSize: 15 },
});
