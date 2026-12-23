import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PLANTS, scheduleText } from '../../src/data/plants';
import { enter } from '../../src/motion/enterExit';
import { useMotion } from '../../src/motion/MotionProvider';
import { Button } from '../../src/ui/Button';
import { EmptyState } from '../../src/ui/ScreenState';
import { space, useTheme } from '../../src/ui/theme';

/**
 * The page arrives with the stack transition. Its content then enters in
 * reading order, with a short stagger, so the eye is led from title to action.
 */
export default function PlantDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const plant = PLANTS.find((p) => p.id === id);

  if (!plant) {
    return (
      <EmptyState
        title="Plant not found"
        body="It may have been removed."
        actionLabel="Back to plants"
        onAction={() => router.back()}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.lg }]}>
      <Animated.View entering={enter(motion, 0)}>
        <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
          {plant.name}
        </Text>
      </Animated.View>
      <Animated.View entering={enter(motion, 1)}>
        <Text style={[styles.meta, { color: theme.textMuted }]}>{scheduleText(plant)}</Text>
      </Animated.View>
      <Animated.View entering={enter(motion, 2)}>
        <Text style={[styles.body, { color: theme.text }]}>{plant.note}</Text>
      </Animated.View>
      <Animated.View entering={enter(motion, 3)}>
        <Button label="Back to plants" onPress={() => router.back()} kind="primary" />
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '700' },
  meta: { fontSize: 15 },
  body: { fontSize: 17, lineHeight: 24 },
});
