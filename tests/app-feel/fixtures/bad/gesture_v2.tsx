// Planted faults: gestures (builder API, legacy handlers) with no other way.
import { PanResponder, Text, View } from 'react-native';
import { Gesture, GestureDetector, PanGestureHandler } from 'react-native-gesture-handler';
import Swipeable from 'react-native-gesture-handler/Swipeable';

export function DragCard() {
  const pan = Gesture.Pan().onUpdate(() => {}); // expect: FEEL002
  const pinch = Gesture.Pinch(); // expect: FEEL002
  const tap = Gesture.Tap();
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, tap)}>
      <View />
    </GestureDetector>
  );
}

export function OldDrag() {
  const responder = PanResponder.create({ onMoveShouldSetPanResponder: () => true }); // expect: FEEL002
  return (
    <PanGestureHandler> {/* expect: FEEL002 */}
      <View {...responder.panHandlers} />
    </PanGestureHandler>
  );
}

export function Row() {
  return (
    <Swipeable renderRightActions={() => <Text>Delete</Text>}> {/* expect: FEEL002 */}
      <Text onLongPress={() => {}}>Hold me</Text> {/* expect: FEEL002 */}
    </Swipeable>
  );
}
