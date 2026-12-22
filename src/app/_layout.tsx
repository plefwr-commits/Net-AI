// Root layout: a native stack, so screens slide in and out (and swipe back on
// iOS). Home stays mounted under the screens it opens and pauses its clock and
// liquid animations while it is covered (useIsFocused).

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startBoot } from '@/boot/boot.ts';
import { loadLanguage, recheckPhoneLanguage, useLanguage } from '@/copy/language.ts';
import { startReminders } from '@/reminders/index.ts';
import { SiriBridge } from '@/siri/SiriBridge.tsx';
import { startSiriSync } from '@/siri/siriSync.ts';
import { color } from '@/theme/tokens.ts';
import { paintWebPage } from '@/theme/webPage.ts';
import { startCookAlongSync } from '@/widget/syncCookAlong';
import { startWidgetSync } from '@/widget/syncWidget';

// The navigators' own colors (behind a screen as it slides, the tab bar's edge).
// Without this they're the library's plain ones: a white flash, a grey line.
const NAVIGATION_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: color.accent,
    background: color.background,
    card: color.background,
    text: color.text,
    border: color.border,
    notification: color.accent,
  },
};

paintWebPage();

export default function RootLayout() {
  // The app's one typeface, bundled with the app (nothing is downloaded).
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  // Stage 53: the language (English or Spanish), read before the first screen.
  const language = useLanguage();
  useEffect(() => {
    void loadLanguage();
    // Android keeps the app running when the phone's language changes.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') recheckPhoneLanguage();
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    void startBoot();
    startReminders();
    startWidgetSync();
    startCookAlongSync();
    startSiriSync();
  }, []);
  // Hold on the background until the fonts and the language are in, so text
  // never jumps to another face or another language.
  if ((!fontsLoaded && !fontError) || !language.loaded) return <View style={styles.root} />;
  // A new language draws every screen again (the key), so no word is left over
  // from the last one. The screens you had open stay open.
  return (
    <GestureHandlerRootView key={language.language} style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <ThemeProvider value={NAVIGATION_THEME}>
          <Stack screenOptions={{ headerShown: false, contentStyle: styles.root, animation: 'slide_from_right' }}>
            {/* Places you go to add something come up from the bottom. */}
            <Stack.Screen name="log" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="workout" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="swap" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="ideas" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="cook" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="wrapped" options={{ animation: 'fade' }} />
            <Stack.Screen name="season" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="crew" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="cart-run" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="coach" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="coach-memory" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="privacy" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="terms" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="garden" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="lab" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="support" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="glp1" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="report" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="cycle" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="grab" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="say" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="stop" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="out" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="protein-value" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="plus" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="freezes" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="invite/index" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="invite/[code]" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="redeem" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="snap" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="photo" options={{ animation: 'fade' }} />
            {/* Arriving at the tabs (Today) is a calm fade, not a push. */}
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="index" options={{ animation: 'none' }} />
          </Stack>
        </ThemeProvider>
        {/* Stage 52: requests from Siri, the Apple Watch and the app icon. */}
        <SiriBridge />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
});
