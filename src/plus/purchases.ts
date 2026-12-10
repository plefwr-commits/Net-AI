// Stage 50, web: Plus can't be bought on the web link, so it shows as a
// preview there. The phones use purchases.native.ts (RevenueCat).

import { NO_CUSTOMER, type PurchasesAdapter } from './purchaseTypes.ts';

export const purchases: PurchasesAdapter = {
  offered: () => false,
  start: async () => false,
  packages: async () => [],
  customer: async () => NO_CUSTOMER,
  buy: async () => ({ status: 'failed' }),
  restore: async () => NO_CUSTOMER,
  manage: async () => {},
  onChange: () => () => {},
};
