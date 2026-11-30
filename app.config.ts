import type { ExpoConfig } from 'expo/config';

// Expo loads this file on its own and can't import src/theme/tokens.ts, so the
// background is repeated here; tests/guards/tokens.test.ts keeps it equal to
// color.background.
const BACKGROUND = '#07130E';

// Bundle ids are still to come (see README). Reminders are local notifications
// only, so the push entitlement is left off.
const config: ExpoConfig = {
  name: 'Net AI',
  slug: 'net-ai',
  scheme: 'netai',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  icon: './assets/icon.png',
  backgroundColor: BACKGROUND,
  ios: {
    bundleIdentifier: 'app.netai.nutrition',
    usesAppleSignIn: true,
  },
  android: {
    package: 'app.netai.nutrition',
  },
  plugins: [
    'expo-router',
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
  ],
};

export default config;
