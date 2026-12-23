import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PLANTS, scheduleText, type Plant } from '../src/data/plants';
import { enter, exit, relayout } from '../src/motion/enterExit';
import { haptic } from '../src/motion/haptics';
import { useMotion } from '../src/motion/MotionProvider';
import { Button } from '../src/ui/Button';
import { EmptyState, ErrorState, OfflineBanner, SkeletonList } from '../src/ui/ScreenState';
import { SwipeRow } from '../src/ui/SwipeRow';
import { space, useTheme } from '../src/ui/theme';

type Phase = 'loading' | 'ready' | 'error';
const MODES = ['Normal', 'Empty', 'Error', 'Offline'] as const;
type Mode = (typeof MODES)[number];

/** A fake request, so the demo can show every state without a server. */
function load(mode: Mode): Promise<Plant[]> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (mode === 'Error') reject(new Error('The plant list did not arrive.'));
      else resolve(mode === 'Empty' ? [] : PLANTS);
    }, 700);
  });
}

export default function PlantList() {
  const theme = useTheme();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [mode, setMode] = useState<Mode>('Normal');
  const [phase, setPhase] = useState<Phase>('loading');
  const [plants, setPlants] = useState<Plant[]>([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [removed, setRemoved] = useState<{ plant: Plant; index: number } | null>(null);
  const request = useRef(0);

  const fetchPlants = useCallback(async (nextMode: Mode, quiet: boolean) => {
    // A newer request wins. A late answer from an old one is dropped.
    const id = ++request.current;
    if (!quiet) setPhase('loading');
    try {
      const data = await load(nextMode);
      if (id !== request.current) return;
      setPlants(data);
      setPhase('ready');
    } catch (e) {
      if (id !== request.current) return;
      setError(e instanceof Error ? e.message : 'Unknown error');
      setPhase('error');
    } finally {
      if (id === request.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPlants(mode, false);
  }, [mode, fetchPlants]);

  const remove = (plant: Plant) => {
    const index = plants.findIndex((p) => p.id === plant.id);
    setPlants((list) => list.filter((p) => p.id !== plant.id));
    setRemoved({ plant, index });
  };

  const undo = () => {
    if (!removed) return;
    haptic('select');
    setPlants((list) => {
      const next = [...list];
      next.splice(Math.min(removed.index, next.length), 0, removed.plant);
      return next;
    });
    setRemoved(null);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.modes} accessibilityRole="radiogroup" accessibilityLabel="Demo state">
        {MODES.map((m) => (
          <Button key={m} label={m} selected={m === mode} onPress={() => setMode(m)} style={styles.grow} />
        ))}
      </View>

      {mode === 'Offline' ? <OfflineBanner /> : null}

      {phase === 'loading' ? (
        <SkeletonList />
      ) : phase === 'error' ? (
        <ErrorState message={error} onRetry={() => fetchPlants(mode, false)} />
      ) : plants.length === 0 ? (
        <EmptyState
          title="No plants yet"
          body="Add your first plant and it will show here with its watering days."
          actionLabel="Show sample plants"
          onAction={() => setMode('Normal')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={theme.accent}
              onRefresh={() => {
                setRefreshing(true);
                fetchPlants(mode, true);
              }}
            />
          }
        >
          {plants.map((plant, index) => (
            <Animated.View
              key={plant.id}
              entering={enter(motion, index)}
              exiting={exit(motion)}
              layout={relayout(motion)}
            >
              <SwipeRow
                title={plant.name}
                subtitle={scheduleText(plant)}
                onPress={() => router.push({ pathname: '/plant/[id]', params: { id: plant.id } })}
                actions={[
                  { name: 'watered', label: 'Watered', onAction: () => haptic('success') },
                  { name: 'remove', label: 'Remove', destructive: true, removesRow: true, onAction: () => remove(plant) },
                ]}
              />
            </Animated.View>
          ))}
        </ScrollView>
      )}

      {removed ? (
        <Animated.View
          entering={enter(motion)}
          exiting={exit(motion)}
          style={[
            styles.snackbar,
            { bottom: insets.bottom + space.md, backgroundColor: theme.surface, borderColor: theme.line },
          ]}
          accessibilityLiveRegion="polite"
        >
          <Text style={[styles.snackText, { color: theme.text }]} numberOfLines={2}>
            Removed {removed.plant.name}
          </Text>
          <Button label="Undo" onPress={undo} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, maxWidth: 640, width: '100%', alignSelf: 'center' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.md },
  grow: { flexGrow: 1 },
  snackbar: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  snackText: { flex: 1, fontSize: 15 },
});
