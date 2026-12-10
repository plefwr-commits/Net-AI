// Stage 50: the RevenueCat adapter (src/plus/purchases.native.ts). Which key
// it starts with, finding the six steps in the "ladder" offering, the free
// trial (and who can't have it again), buying (a price drop on Android is a
// change at the next renewal), cancels and pending payments, restoring,
// managing, and listening for changes.

import { Linking, Platform } from 'react-native';

import { pickPlusKey } from '@/plus/keys.ts';
import { purchases } from '@/plus/purchases';

import { revenueCat } from './purchasesMock.ts';

jest.mock('@/plus/keys.ts', () => ({
  ...jest.requireActual('@/plus/keys.ts'),
  plusKeys: () => ({ ios: 'appl_public', android: 'goog_public', test: 'test_public' }),
  inExpoGo: () => false,
}));

const product = (step: number, price: number, intro: Record<string, unknown> | null = null) => ({
  identifier: `net_ai_plus_step_${step}`,
  price,
  priceString: `$${price.toFixed(2)}`,
  currencyCode: 'USD',
  introPrice: intro,
});
const pkg = (step: number, price: number, intro: Record<string, unknown> | null = null) => ({ identifier: `step_${step}`, product: product(step, price, intro) });
const LADDER = [
  pkg(1, 9.99, { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 }),
  pkg(2, 8.99),
  pkg(3, 7.99),
  pkg(4, 6.99),
  pkg(5, 5.99),
  pkg(6, 4.99),
];

const info = (entitlement: Record<string, unknown> | null, managementURL: string | null = null) => ({
  entitlements: { active: entitlement && entitlement.isActive ? { plus: entitlement } : {}, all: entitlement ? { plus: entitlement } : {} },
  managementURL,
});
const ENTITLEMENT = {
  isActive: true,
  willRenew: true,
  periodType: 'NORMAL',
  productIdentifier: 'net_ai_plus_step_2',
  expirationDateMillis: 2000,
  originalPurchaseDateMillis: 100,
  latestPurchaseDateMillis: 1000,
};

beforeEach(() => {
  jest.clearAllMocks();
  revenueCat.getOfferings.mockResolvedValue({ all: { ladder: { availablePackages: [...LADDER].reverse() } }, current: null });
  revenueCat.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ net_ai_plus_step_1: { status: 2 } });
});

describe('which key', () => {
  const keys = { ios: 'appl_x', android: 'goog_x', test: 'test_x' };
  it('uses the store key on phones, the Test Store in Expo Go, and nothing on the web', () => {
    expect(pickPlusKey({ os: 'ios', dev: false, expoGo: false, keys })).toBe('appl_x');
    expect(pickPlusKey({ os: 'android', dev: false, expoGo: false, keys })).toBe('goog_x');
    expect(pickPlusKey({ os: 'ios', dev: false, expoGo: true, keys })).toBe('test_x');
    expect(pickPlusKey({ os: 'ios', dev: false, expoGo: true, keys: { ...keys, test: '' } })).toBeNull();
    expect(pickPlusKey({ os: 'web', dev: true, expoGo: false, keys })).toBeNull();
  });

  it('falls back to the Test Store only in development builds', () => {
    const noStore = { ios: '', android: '', test: 'test_x' };
    expect(pickPlusKey({ os: 'ios', dev: true, expoGo: false, keys: noStore })).toBe('test_x');
    expect(pickPlusKey({ os: 'ios', dev: false, expoGo: false, keys: noStore })).toBeNull();
  });
});

