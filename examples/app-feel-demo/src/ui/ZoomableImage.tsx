/**
 * Pinch, pan and double-tap zoom for one image.
 *
 * State is three shared values: scale, tx, ty. The transform order is
 * translate then scale, with the origin at the centre of the frame.
 *
 * Without gestures: the zoom in, zoom out and reset buttons do the same work.
 */
import { useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type ImageSourcePropType,
  type LayoutChangeEvent,
} from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';

import { settle, useMotion, type MotionConfig } from '../motion/MotionProvider';
import { gesture } from '../motion/tokens';
import { Button } from './Button';
import { space, useTheme } from './theme';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const BUTTON_STEP = 1.5;

/** Largest allowed offset on one axis so the image edge never leaves the frame edge. */
function maxOffset(frame: number, scale: number): number {
  'worklet';
  return Math.max(0, (frame * scale - frame) / 2);
}

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

type Props = {
  source: ImageSourcePropType;
  /** Width divided by height of the picture. */
  aspectRatio: number;
  accessibilityLabel: string;
};

export function ZoomableImage({ source, aspectRatio, accessibilityLabel }: Props) {
  const theme = useTheme();
  const motion = useMotion();
  const config: MotionConfig = {
    preset: motion.preset,
    reduced: motion.reduced,
    springs: motion.springs,
    loops: motion.loops,
    pressScale: motion.pressScale,
  };

  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setFrame({ width, height });
  };

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  // Where the picture is heading. Buttons step from here, not from the
  // half-way value of a running animation, so two quick taps add up.
  const goal = useSharedValue({ scale: 1, tx: 0, ty: 0 });

  // The pan is live only while zoomed in. At scale 1 a drag belongs to the
  // page behind: scrolling, paging, or the system back swipe.
  const zoomed = useDerivedValue(() => scale.value > 1.01);

  /** Move to a scale and offset, keeping the picture inside the frame. */
  const rest = (nextScale: number, nextTx: number, nextTy: number) => {
    'worklet';
    const s = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const x = clamp(nextTx, -maxOffset(frame.width, s), maxOffset(frame.width, s));
    const y = clamp(nextTy, -maxOffset(frame.height, s), maxOffset(frame.height, s));
    goal.value = { scale: s, tx: x, ty: y };
    settle(scale, s, config);
    settle(tx, x, config);
    settle(ty, y, config);
  };

  /** One button step from the goal, about the centre of the frame. */
  const step = (factor: number) => {
    const g = goal.value;
    const s = clamp(g.scale * factor, MIN_SCALE, MAX_SCALE);
    const k = s / g.scale;
    rest(s, g.tx * k, g.ty * k);
  };

  /** Zoom about a point given relative to the frame centre. */
  const zoomAbout = (nextScale: number, fx: number, fy: number) => {
    'worklet';
    const s = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const k = s / scale.value;
    // Keep the point under the finger where it is: t1 = f - (f - t0) * k
    rest(s, fx - (fx - tx.value) * k, fy - (fy - ty.value) * k);
  };

  const pinch = usePinchGesture({
    onBegin: () => {
      cancelAnimation(scale);
      cancelAnimation(tx);
      cancelAnimation(ty);
      startScale.value = scale.value;
      startTx.value = tx.value;
      startTy.value = ty.value;
    },
    onUpdate: (e) => {
      // Allow a little past the limits while the fingers are down. It settles on release.
      const raw = startScale.value * e.scale;
      const s = clamp(raw, MIN_SCALE * 0.8, MAX_SCALE * 1.25);
      const k = s / startScale.value;
      const fx = e.focalX - frame.width / 2;
      const fy = e.focalY - frame.height / 2;
      scale.value = s;
      tx.value = fx - (fx - startTx.value) * k;
      ty.value = fy - (fy - startTy.value) * k;
    },
    onDeactivate: () => {
      rest(scale.value, tx.value, ty.value);
    },
  });

  const pan = usePanGesture({
    enabled: zoomed,
    maxPointers: 2,
    onBegin: () => {
      cancelAnimation(tx);
      cancelAnimation(ty);
    },
    onUpdate: (e) => {
      const limitX = maxOffset(frame.width, scale.value);
      const limitY = maxOffset(frame.height, scale.value);
      const nextX = tx.value + e.changeX;
      const nextY = ty.value + e.changeY;
      // Past the edge, follow the finger at a fraction of its speed.
      tx.value = Math.abs(nextX) > limitX ? tx.value + e.changeX * gesture.rubberBand : nextX;
      ty.value = Math.abs(nextY) > limitY ? ty.value + e.changeY * gesture.rubberBand : nextY;
    },
    onDeactivate: (e) => {
      // Carry a short part of the release speed, then stop inside the frame.
      rest(
        scale.value,
        tx.value + e.velocityX * gesture.projection,
        ty.value + e.velocityY * gesture.projection,
      );
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      if (scale.value > 1.01) {
        rest(1, 0, 0);
      } else {
        zoomAbout(DOUBLE_TAP_SCALE, e.x - frame.width / 2, e.y - frame.height / 2);
      }
    },
  });

  // Screen readers get zoom as adjust actions on the picture itself.
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'increment') step(BUTTON_STEP);
    if (name === 'decrement') step(1 / BUTTON_STEP);
  };

  const pinchAndPan = useSimultaneousGestures(pinch, pan);
  const all = useCompetingGestures(doubleTap, pinchAndPan);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <View style={styles.wrap}>
      <View
        style={[styles.frame, { aspectRatio, borderColor: theme.line }]}
        onLayout={onLayout}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Use the zoom buttons below to enlarge."
        accessibilityActions={[
          { name: 'increment', label: 'Zoom in' },
          { name: 'decrement', label: 'Zoom out' },
        ]}
        onAccessibilityAction={onAccessibilityAction}
      >
        <GestureDetector gesture={all}>
          <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
            <Image source={source} style={styles.image} resizeMode="contain" />
          </Animated.View>
        </GestureDetector>
      </View>

      <View style={styles.controls}>
        <Button
          label="-"
          accessibilityLabel="Zoom out"
          onPress={() => step(1 / BUTTON_STEP)}
        />
        <Button label="Reset" accessibilityLabel="Reset zoom" onPress={() => rest(1, 0, 0)} />
        <Button label="+" accessibilityLabel="Zoom in" onPress={() => step(BUTTON_STEP)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  frame: { width: '100%', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
  image: { width: '100%', height: '100%' },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
});
