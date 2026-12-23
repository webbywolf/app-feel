import { Link } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { enter } from '../src/motion/enterExit';
import { haptic } from '../src/motion/haptics';
import { useMotion } from '../src/motion/MotionProvider';
import { Button } from '../src/ui/Button';
import { MIN_TARGET, space, useTheme } from '../src/ui/theme';

const PAGES = [
  { href: '/list', title: 'Swipe-action list', body: 'Swipe rows, pull to refresh, loading, empty, error and offline states.' },
  { href: '/sheet', title: 'Bottom sheet', body: 'Snap points, drag to dismiss, velocity decisions.' },
  { href: '/viewer', title: 'Image viewer', body: 'Pinch, pan and double tap, with buttons that do the same.' },
  { href: '/number', title: 'Animated number', body: 'A value that changes in the direction of the change.' },
] as const;

export default function Home() {
  const theme = useTheme();
  const motion = useMotion();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.lg }]}
    >
      <Text style={[styles.heading, { color: theme.text }]} accessibilityRole="header">
        Motion preset
      </Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        <Button
          label="Calm"
          selected={motion.preset === 'calm'}
          accessibilityHint="Timed fades and short slides. No springs, no loops."
          onPress={() => {
            haptic('select');
            motion.setPreset('calm');
          }}
          style={styles.grow}
        />
        <Button
          label="Lively"
          selected={motion.preset === 'lively'}
          accessibilityHint="Springs after gestures and a pulse on skeletons."
          onPress={() => {
            haptic('select');
            motion.setPreset('lively');
          }}
          style={styles.grow}
        />
      </View>

      <View style={[styles.switchRow, { borderColor: theme.line }]}>
        <View style={styles.grow}>
          <Text style={[styles.label, { color: theme.text }]}>Reduce motion</Text>
          <Text style={[styles.help, { color: theme.textMuted }]}>
            {motion.systemReduced
              ? 'On in system settings.'
              : 'Off in system settings. This switch turns it on for the app.'}
          </Text>
        </View>
        <Switch
          value={motion.reduced}
          disabled={motion.systemReduced}
          onValueChange={motion.setForceReduced}
          accessibilityLabel="Reduce motion"
        />
      </View>

      <Text style={[styles.heading, { color: theme.text }]} accessibilityRole="header">
        Screens
      </Text>
      {PAGES.map((page, index) => (
        <Animated.View key={page.href} entering={enter(motion, index)}>
          <Link href={page.href} asChild>
            <Button label={page.title} onPress={() => {}} accessibilityHint={page.body}>
              <View style={styles.card}>
                <Text style={[styles.label, { color: theme.text }]}>{page.title}</Text>
                <Text style={[styles.help, { color: theme.textMuted }]}>{page.body}</Text>
              </View>
            </Button>
          </Link>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  heading: { fontSize: 22, fontWeight: '700', marginTop: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: MIN_TARGET,
    padding: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  card: { alignSelf: 'stretch', gap: space.xs, paddingVertical: space.xs },
  label: { fontSize: 17, fontWeight: '600' },
  help: { fontSize: 14, lineHeight: 20 },
});
