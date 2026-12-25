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
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startBoot } from '@/boot/boot.ts';
import { loadLanguage, recheckPhoneLanguage, useLanguage } from '@/copy/language.ts';
import { loadVoice, useVoice } from '@/copy/voice.ts';
import { startReminders } from '@/reminders/index.ts';
import { SiriBridge } from '@/siri/SiriBridge.tsx';
import { startSiriSync } from '@/siri/siriSync.ts';
import { perLook } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { loadAppLook, useAppLook } from '@/theme/appLook.ts';
import { color } from '@/theme/tokens.ts';
import { paintWebPage } from '@/theme/webPage.ts';
import { startCookAlongSync } from '@/widget/syncCookAlong';
import { startWidgetSync } from '@/widget/syncWidget';

// The navigators' own colors (behind a screen as it slides, the tab bar's edge).
// Without this they're the library's plain ones: a white flash, a grey line.
const navigationTheme = perLook(() => ({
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
}));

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
  // The look (blush or white marble) and the voice (warm or sporty), read before the first screen too.
  const look = useAppLook();
  const voice = useVoice();
  useEffect(() => {
    void loadLanguage();
    void loadAppLook();
    void loadVoice();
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
  // Hold on the background until the fonts, the language, the look and the voice
  // are in, so nothing jumps to another face, other words or another color.
  if ((!fontsLoaded && !fontError) || !language.loaded || !look.loaded || !voice.loaded) return <View style={styles.root} />;
  // A new language, look or voice draws every screen again (the key), so no word or
  // color is left over from the last one. The screens you had open stay open.
  return (
    <GestureHandlerRootView key={`${language.language}-${look.look}-${voice.voice}`} style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <ThemeProvider value={navigationTheme()}>
          <Stack screenOptions={{ headerShown: false, contentStyle: styles.root, animation: 'slide_from_right' }}>
            {/* Things you do (log, cook, ask, check in) come up from the bottom and close with a cross. Places you go
                (a row with a chevron) slide in from the side, with a chevron back. */}
            <Stack.Screen name="log" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="checkin" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="workout" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="swap" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="ideas" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="cook" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="wrapped" options={{ animation: 'fade' }} />
            <Stack.Screen name="cart-run" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="coach" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="grab" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="say" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="stop" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="out" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="menu" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="plus" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="freezes" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="invite/index" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="invite/[code]" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="redeem" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="snap" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="photo" options={{ animation: 'fade' }} />
            {/* Arriving at the tabs (Today) is a calm fade, not a push. */}
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
            <Stack.Screen name="index" options={{ animation: 'none' }} />
          </Stack>
        </ThemeProvider>
        {/* Stage 52: requests from Siri, the Apple Watch and the app icon. */}
        <SiriBridge />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = sheet(() => ({
  root: { flex: 1, backgroundColor: color.background },
}));
