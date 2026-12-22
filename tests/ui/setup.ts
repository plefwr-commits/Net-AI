// Shared mocks for screen tests (jest-expo).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('expo-router', () => {
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    canGoBack: jest.fn(() => true),
    canDismiss: jest.fn(() => true),
    dismissAll: jest.fn(),
    dismissTo: jest.fn(),
  };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: jest.fn(() => ({})),
    usePathname: jest.fn(() => '/home'),
    Redirect: () => null,
    Slot: () => null,
    Stack: Object.assign(() => null, { Screen: () => null }),
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
  };
});

jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'America/Chicago' }],
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
}));

jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock.js'));

let mockUuidCounter = 0;
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(() => Promise.resolve()), isSpeakingAsync: jest.fn(() => Promise.resolve(false)) }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.mock('expo-crypto', () => ({
  randomUUID: () => {
    mockUuidCounter += 1;
    return `00000000-0000-4000-8000-${String(mockUuidCounter).padStart(12, '0')}`;
  },
}));

// The phone's photo picker, closed without choosing unless a test says otherwise.
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })) }));

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), seekTo: jest.fn(async () => {}), release: jest.fn(), remove: jest.fn() })),
  setAudioModeAsync: jest.fn(async () => {}),
}));

// Stage 26: Apple Health, steered by tests/ui/healthKitMock.ts.
jest.mock('@kingstinct/react-native-healthkit', () => {
  const { healthKitMock } = require('./healthKitMock.ts');
  return {
    CategoryValueSleepAnalysis: { inBed: 0, asleepUnspecified: 1, asleep: 1, awake: 2, asleepCore: 3, asleepDeep: 4, asleepREM: 5 },
    isHealthDataAvailable: () => healthKitMock.available,
    requestAuthorization: jest.fn(async () => healthKitMock.allow),
    queryStatisticsForQuantity: jest.fn(async () => (healthKitMock.steps === null ? {} : { sumQuantity: { unit: 'count', quantity: healthKitMock.steps } })),
    queryCategorySamples: jest.fn(async () => healthKitMock.sleep),
  };
});

// Stage 50: RevenueCat, steered by tests/ui/purchasesMock.ts.
jest.mock('react-native-purchases', () => {
  const { revenueCat } = require('./purchasesMock.ts');
  return { __esModule: true, default: revenueCat };
});

// Premium Part 3: the folder meal photos are kept in, steered by tests/ui/photoFilesMock.ts.
jest.mock('@/photos/photoFiles', () => {
  const { photoFolder } = require('./photoFilesMock.ts');
  return {
    photoFiles: {
      keep: (id: string, tempUri: string) => {
        if (photoFolder.full) return { uri: tempUri, saved: Promise.resolve(false) };
        photoFolder.kept.set(id, tempUri);
        return { uri: `file:///kept/${id}.jpg`, saved: Promise.resolve(true) };
      },
      uri: (id: string) => (photoFolder.kept.has(id) ? `file:///kept/${id}.jpg` : null),
      remove: async (ids: readonly string[]) => ids.forEach((id) => photoFolder.kept.delete(id)),
      dropTemp: (uri: string) => photoFolder.dropped.push(uri),
    },
  };
});

// Premium Part 3b: the phone's graphics chip, which relights a photo.
jest.mock('@/photos/freshen.ts', () => {
  const { photoFolder } = require('./photoFilesMock.ts');
  return { freshenPhoto: jest.fn(async () => photoFolder.fresh) };
});
