// Stage 50: a stand-in for react-native-purchases (RevenueCat), set up in
// setup.ts. Tests change what it answers through `revenueCat`.

type Fn = jest.Mock;

export interface RevenueCatFake {
  configure: Fn;
  logIn: Fn;
  getOfferings: Fn;
  getCustomerInfo: Fn;
  purchasePackage: Fn;
  restorePurchases: Fn;
  showManageSubscriptions: Fn;
  addCustomerInfoUpdateListener: Fn;
  removeCustomerInfoUpdateListener: Fn;
  checkTrialOrIntroductoryPriceEligibility: Fn;
  PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: string; PAYMENT_PENDING_ERROR: string };
  STORE_REPLACEMENT_MODE: { DEFERRED: string };
}

const noCustomer = () => ({ entitlements: { active: {}, all: {} }, managementURL: null });

export const revenueCat: RevenueCatFake = {
  configure: jest.fn(),
  logIn: jest.fn(async () => ({ customerInfo: noCustomer(), created: false })),
  getOfferings: jest.fn(async () => ({ all: {}, current: null })),
  getCustomerInfo: jest.fn(async () => noCustomer()),
  purchasePackage: jest.fn(async () => ({ customerInfo: noCustomer(), productIdentifier: '' })),
  restorePurchases: jest.fn(async () => noCustomer()),
  showManageSubscriptions: jest.fn(async () => {}),
  addCustomerInfoUpdateListener: jest.fn(),
  removeCustomerInfoUpdateListener: jest.fn(),
  checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({})),
  PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: '1', PAYMENT_PENDING_ERROR: '20' },
  STORE_REPLACEMENT_MODE: { DEFERRED: 'DEFERRED' },
};
