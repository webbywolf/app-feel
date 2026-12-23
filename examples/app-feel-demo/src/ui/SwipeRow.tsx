/**
 * A list row with actions behind a swipe.
 *
 * The swipe is a shortcut. The same actions are reachable three other ways:
 * a visible "More" button that opens the action panel, the buttons inside the
 * panel, and screen-reader custom actions on the row.
 */
import { useRef } from 'react';
import {
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
} from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { haptic } from '../motion/haptics';
import { Button } from './Button';
import { MIN_TARGET, space, useTheme } from './theme';

export type RowAction = {
  /** Stable id, also used as the accessibility action name. */
  name: string;
  label: string;
  destructive?: boolean;
  /** The action removes this row. The panel is then not closed first. */
  removesRow?: boolean;
  onAction: () => void;
};

type Props = {
  title: string;
  subtitle: string;
  actions: RowAction[];
  onPress?: () => void;
};

const ACTION_WIDTH = 88;

export function SwipeRow({ title, subtitle, actions, onPress }: Props) {
  const theme = useTheme();
  const ref = useRef<SwipeableMethods>(null);

  const run = (action: RowAction) => {
    // Closing a row that is about to unmount starts an animation on a dead view.
    if (!action.removesRow) ref.current?.close();
    haptic(action.destructive ? 'warning' : 'commit');
    action.onAction();
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'activate') {
      onPress?.();
      return;
    }
    const action = actions.find((a) => a.name === name);
    if (action) run(action);
  };

  return (
    <Swipeable
      ref={ref}
      friction={1.5}
      rightThreshold={ACTION_WIDTH / 2}
      overshootRight={false}
      // Start only on a clear horizontal move, so vertical scrolling wins.
      dragOffsetFromRight={12}
      renderRightActions={() => (
        <View style={[styles.actions, { borderColor: theme.line }]}>
          {actions.map((action) => (
            <Button
              key={action.name}
              label={action.label}
              kind={action.destructive ? 'danger' : 'plain'}
              onPress={() => run(action)}
              style={styles.action}
            />
          ))}
        </View>
      )}
    >
      <View
        style={[styles.row, { backgroundColor: theme.surface, borderBottomColor: theme.line }]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle}`}
        accessibilityHint="Opens the plant. More actions are available."
        accessibilityActions={[
          { name: 'activate' },
          ...actions.map((a) => ({ name: a.name, label: a.label })),
        ]}
        onAccessibilityAction={onAccessibilityAction}
      >
        {/* The text area is the tap target for "open". It fills the row height. */}
        <Pressable style={styles.text} onPress={onPress} accessible={false}>
          {/* Long names wrap to two lines, then truncate. They never push the button out. */}
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        </Pressable>
        <Button
          label="More"
          accessibilityLabel={`More actions for ${title}`}
          onPress={() => ref.current?.openRight()}
        />
      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 72,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: space.xs, minHeight: MIN_TARGET, justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '600' },
  subtitle: { fontSize: 14 },
  actions: {
    // Follows the layout direction, so the panel order mirrors under RTL.
    flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
    alignItems: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Width grows with the label and the text size. It is never narrower than a thumb.
  action: { minWidth: ACTION_WIDTH, minHeight: MIN_TARGET, justifyContent: 'center', padding: space.xs },
});
