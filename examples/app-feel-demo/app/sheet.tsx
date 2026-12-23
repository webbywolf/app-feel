import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '../src/ui/BottomSheet';
import { Button } from '../src/ui/Button';
import { space, useTheme } from '../src/ui/theme';

export default function SheetDemo() {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.screen}>
      <Text style={[styles.body, { color: theme.text }]}>
        Drag the sheet header up to the full height, down to the half height, or flick it down to
        close. Tap the button again while it is still moving: it turns round from where it is.
      </Text>
      <Button label={open ? 'Close sheet' : 'Open sheet'} kind="primary" onPress={() => setOpen((v) => !v)} />

      <BottomSheet open={open} onClose={() => setOpen(false)} title="Watering plan">
        <Text style={[styles.body, { color: theme.text }]}>
          Morning: basil and the Boston fern. Evening: nothing today.
        </Text>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  body: { fontSize: 17, lineHeight: 24 },
});
