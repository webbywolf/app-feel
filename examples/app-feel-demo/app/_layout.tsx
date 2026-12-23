import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MotionProvider, useMotion } from '../src/motion/MotionProvider';
import { useTheme } from '../src/ui/theme';

function Screens() {
  const theme = useTheme();
  const motion = useMotion();

  // Page transition per preset.
  // Calm and reduced: a cross-fade. Lively: the platform push.
  // The system back swipe stays on in every case.
  const animation = motion.reduced || motion.preset === 'calm' ? 'fade' : 'default';

  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          animation,
          gestureEnabled: true,
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.surface },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Fernhill' }} />
        <Stack.Screen name="list" options={{ title: 'Plants' }} />
        <Stack.Screen name="plant/[id]" options={{ title: 'Plant' }} />
        <Stack.Screen name="sheet" options={{ title: 'Bottom sheet' }} />
        <Stack.Screen name="viewer" options={{ title: 'Garden plan' }} />
        <Stack.Screen name="number" options={{ title: 'Numbers' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <MotionProvider initialPreset="calm">
          <Screens />
        </MotionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
