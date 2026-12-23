import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { fade, useMotion } from '../motion/MotionProvider';
import { duration, spring } from '../motion/tokens';
import { MIN_TARGET, space, useTheme } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  /** Read by screen readers instead of `label` when the label is a symbol. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * A button with press feedback that starts on touch down.
 * Calm: opacity only. Lively: opacity and a small scale on a spring.
 */
export function Button({
  label,
  onPress,
  kind = 'plain',
  disabled,
  accessibilityLabel,
  accessibilityHint,
  selected,
  style,
  children,
}: Props) {
  const theme = useTheme();
  const motion = useMotion();
  const opacity = useSharedValue(1);
  const scale = useSharedValue(1);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const pressIn = () => {
    opacity.value = fade(0.6, duration.instant);
    if (motion.pressScale) scale.value = withSpring(0.97, spring.press);
  };
  const pressOut = () => {
    opacity.value = fade(1, duration.fast);
    if (motion.pressScale) scale.value = withSpring(1, spring.press);
  };

  const filled = kind === 'primary';
  const color = filled ? theme.onAccent : kind === 'danger' ? theme.danger : theme.text;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, selected }}
      style={style}
    >
      <Animated.View
        style={[
          styles.box,
          {
            borderColor: selected ? theme.accent : theme.line,
            backgroundColor: filled ? theme.accent : theme.surface,
            borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
          },
          disabled && styles.disabled,
          animated,
        ]}
      >
        {children ?? (
          <Text style={[styles.label, { color }]} numberOfLines={2}>
            {label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: MIN_TARGET,
    minWidth: MIN_TARGET,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  label: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
