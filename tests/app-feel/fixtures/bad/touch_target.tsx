// Planted faults: touch targets below 44 points.
import { Pressable, StyleSheet, Text, TouchableOpacity } from 'react-native';

export function Toolbar({ go }: { go: () => void }) {
  return (
    <>
      <Pressable onPress={go} style={{ width: 32, height: 32 }}> {/* expect: FEEL003 */}
        <Text>x</Text>
      </Pressable>
      <TouchableOpacity onPress={go} style={styles.small}> {/* expect: FEEL003 */}
        <Text>i</Text>
      </TouchableOpacity>
      <Pressable onPress={go} className="h-8 w-8 items-center"> {/* expect: FEEL003 */}
        <Text>?</Text>
      </Pressable>
      <Pressable // expect: FEEL003
        onPress={go}
        hitSlop={4}
        style={[styles.small, { borderRadius: 4 }]}
      >
        <Text>+</Text>
      </Pressable>
      <Pressable onPress={go} hitSlop={{ top: 2, bottom: 2 }} style={{ height: 30 }}> {/* expect: FEEL003 */}
        <Text>wide but short</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  small: { width: 28, height: 28, alignItems: 'center' },
});
