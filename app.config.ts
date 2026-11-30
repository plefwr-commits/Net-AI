import type { ExpoConfig } from 'expo/config';

// Expo loads this file on its own and can't import src/theme/tokens.ts, so the
// background is repeated here; tests/guards/tokens.test.ts keeps it equal to
// color.background.
const BACKGROUND = '#0F2D21';

// Filled in during the Setup step (bundle ids, Apple sign-in, notifications, camera).
const config: ExpoConfig = {
  name: 'Net AI',
  slug: 'net-ai',
  scheme: 'netai',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  icon: './assets/icon.png',
  backgroundColor: BACKGROUND,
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
  ],
};

export default config;
