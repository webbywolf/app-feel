import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { haptic } from '../src/motion/haptics';
import { AnimatedNumber } from '../src/ui/AnimatedNumber';
import { Button } from '../src/ui/Button';
import { space, useTheme } from '../src/ui/theme';

const litres = (value: number) => `${(value / 10).toFixed(1)} l`;

export default function NumberDemo() {
  const theme = useTheme();
  const [count, setCount] = useState(12);
  const [water, setWater] = useState(35);

  const change = (by: number) => {
    haptic('select');
    setCount((v) => Math.max(0, v + by));
    setWater((v) => Math.max(0, v + by * 3));
  };

  return (
    <View style={styles.screen}>
      <Text style={[styles.label, { color: theme.textMuted }]}>Plants watered this week</Text>
      <AnimatedNumber value={count} label="Plants watered this week" style={{ color: theme.text }} />
      <Text style={[styles.label, { color: theme.textMuted }]}>Water used</Text>
      <AnimatedNumber value={water} format={litres} label="Water used" style={{ color: theme.text }} />
      <View style={styles.row}>
        <Button label="-1" accessibilityLabel="One less" onPress={() => change(-1)} style={styles.grow} />
        <Button label="+1" accessibilityLabel="One more" onPress={() => change(1)} style={styles.grow} />
        <Button label="+10" accessibilityLabel="Ten more" onPress={() => change(10)} style={styles.grow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  label: { fontSize: 15, textAlign: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
});
