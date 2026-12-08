// Stage 38: "Share, then Net AI". The share extension is set up in app.config.ts
// (links and words only, on both phones), and the link it opens the app with
// goes to Recipe from a link.

import config from '../../app.config.ts';
import { redirectSystemPath } from '../../src/app/+native-intent.tsx';

type SharingOptions = {
  ios: { enabled: boolean; appGroupId: string; activationRule: Record<string, unknown> };
  android: { enabled: boolean; singleShareMimeTypes: string[]; multipleShareMimeTypes?: string[] };
};

const plugin = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-sharing') as [string, SharingOptions] | undefined;

describe('share into Net AI config', () => {
  it('turns the share extension on for links and words, on iPhone and Android', () => {
    expect(plugin).toBeDefined();
    const options = plugin![1];
    expect(options.ios.enabled).toBe(true);
    expect(options.ios.appGroupId).toBe(`group.${config.ios?.bundleIdentifier}`);
    expect(options.ios.activationRule).toEqual({ supportsText: true, supportsWebUrlWithMaxCount: 1, supportsWebPageWithMaxCount: 1 });
    expect(options.android.enabled).toBe(true);
    expect(options.android.singleShareMimeTypes).toEqual(['text/plain']);
    expect(options.android.multipleShareMimeTypes).toBeUndefined();
  });

  it('runs after expo-router, which reads the native intent file', () => {
    const names = (config.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));
    expect(names.indexOf('expo-router')).toBeLessThan(names.indexOf('expo-sharing'));
  });
});

describe('links the app is opened with', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-08T15:00:00Z') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('sends a share to Recipe from a link, as a new visit each time', () => {
    const at = Date.parse('2026-12-08T15:00:00Z');
    for (const path of ['netai://expo-sharing', 'netai://expo-sharing?x=1', '/expo-sharing', 'expo-sharing']) {
      expect(redirectSystemPath({ path, initial: true })).toBe(`/grab?from=share&at=${at}`);
    }
    jest.setSystemTime(at + 5000);
    expect(redirectSystemPath({ path: 'netai://expo-sharing', initial: false })).toBe(`/grab?from=share&at=${at + 5000}`);
  });

  it('leaves every other link alone', () => {
    for (const path of ['netai://home', '/cookbook', 'netai://auth/callback?code=1', 'netai://expo-sharing-thing', '/recipes/expo-sharing']) {
      expect(redirectSystemPath({ path, initial: false })).toBe(path);
    }
  });
});
