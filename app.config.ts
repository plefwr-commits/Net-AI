import type { ExpoConfig } from 'expo/config';

// Filled in during the Setup step (bundle ids, Apple sign-in, notifications, camera).
const config: ExpoConfig = {
  name: 'Net AI',
  slug: 'net-ai',
  scheme: 'netai',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  icon: './assets/icon.png',
  plugins: ['expo-router'],
  experiments: { typedRoutes: true },
};

export default config;
