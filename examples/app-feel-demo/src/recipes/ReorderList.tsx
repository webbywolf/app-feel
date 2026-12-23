/**
 * Drag to reorder, for a short list of equal-height rows.
 * TYPE-CHECKED ONLY: not run on a device.
 *
 * The drag starts on the handle after a short hold, so the list still
 * scrolls. Without the drag: "move up" and "move down" buttons on every row,
 * which are also the screen-reader actions.
 */
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { relayout } from '../motion/enterExit';
import { haptic } from '../motion/haptics';
import { settle, useMotion, type MotionConfig } from '../motion/MotionProvider';
import { Button } from '../ui/Button';
import { MIN_TARGET, space, useTheme } from '../ui/theme';

const ROW_HEIGHT = 64;

type Item = { id: string; title: string };

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function Row({
  item,
  index,
  count,
  onMove,
}: {
  item: Item;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
}) {
  const theme = useTheme();
  const motion = useMotion();
  const config: MotionConfig = {
    preset: motion.preset,
    reduced: motion.reduced,
    springs: motion.springs,
    loops: motion.loops,
    pressScale: motion.pressScale,
  };
  const dy = useSharedValue(0);
  const lifted = useSharedValue(false);

  const pickUp = () => haptic('commit');
  const drop = (to: number) => {
    haptic('select');
    if (to !== index) onMove(index, to);
  };

  const drag = usePanGesture({
    activateAfterLongPress: 200,
    onActivate: () => {
      lifted.value = true;
      scheduleOnRN(pickUp);
    },
    onUpdate: (e) => {
      // Keep the row inside the list.
      const min = -index * ROW_HEIGHT;
      const max = (count - 1 - index) * ROW_HEIGHT;
      dy.value = Math.min(Math.max(e.translationY, min), max);
    },
    onDeactivate: () => {
      const to = Math.min(Math.max(index + Math.round(dy.value / ROW_HEIGHT), 0), count - 1);
      lifted.value = false;
      // The list re-renders in the new order, so the offset returns to zero.
      settle(dy, 0, config);
      scheduleOnRN(drop, to);
    },
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: dy.value }],
    zIndex: lifted.value ? 1 : 0,
    borderColor: lifted.value ? theme.accent : theme.line,
  }));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'up' && index > 0) onMove(index, index - 1);
    if (event.nativeEvent.actionName === 'down' && index < count - 1) onMove(index, index + 1);
  };

  return (
    <Animated.View
      layout={relayout(motion)}
      style={[styles.row, { backgroundColor: theme.surface }, style]}
      accessibilityLabel={`${item.title}, position ${index + 1} of ${count}`}
      accessibilityActions={[
        { name: 'up', label: 'Move up' },
        { name: 'down', label: 'Move down' },
      ]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <GestureDetector gesture={drag}>
        <View style={styles.handle} accessibilityElementsHidden importantForAccessibility="no">
          <Text style={{ color: theme.textMuted }}>|||</Text>
        </View>
      </GestureDetector>
      <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
        {item.title}
      </Text>
      <Button label="Up" accessibilityLabel={`Move ${item.title} up`} disabled={index === 0} onPress={() => onMove(index, index - 1)} />
      <Button label="Down" accessibilityLabel={`Move ${item.title} down`} disabled={index === count - 1} onPress={() => onMove(index, index + 1)} />
    </Animated.View>
  );
}

export function ReorderList({ items, onChange }: { items: Item[]; onChange: (next: Item[]) => void }) {
  return (
    <View>
      {items.map((item, index) => (
        <Row
          key={item.id}
          item={item}
          index={index}
          count={items.length}
          onMove={(from, to) => onChange(move(items, from, to))}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  handle: { width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17 },
});
