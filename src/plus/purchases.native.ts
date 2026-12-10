// Stage 50, iPhone and Android: Plus through RevenueCat (react-native-purchases).
// RevenueCat's app user id is the Supabase user id, so the webhook knows whose
// Plus it is. Claiming a price drop buys the cheaper plan in the same
// subscription: on the App Store that change starts at the next renewal by
// itself; on Google Play it's asked for (deferred replacement).

import { Linking, Platform } from 'react-native';
import Purchases, { type CustomerInfo, type CustomerInfoUpdateListener, type PurchasesPackage } from 'react-native-purchases';

import { PLUS_ENTITLEMENT, PLUS_OFFERING, type PlusStep, PLUS_STEPS, stepFromId } from '@core/plus.ts';

import { inExpoGo, pickPlusKey, plusKeys } from './keys.ts';
import { NO_CUSTOMER, type PlusBuyResult, type PlusCustomer, type PlusPackage, type PurchasesAdapter } from './purchaseTypes.ts';

const PLAY_SUBSCRIPTIONS = 'https://play.google.com/store/account/subscriptions';
/** INTRO_ELIGIBILITY_STATUS_INELIGIBLE: they had a trial in this subscription before. */
const INELIGIBLE = 1;

function apiKey(): string | null {
  return pickPlusKey({ os: Platform.OS, dev: typeof __DEV__ !== 'undefined' && __DEV__, expoGo: inExpoGo(), keys: plusKeys() });
}

let configuredFor: string | null = null;
/** The ladder's packages, by step, from the last time the offering loaded. */
let loaded = new Map<PlusStep, PurchasesPackage>();

function toCustomer(info: CustomerInfo | null | undefined): PlusCustomer {
  if (!info) return NO_CUSTOMER;
  const live = info.entitlements?.active?.[PLUS_ENTITLEMENT];
  const any = live ?? info.entitlements?.all?.[PLUS_ENTITLEMENT];
  return {
    active: live?.isActive === true,
    productId: any?.productIdentifier ?? null,
    periodType: any?.periodType ?? null,
    willRenew: any?.willRenew === true,
    expiresAtMs: any?.expirationDateMillis ?? null,
    originalPurchaseMs: any?.originalPurchaseDateMillis ?? null,
    latestPurchaseMs: any?.latestPurchaseDateMillis ?? null,
    managementUrl: info.managementURL ?? null,
  };
}

function trialDaysOf(pkg: PurchasesPackage): number | null {
  const intro = pkg.product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const per = intro.periodUnit === 'WEEK' ? 7 : intro.periodUnit === 'MONTH' ? 30 : intro.periodUnit === 'DAY' ? 1 : 0;
  const days = per * (intro.periodNumberOfUnits || 0) * Math.max(1, intro.cycles || 1);
  return days > 0 ? days : null;
}

async function eligibleForTrial(productIds: string[]): Promise<Set<string>> {
  // Only the App Store can tell ahead of time; Google Play shows the trial only to those who can have it.
  if (Platform.OS !== 'ios' || productIds.length === 0) return new Set(productIds);
  try {
    const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(productIds);
    return new Set(productIds.filter((id) => result[id]?.status !== INELIGIBLE));
  } catch {
    return new Set(productIds);
  }
}

function failure(error: unknown): PlusBuyResult {
  const e = error as { userCancelled?: boolean | null; code?: string } | null;
  if (e?.userCancelled || e?.code === Purchases.PURCHASES_ERROR_CODE?.PURCHASE_CANCELLED_ERROR) return { status: 'cancelled' };
  if (e?.code === Purchases.PURCHASES_ERROR_CODE?.PAYMENT_PENDING_ERROR) return { status: 'pending' };
  return { status: 'failed' };
}

export const purchases: PurchasesAdapter = {
  offered: () => apiKey() !== null,

  async start(userId) {
    const key = apiKey();
    if (!key) return false;
    try {
      if (configuredFor === null) {
        Purchases.configure({ apiKey: key, appUserID: userId });
        configuredFor = userId;
      } else if (configuredFor !== userId) {
        await Purchases.logIn(userId);
        configuredFor = userId;
        loaded = new Map();
      }
      return true;
    } catch {
      return false;
    }
  },

  async packages() {
    const offerings = await Purchases.getOfferings();
    const offering = offerings.all?.[PLUS_OFFERING] ?? offerings.current;
    const byStep = new Map<PlusStep, PurchasesPackage>();
    for (const pkg of offering?.availablePackages ?? []) {
      const step = stepFromId(pkg.identifier) ?? stepFromId(pkg.product.identifier);
      if (step !== null && !byStep.has(step)) byStep.set(step, pkg);
    }
    loaded = byStep;
    const ids = [...byStep.values()].filter((p) => trialDaysOf(p) !== null).map((p) => p.product.identifier);
    const eligible = await eligibleForTrial(ids);
    return PLUS_STEPS.flatMap((step): PlusPackage[] => {
      const pkg = byStep.get(step);
      if (!pkg) return [];
      const trial = trialDaysOf(pkg);
      return [
        {
          step,
          productId: pkg.product.identifier,
          price: pkg.product.price,
          priceString: pkg.product.priceString,
          currency: pkg.product.currencyCode,
          trialDays: trial !== null && eligible.has(pkg.product.identifier) ? trial : null,
        },
      ];
    });
  },

  async customer() {
    return toCustomer(await Purchases.getCustomerInfo());
  },

  async buy(step, fromProductId) {
    const pkg = loaded.get(step);
    if (!pkg) return { status: 'failed' };
    try {
      const change =
        Platform.OS === 'android' && fromProductId && fromProductId !== pkg.product.identifier
          ? { oldProductIdentifier: fromProductId.split(':')[0], replacementMode: Purchases.STORE_REPLACEMENT_MODE.DEFERRED }
          : null;
      const result = await Purchases.purchasePackage(pkg, null, change);
      return { status: 'bought', customer: toCustomer(result.customerInfo) };
    } catch (error) {
      return failure(error);
    }
  },

  async restore() {
    return toCustomer(await Purchases.restorePurchases());
  },

  async manage(managementUrl) {
    if (Platform.OS === 'ios') {
      try {
        await Purchases.showManageSubscriptions();
        return;
      } catch {
        // Falls through to the store's page.
      }
    }
    const url = managementUrl ?? (Platform.OS === 'android' ? PLAY_SUBSCRIPTIONS : 'https://apps.apple.com/account/subscriptions');
    await Linking.openURL(url).catch(() => {});
  },

  onChange(listener) {
    if (configuredFor === null) return () => {};
    const wrapped: CustomerInfoUpdateListener = (info) => listener(toCustomer(info));
    try {
      Purchases.addCustomerInfoUpdateListener(wrapped);
    } catch {
      return () => {};
    }
    return () => {
      try {
        Purchases.removeCustomerInfoUpdateListener(wrapped);
      } catch {
        // Nothing to undo.
      }
    };
  },
};
