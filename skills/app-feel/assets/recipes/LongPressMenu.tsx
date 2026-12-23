/**
 * Long-press menu. TYPE-CHECKED ONLY: not run on a device.
 *
 * The long press is a shortcut to the menu. The visible "More" button opens
 * the same menu, and each menu item is also a screen-reader action.
 */
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, useLongPressGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { enter, exit } from '../motion/enterExit';
import { haptic } from '../motion/haptics';
import { fade, useMotion } from '../motion/MotionProvider';
import { duration } from '../motion/tokens';
import { Button } from '../ui/Button';
import { space, useTheme } from '../ui/theme';

export type MenuItem = { name: string; label: string; destructive?: boolean; onSelect: () => void };

export function LongPressMenu({ items, label, children }: { items: MenuItem[]; label: string; children: ReactNode }) {
  const theme = useTheme();
  const motion = useMotion();
  const [open, setOpen] = useState(false);
  const pressed = useSharedValue(1);

  const show = () => {
    haptic('commit'); // one haptic, at the moment the menu is decided
    setOpen(true);
  };
  const select = (item: MenuItem) => {
    setOpen(false);
    item.onSelect();
  };

  const longPress = useLongPressGesture({
    minDuration: 400,
    maxDistance: 10, // a finger that moves is scrolling, not pressing
    onBegin: () => {
      pressed.value = fade(0.7, duration.fast); // the press answers at once
    },
    onActivate: () => {
      scheduleOnRN(show);
    },
    onFinalize: () => {
      pressed.value = fade(1, duration.fast);
    },
  });

  const style = useAnimatedStyle(() => ({ opacity: pressed.value }));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const item = items.find((i) => i.name === event.nativeEvent.actionName);
    if (item) select(item);
  };

  return (
    <View style={styles.row}>
      <GestureDetector gesture={longPress}>
        <Animated.View
          style={[styles.grow, style]}
          accessible
          accessibilityLabel={label}
          accessibilityActions={items.map((i) => ({ name: i.name, label: i.label }))}
          onAccessibilityAction={onAccessibilityAction}
        >
          {children}
        </Animated.View>
      </GestureDetector>
      <Button label="More" accessibilityLabel={`More actions for ${label}`} onPress={show} />

      <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={[styles.scrim, { backgroundColor: theme.scrim }]}
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
        />
        <Animated.View
          entering={enter(motion)}
          exiting={exit(motion)}
          style={[styles.menu, { backgroundColor: theme.surface, borderColor: theme.line }]}
          accessibilityViewIsModal
        >
          {items.map((item) => (
            <Button
              key={item.name}
              label={item.label}
              kind={item.destructive ? 'danger' : 'plain'}
              onPress={() => select(item)}
            />
          ))}
          <Button label="Cancel" onPress={() => setOpen(false)} />
        </Animated.View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1 },
  scrim: { ...StyleSheet.absoluteFill },
  menu: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    bottom: space.xl,
    gap: space.sm,
    padding: space.md,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
