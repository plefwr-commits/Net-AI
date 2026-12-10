// Stage 50: which RevenueCat key this build uses, if any.
//
// - iPhone and Android builds use their own store's key.
// - Expo Go can't reach the real stores, so it only uses the Test Store key
//   (simulated purchases, for trying the flow).
// - The web link and anything without a key show Plus as a preview.
// A Test Store key is also used by development builds with no store key.
// EXPO_PUBLIC_* values are bundled into the app, so these are public keys.

export interface PlusKeys {
  ios: string;
  android: string;
  test: string;
}

export function plusKeys(): PlusKeys {
  return {
    ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
    android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
    test: process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY ?? '',
  };
}

export function pickPlusKey(input: { os: string; dev: boolean; expoGo: boolean; keys: PlusKeys }): string | null {
  const { os, dev, expoGo, keys } = input;
  if (os !== 'ios' && os !== 'android') return null;
  if (expoGo) return keys.test || null;
  const native = os === 'ios' ? keys.ios : keys.android;
  if (native) return native;
  return dev && keys.test ? keys.test : null;
}

/** Expo Go sets this; development and store builds don't. */
export function inExpoGo(): boolean {
  const g = globalThis as { expo?: { modules?: { ExpoGo?: unknown } } };
  return !!g.expo?.modules?.ExpoGo;
}
