/**
 * A number that changes without a jump.
 *
 * The old value leaves and the new value arrives, in the direction of the
 * change: up for an increase, down for a decrease. Digits are tabular, so the
 * width does not shift. Reduced motion: a short cross-fade with no travel.
 */
import { useRef } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut, FadeOutDown, FadeOutUp, ReduceMotion } from 'react-native-reanimated';

import { WEB } from '../motion/enterExit';
import { useMotion } from '../motion/MotionProvider';
import { distance, duration, easing } from '../motion/tokens';

type Props = {
  value: number;
  format?: (value: number) => string;
  /** What the number is, for screen readers. Example: "Plants watered". */
  label: string;
  style?: StyleProp<TextStyle>;
};

export function AnimatedNumber({ value, format = String, label, style }: Props) {
  const motion = useMotion();
  const previous = useRef(value);
  const rising = value >= previous.current;
  previous.current = value;

  const text = format(value);

  const dy = rising ? distance.short : -distance.short;

  // Web gets the fade as well: see the note on WEB in enterExit.ts.
  const fadeOnly = motion.reduced || WEB;

  const entering = fadeOnly
    ? // feel-ignore FEEL001: opacity only
      FadeIn.duration(duration.fast).reduceMotion(ReduceMotion.Never)
    : (rising ? FadeInDown : FadeInUp)
        .withInitialValues({ opacity: 0, transform: [{ translateY: dy }] })
        .duration(duration.base)
        .easing(easing.enter);

  const exiting = fadeOnly
    ? // feel-ignore FEEL001: opacity only
      FadeOut.duration(duration.fast).reduceMotion(ReduceMotion.Never)
    : (rising ? FadeOutUp : FadeOutDown)
        .withTargetValues({ opacity: 0, transform: [{ translateY: -dy }] })
        .duration(duration.fast)
        .easing(easing.exit);

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${text}`}
      accessibilityLiveRegion="polite"
    >
      {/* The key makes React swap the node, which runs exit then enter. */}
      <Animated.Text key={text} entering={entering} exiting={exiting} style={[styles.text, style]}>
        {text}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', minHeight: 56 },
  text: { fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