describe('the RevenueCat adapter', () => {
  it('is offered with a key, starts once for a person and switches with logIn', async () => {
    expect(purchases.offered()).toBe(true);
    expect(await purchases.start('user-1')).toBe(true);
    expect(await purchases.start('user-1')).toBe(true);
    expect(revenueCat.configure).toHaveBeenCalledTimes(1);
    expect(revenueCat.configure).toHaveBeenCalledWith({ apiKey: 'appl_public', appUserID: 'user-1' });
    expect(await purchases.start('user-2')).toBe(true);
    expect(revenueCat.logIn).toHaveBeenCalledWith('user-2');
    revenueCat.logIn.mockRejectedValueOnce(new Error('offline'));
    expect(await purchases.start('user-3')).toBe(false);
  });

  it('finds the six steps in order, with the trial on step 1', async () => {
    const packages = await purchases.packages();
    expect(packages.map((p) => [p.step, p.productId, p.price, p.priceString, p.trialDays])).toEqual([
      [1, 'net_ai_plus_step_1', 9.99, '$9.99', 7],
      [2, 'net_ai_plus_step_2', 8.99, '$8.99', null],
      [3, 'net_ai_plus_step_3', 7.99, '$7.99', null],
      [4, 'net_ai_plus_step_4', 6.99, '$6.99', null],
      [5, 'net_ai_plus_step_5', 5.99, '$5.99', null],
      [6, 'net_ai_plus_step_6', 4.99, '$4.99', null],
    ]);
    expect(revenueCat.checkTrialOrIntroductoryPriceEligibility).toHaveBeenCalledWith(['net_ai_plus_step_1']);
  });

  it('leaves the trial off for someone who already had one, and reads a weekly trial', async () => {
    revenueCat.checkTrialOrIntroductoryPriceEligibility.mockResolvedValueOnce({ net_ai_plus_step_1: { status: 1 } });
    expect((await purchases.packages())[0].trialDays).toBeNull();
    revenueCat.getOfferings.mockResolvedValueOnce({ all: {}, current: { availablePackages: [pkg(1, 9.99, { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 })] } });
    expect((await purchases.packages()).map((p) => p.trialDays)).toEqual([7]);
  });

  it('ignores packages that are not steps, and a paid intro price', async () => {
    revenueCat.getOfferings.mockResolvedValueOnce({
      all: { ladder: { availablePackages: [{ identifier: '$rc_monthly', product: product(9, 1) }, pkg(2, 8.99, { price: 1.99, periodUnit: 'MONTH', periodNumberOfUnits: 1, cycles: 1 })] } },
      current: null,
    });
    expect((await purchases.packages()).map((p) => [p.step, p.trialDays])).toEqual([[2, null]]);
  });

  it('reads the Plus entitlement', async () => {
    revenueCat.getCustomerInfo.mockResolvedValueOnce(info(ENTITLEMENT, 'https://apps.apple.com/account/subscriptions'));
    expect(await purchases.customer()).toEqual({
      active: true,
      productId: 'net_ai_plus_step_2',
      periodType: 'NORMAL',
      willRenew: true,
      expiresAtMs: 2000,
      originalPurchaseMs: 100,
      latestPurchaseMs: 1000,
      managementUrl: 'https://apps.apple.com/account/subscriptions',
    });
    revenueCat.getCustomerInfo.mockResolvedValueOnce(info({ ...ENTITLEMENT, isActive: false }));
    expect(await purchases.customer()).toMatchObject({ active: false, productId: 'net_ai_plus_step_2' });
  });

  it('buys a step on the App Store as a plain purchase', async () => {
    await purchases.packages();
    revenueCat.purchasePackage.mockResolvedValueOnce({ customerInfo: info(ENTITLEMENT), productIdentifier: 'net_ai_plus_step_3' });
    const result = await purchases.buy(3, 'net_ai_plus_step_2');
    expect(result).toMatchObject({ status: 'bought', customer: { active: true } });
    const [bought, upgrade, change] = revenueCat.purchasePackage.mock.calls[0];
    expect(bought.identifier).toBe('step_3');
    expect(upgrade).toBeNull();
    expect(change).toBeNull();
  });

  it('asks Google Play for the change at the next renewal', async () => {
    await purchases.packages();
    jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await purchases.buy(4, 'net_ai_plus_step_3:monthly');
      expect(revenueCat.purchasePackage.mock.calls[0][2]).toEqual({ oldProductIdentifier: 'net_ai_plus_step_3', replacementMode: 'DEFERRED' });
      await purchases.buy(4, null);
      expect(revenueCat.purchasePackage.mock.calls[1][2]).toBeNull();
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('tells a cancel, a pending payment and a failure apart', async () => {
    await purchases.packages();
    revenueCat.purchasePackage.mockRejectedValueOnce({ userCancelled: true });
    expect(await purchases.buy(1, null)).toEqual({ status: 'cancelled' });
    revenueCat.purchasePackage.mockRejectedValueOnce({ code: '1' });
    expect(await purchases.buy(1, null)).toEqual({ status: 'cancelled' });
    revenueCat.purchasePackage.mockRejectedValueOnce({ code: '20' });
    expect(await purchases.buy(1, null)).toEqual({ status: 'pending' });
    revenueCat.purchasePackage.mockRejectedValueOnce(new Error('store down'));
    expect(await purchases.buy(1, null)).toEqual({ status: 'failed' });
  });

  it('fails a step the offering does not have', async () => {
    revenueCat.getOfferings.mockResolvedValueOnce({ all: { ladder: { availablePackages: [pkg(1, 9.99)] } }, current: null });
    await purchases.packages();
    expect(await purchases.buy(5, null)).toEqual({ status: 'failed' });
    expect(revenueCat.purchasePackage).not.toHaveBeenCalled();
  });

  it('restores and opens the App Store subscriptions page', async () => {
    revenueCat.restorePurchases.mockResolvedValueOnce(info(ENTITLEMENT));
    expect((await purchases.restore()).active).toBe(true);
    await purchases.manage(null);
    expect(revenueCat.showManageSubscriptions).toHaveBeenCalled();
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    revenueCat.showManageSubscriptions.mockRejectedValueOnce(new Error('no'));
    await purchases.manage('https://example.com/manage');
    expect(open).toHaveBeenCalledWith('https://example.com/manage');
    open.mockRestore();
  });

  it('passes on changes while listening, and stops', async () => {
    const seen: boolean[] = [];
    const stop = purchases.onChange((c) => seen.push(c.active));
    const listener = revenueCat.addCustomerInfoUpdateListener.mock.calls[0][0];
    listener(info(ENTITLEMENT));
    stop();
    expect(seen).toEqual([true]);
    expect(revenueCat.removeCustomerInfoUpdateListener).toHaveBeenCalledWith(listener);
  });
});
