import type { ExpoConfig } from 'expo/config';

// Expo loads this file on its own and can't import src/theme/tokens.ts, so the
// background is repeated here; tests/guards/tokens.test.ts keeps it equal to
// color.background.
const BACKGROUND = '#07130E';

// Reminders are local notifications only, so the push entitlement is left off.
// The icon and splash art come from assets/source/*.svg (see README).
const config: ExpoConfig = {
  name: 'Net AI',
  slug: 'net-ai',
  scheme: 'netai',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  // Memoizes components and values automatically (SDK 54+ sets up Babel for it).
  // The lint rules already keep the code compiler-safe. EXPO_WEB_BASE_URL is set
  // only by `npm run web:pages`, for the web preview on GitHub Pages (a subpath).
  experiments: { reactCompiler: true, ...(process.env.EXPO_WEB_BASE_URL ? { baseUrl: process.env.EXPO_WEB_BASE_URL } : {}) },
  icon: './assets/icon.png',
  backgroundColor: BACKGROUND,
  ios: {
    bundleIdentifier: 'app.netai.nutrition',
    usesAppleSignIn: true,
  },
  android: {
    package: 'app.netai.nutrition',
    // Stage 26: read steps and sleep from Health Connect (read only).
    permissions: ['android.permission.health.READ_STEPS', 'android.permission.health.READ_SLEEP'],
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: BACKGROUND,
    },
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 180, backgroundColor: BACKGROUND }],
    'expo-localization',
    [
      'expo-camera',
      {
        cameraPermission: 'Net AI uses the camera to read your meals and barcodes.',
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    'expo-web-browser',
    'expo-apple-authentication',
    ['expo-notifications', { enableRemoteNotifications: false }],
    // Short in-app sounds only: no microphone and no background audio.
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
    // Stage 26: steps and sleep, read only. Apple Health on iPhone...
    [
      '@kingstinct/react-native-healthkit',
      {
        NSHealthShareUsageDescription: 'Net AI reads your steps and sleep to fill in your morning check-in and count your daily mission steps.',
        NSHealthUpdateUsageDescription: false,
        background: false,
      },
    ],
    // ...and Health Connect on Android (needs Android 8 or newer).
    'react-native-health-connect',
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
  ],
};

export default config;
