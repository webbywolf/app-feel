import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '../src/ui/theme';
import { ZoomableImage } from '../src/ui/ZoomableImage';

export default function Viewer() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.lg }]}>
      <ZoomableImage
        source={require('../assets/garden-plan.png')}
        aspectRatio={720 / 480}
        accessibilityLabel="Plan of the garden beds, six columns by four rows"
      />
      <Text style={[styles.body, { color: theme.textMuted }]}>
        Pinch to zoom about your fingers. Drag while zoomed. Double tap to zoom in or back out. At
        normal size a drag scrolls the page and the back swipe still works.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  body: { fontSize: 15, lineHeight: 22 },
});
