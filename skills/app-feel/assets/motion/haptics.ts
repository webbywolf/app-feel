/**
 * Haptics paired with meaning, not with decoration.
 * One haptic per user action, fired at the moment the result is decided.
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

type Kind = 'select' | 'commit' | 'threshold' | 'success' | 'warning' | 'error';

/** Call from the JS thread. From a worklet use `scheduleOnRN(haptic, 'commit')`. */
export function haptic(kind: Kind): void {
  if (Platform.OS === 'web') return;
  run(kind).catch(() => {
    // A device without a haptic engine is not an error for the user.
  });
}

function run(kind: Kind): Promise<void> {
  switch (kind) {
    case 'select': // picker tick, segmented control, toggle
      return Haptics.selectionAsync();
    case 'threshold': // a drag crossed the point where release will act
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    case 'commit': // a drop, a snap, a long-press menu opening
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    case 'success':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case 'warning':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    case 'error':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }
}
