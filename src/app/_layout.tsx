// Root layout. It renders only the active route (Slot), so leaving a screen
// unmounts it and its animations stop.

import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startBoot } from '@/boot/boot.ts';
import { startReminders } from '@/reminders/index.ts';
import { color } from '@/theme/tokens.ts';

export default function RootLayout() {
  useEffect(() => {
    void startBoot();
    startReminders();
  }, []);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Slot />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
});
