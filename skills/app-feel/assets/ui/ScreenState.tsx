/**
 * The non-happy states of a screen: loading, empty, error, offline.
 * A screen renders exactly one of them, or its content.
 */
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useMotion } from '../motion/MotionProvider';
import { duration, easing } from '../motion/tokens';
import { Button } from './Button';
import { space, useTheme } from './theme';

/** Placeholder rows shaped like the real rows, so nothing jumps when data lands. */
export function SkeletonList({ rows = 5 }: { rows?: number }) {
  const theme = useTheme();
  const motion = useMotion();
  const pulse = useSharedValue(1);

  // Lively only: a slow opacity pulse. Calm and reduced: static shapes.
  useEffect(() => {
    if (motion.loops) {
      // feel-ignore FEEL001: runs only when the preset allows loops and motion is not reduced
      pulse.value = withRepeat(
        withTiming(0.5, { duration: duration.slow * 2, easing: easing.move }),
        -1,
        true,
      );
    } else {
      cancelAnimation(pulse);
      pulse.value = 1;
    }
    return () => cancelAnimation(pulse);
  }, [motion.loops, pulse]);

  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      style={style}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading plants"
    >
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.skeletonRow, { borderBottomColor: theme.line }]}>
          <View style={[styles.skeletonDot, { borderColor: theme.line }]} />
          <View style={styles.skeletonText}>
            <View style={[styles.skeletonLine, { borderColor: theme.line, width: '55%' }]} />
            <View style={[styles.skeletonLine, { borderColor: theme.line, width: '35%' }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
        {title}
      </Text>
      <Text style={[styles.body, { color: theme.textMuted }]}>{body}</Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} kind="primary" />
      ) : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
        Could not load
      </Text>
      <Text style={[styles.body, { color: theme.textMuted }]}>{message}</Text>
      <Button label="Try again" onPress={onRetry} kind="primary" />
    </View>
  );
}

/** A thin strip above content. The content below stays usable. */
export function OfflineBanner() {
  const theme = useTheme();
  return (
    <View
      style={[styles.banner, { borderColor: theme.line }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.bannerText, { color: theme.text }]}>
        You are offline. Showing saved plants.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    gap: space.md,
  },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 16, lineHeight: 22, textAlign: 'center' },
  banner: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: space.md,
    marginHorizontal: space.md,
    marginBottom: space.sm,
  },
  bannerText: { fontSize: 15 },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 72,
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  skeletonDot: { width: 40, height: 40, borderRadius: 20, borderWidth: 1 },
  skeletonText: { flex: 1, gap: space.sm },
  skeletonLine: { height: 12, borderRadius: 6, borderWidth: 1 },
});
