// Gestures with another way in: custom actions and visible buttons.
import { Pressable, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture } from 'react-native-gesture-handler';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

export function Row({ onDelete }: { onDelete: () => void }) {
  return (
    <Swipeable renderRightActions={() => <Text>Delete</Text>}>
      <View
        accessible
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={onDelete}
      >
        <Text onLongPress={onDelete}>Row</Text>
      </View>
    </Swipeable>
  );
}

export function Zoom({ zoomIn }: { zoomIn: () => void }) {
  const pan = usePanGesture({});
  const pinch = usePinchGesture({});
  return (
    <View accessibilityActions={[{ name: 'increment' }]} onAccessibilityAction={zoomIn}>
      <GestureDetector gesture={pan}>
        <View />
      </GestureDetector>
      <Pressable onPress={zoomIn} style={{ width: 48, height: 48 }}>
        <Text>+</Text>
      </Pressable>
    </View>
  );
}
