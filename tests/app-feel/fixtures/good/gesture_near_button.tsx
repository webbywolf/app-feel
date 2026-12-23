// A drag with a plain button next to it. No custom actions, the button is the other way.
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

export function Sheet({ close }: { close: () => void }) {
  const pan = Gesture.Pan().onEnd(() => {});
  return (
    <GestureDetector gesture={pan}>
      <View>
        <Pressable onPress={close} hitSlop={12}>
          <Text>Close</Text>
        </Pressable>
      </View>
    </GestureDetector>
  );
}
