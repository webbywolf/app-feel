// Targets that meet 44 points, by size or by hitSlop.
import { Pressable, StyleSheet, Text, View } from 'react-native';

const SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

export function Toolbar({ go }: { go: () => void }) {
  return (
    <>
      <Pressable onPress={go} style={{ width: 44, height: 44 }}>
        <Text>x</Text>
      </Pressable>
      <Pressable onPress={go} style={styles.icon} hitSlop={10}>
        <Text>i</Text>
      </Pressable>
      <Pressable onPress={go} hitSlop={SLOP} style={{ width: 20, height: 20 }}>
        <Text>trusted variable slop</Text>
      </Pressable>
      <Pressable onPress={go} className="h-11 w-11 md:h-6">
        <Text>?</Text>
      </Pressable>
      <Pressable onPress={go} style={{ minHeight: 48, paddingHorizontal: 16 }}>
        <Text>Label</Text>
      </Pressable>
      {/* Not a touch target: a small decorative view. */}
      <View style={{ width: 8, height: 8 }} />
      <Pressable onPress={go} style={({ pressed }) => [styles.big, pressed && { opacity: 0.6 }]}>
        <Text>ok</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  icon: { width: 24, height: 24 },
  big: { width: 56, height: 56 },
});
