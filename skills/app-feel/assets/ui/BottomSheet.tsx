/**
 * A bottom sheet with snap points and drag to dismiss.
 *
 * Position is one shared value: `y`, the distance of the sheet top from its
 * fully open place. 0 is fully open, `height` is off screen.
 *
 * Without the drag: the "Close" button, the scrim tap, the Android back
 * button, the screen-reader escape gesture, and the size buttons all work.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../motion/haptics';
import { settle, useMotion, type MotionConfig } from '../motion/MotionProvider';
import { gesture } from '../motion/tokens';
import { Button } from './Button';
import { MIN_TARGET, space, useTheme } from './theme';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Visible fractions of the sheet height, small to large. Example: [0.45, 1]. */
  snapFractions?: number[];
  children: ReactNode;
};

/** Pick the resting place for a release. Pure, so it is easy to test. */
export function pickSnap(
  y: number,
  velocityY: number,
  snaps: number[],
  closedY: number,
): number {
  'worklet';
  // Where the sheet would stop if it kept moving for a short moment.
  const projected = y + velocityY * gesture.projection;
  const candidates = [...snaps, closedY];
  let best = candidates[0];
  for (const c of candidates) {
    if (Math.abs(c - projected) < Math.abs(best - projected)) best = c;
  }
  // A clear downward flick from the lowest snap always closes.
  const lowest = Math.max(...snaps);
  if (velocityY > gesture.flickVelocity && y >= lowest) return closedY;
  return best;
}

export function BottomSheet({ open, onClose, title, snapFractions = [0.45, 1], children }: Props) {
  const theme = useTheme();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();

  // The sheet never covers the status bar and is not wider than a readable column.
  const height = Math.min(window.height - insets.top - space.lg, 640);
  const snaps = snapFractions.map((f) => height * (1 - f)); // y for each snap
  const closedY = height;

  const [mounted, setMounted] = useState(open);
  const y = useSharedValue(closedY);
  const startY = useSharedValue(0);

  // Plain values the worklets can capture.
  const config: MotionConfig = {
    preset: motion.preset,
    reduced: motion.reduced,
    springs: motion.springs,
    loops: motion.loops,
    pressScale: motion.pressScale,
  };

  const unmount = useCallback(() => setMounted(false), []);
  const tick = useCallback(() => haptic('select'), []);

  useEffect(() => {
    if (open) {
      setMounted(true);
      settle(y, snaps[0], config);
    } else {
      settle(y, closedY, config, 0, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(unmount);
      });
    }
    // Only `open` drives this effect. Sizes are read at call time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const pan = usePanGesture({
    // Vertical intent only. A sideways move is left for whatever is behind.
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onBegin: () => {
      // Interruption: stop any running settle and continue from where it is.
      cancelAnimation(y);
      startY.value = y.value;
    },
    onUpdate: (e) => {
      const next = startY.value + e.translationY;
      const top = Math.min(...snaps);
      // Past the top limit the sheet resists instead of stopping dead.
      y.value = next < top ? top + (next - top) * gesture.rubberBand : next;
    },
    onDeactivate: (e) => {
      const target = pickSnap(y.value, e.velocityY, snaps, closedY);
      if (target === closedY) {
        scheduleOnRN(onClose);
      } else {
        scheduleOnRN(tick);
        settle(y, target, config, e.velocityY);
      }
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  // The scrim follows the sheet, so it is always in step with the finger.
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [Math.min(...snaps), closedY], [1, 0], Extrapolation.CLAMP),
  }));

  if (!mounted) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }, scrimStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={`Close ${title}`}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            height,
            backgroundColor: theme.surface,
            borderColor: theme.line,
            paddingBottom: insets.bottom + space.md,
          },
          sheetStyle,
        ]}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        {/* Only the header drags. The body below can hold a scroll view without a fight. */}
        <GestureDetector gesture={pan}>
          <View style={styles.header}>
            <View style={[styles.grabber, { backgroundColor: theme.line }]} />
            <View style={styles.headerRow}>
              <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
                {title}
              </Text>
              <Button label="Close" onPress={onClose} />
            </View>
          </View>
        </GestureDetector>

        <View style={styles.sizes}>
          <Button
            label="Half"
            accessibilityLabel="Half height"
            onPress={() => settle(y, snaps[0], config)}
          />
          <Button
            label="Full"
            accessibilityLabel="Full height"
            onPress={() => settle(y, snaps[snaps.length - 1], config)}
          />
        </View>

        <View style={styles.body}>{children}</View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignSelf: 'center',
    maxWidth: 640,
    marginHorizontal: 'auto',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: { minHeight: MIN_TARGET, paddingHorizontal: space.md, paddingTop: space.sm },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: space.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
  sizes: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm },
  body: { flex: 1, padding: space.md },
});
