import type { ExpoConfig } from 'expo/config';

// Expo loads this file on its own and can't import src/theme/tokens.ts, so the
// background is repeated here; tests/guards/tokens.test.ts keeps it equal to
// color.background.
const BACKGROUND = '#E4E2DA';

// Shown when the phone asks to use the microphone (Talk to log, Stage 34).
const CAMERA = 'Net AI uses the camera to read your meals and barcodes. The photos you keep stay on your phone.';
const MICROPHONE = 'Net AI uses the microphone so you can say what you ate.';

// Stage 52: Siri shortcuts (Swift in native/, compiled into the app) and the
// Apple Watch app with its watch face complication (targets/). Both need a
// development or store build, not Expo Go. If either ever stops an iPhone
// build, NET_AI_SIRI=off (both) or NET_AI_WATCH=off (just the watch) in the
// build's env leaves it out while it's fixed.
// Launch: the watch targets need the Apple Team ID to sign, so the watch joins the
// build once APPLE_TEAM_ID is set (LAUNCH.md); until then an iPhone build still works.
const SIRI = process.env.NET_AI_SIRI !== 'off';
const WATCH = SIRI && process.env.NET_AI_WATCH !== 'off' && Boolean(process.env.APPLE_TEAM_ID);

// Reminders are local notifications only, so the push entitlement is left off.
// The icon and splash art come from assets/source/*.svg (see README).
const config: ExpoConfig = {
  name: 'Net AI',
  slug: 'net-ai',
  scheme: 'netai',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  // Memoizes components and values automatically (SDK 54+ sets up Babel for it).
  // The lint rules already keep the code compiler-safe. EXPO_WEB_BASE_URL is set
  // only by `npm run web:pages`, for the web preview on GitHub Pages (a subpath).
  experiments: {
    reactCompiler: true,
    ...(SIRI ? { inlineModules: { watchedDirectories: ['native'] } } : {}),
    ...(process.env.EXPO_WEB_BASE_URL ? { baseUrl: process.env.EXPO_WEB_BASE_URL } : {}),
  },
  icon: './assets/icon.png',
  backgroundColor: BACKGROUND,
  // Stage 53: Spanish for what the phone itself shows (permission messages,
  // Siri's intent names and answers). The app's own words follow the language
  // picked in Settings (src/copy/language.ts).
  locales: { es: './languages/es.json' },
  ios: {
    bundleIdentifier: 'app.netai.nutrition',
    usesAppleSignIn: true,
    infoPlist: { CFBundleAllowMixedLocalizations: true },
    // Launch: only the phone's own HTTPS encryption, which is exempt, so TestFlight
    // and App Store uploads don't stop to ask about export compliance.
    config: { usesNonExemptEncryption: false },
    // Launch: Apple's privacy manifest. The required-reason APIs are the ones the
    // Expo and React Native libraries in the app declare (their PrivacyInfo
    // files), repeated here because Apple doesn't always read those. No tracking.
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['0A2A.1', '3B52.1', 'C617.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime', NSPrivacyAccessedAPITypeReasons: ['35F9.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace', NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'] },
      ],
    },
    // Stage 52: the watch app is signed with the same team. Not a secret (every signed
    // app carries it): put the 10-character Team ID from developer.apple.com in
    // eas.json's build env as APPLE_TEAM_ID.
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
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
    // Stage 53: English and Spanish, so the phone's per-app language setting offers both.
    ['expo-localization', { supportedLocales: { ios: ['en', 'es'], android: ['en', 'es'] } }],
    [
      'expo-camera',
      {
        cameraPermission: CAMERA,
        // Stage 34 adds Talk to log, which uses the mic. Every plugin that writes the
        // iPhone microphone message has to agree, because `false` deletes it.
        microphonePermission: MICROPHONE,
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    // A photo you already took. The phone's own picker hands over only the one you
    // tap, so this message is never shown; Apple still wants it in the app.
    [
      'expo-image-picker',
      { photosPermission: 'Net AI only sees the meal photos you pick.', cameraPermission: CAMERA, microphonePermission: MICROPHONE },
    ],
    'expo-web-browser',
    'expo-apple-authentication',
    ['expo-notifications', { enableRemoteNotifications: false }],
    // Short in-app sounds only: no recording and no background audio. The mic
    // message matches the one above (the speech plugin below is what records).
    ['expo-audio', { microphonePermission: MICROPHONE, recordAudioAndroid: false, enableBackgroundPlayback: false }],
    // Stage 34: Talk to log. Speech is turned into words on the phone.
    [
      'expo-speech-recognition',
      {
        microphonePermission: MICROPHONE,
        speechRecognitionPermission: 'Net AI turns what you say into the foods you ate.',
      },
    ],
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
    // Stage 37: the home screen widget (and Lock Screen on iPhone). Its name and
    // line repeat src/copy/widgetCopy.ts (tests/guards/widget.test.ts keeps them
    // equal). The first look before the app runs comes from todayInitial.ts.
    [
      'expo-widgets',
      {
        enableAndroid: true,
        widgets: [
          {
            name: 'NetToday',
            displayName: 'Protein today',
            description: 'Your protein ring and streak, right on your home screen.',
            ios: {
              supportedFamilies: ['systemSmall', 'systemMedium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'],
              initialLayout: './src/widget/todayInitial.ts',
            },
            android: {
              minWidth: 110,
              minHeight: 110,
              targetCellWidth: 2,
              targetCellHeight: 2,
              resizeMode: 'both',
              initialLayout: './src/widget/todayInitial.ts',
            },
          },
        ],
      },
    ],
    // Stage 38: "Share, then Net AI" from TikTok, Instagram, YouTube or Safari opens
    // Recipe from a link (src/app/+native-intent.tsx sends it there). Links and
    // words only. The app group is the one the widget uses.
    [
      'expo-sharing',
      {
        ios: {
          enabled: true,
          appGroupId: 'group.app.netai.nutrition',
          activationRule: { supportsText: true, supportsWebUrlWithMaxCount: 1, supportsWebPageWithMaxCount: 1 },
        },
        android: { enabled: true, singleShareMimeTypes: ['text/plain'] },
      },
    ],
    // Stage 52: press and hold the app icon (iPhone and Android). The actions are set
    // from the app (src/siri/siriSync.ts), so there is nothing to list here.
    'expo-quick-actions',
    ...(SIRI ? [['expo-app-intents', { directory: 'native' }] as [string, { directory: string }]] : []),
    // Stage 53: the Siri phrases in Spanish (languages/siri-es.json).
    ...(SIRI ? ['./plugins/siriSpanish.js'] : []),
    // The watch app and its complication (targets/watch, targets/watch-widget).
    ...(WATCH ? ['@bacons/apple-targets'] : []),
  ],
};

export default config;
