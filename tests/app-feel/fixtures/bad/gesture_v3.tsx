// Planted faults: gestures (hook API) with no other way.
import { View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useTapGesture } from 'react-native-gesture-handler';
import Row from 'react-native-gesture-handler/ReanimatedSwipeable';

export function Zoom() {
  const pan = usePanGesture({ onUpdate: () => {} }); // expect: FEEL002
  const pinch = usePinchGesture({}); // expect: FEEL002
  const tap = useTapGesture({});
  return (
    <GestureDetector gesture={pan}>
      <View />
    </GestureDetector>
  );
}

export function List() {
  return (
    <Row renderRightActions={() => null}> {/* expect: FEEL002 */}
      <View />
    </Row>
  );
}
