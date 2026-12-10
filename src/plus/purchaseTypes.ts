// Stage 50: what the app needs from the store (through RevenueCat), kept
// small so the rest of the app never touches the store library directly.

import type { PlusStep } from '@core/plus.ts';

export interface PlusPackage {
  step: PlusStep;
  productId: string;
  price: number;
  /** Written by the store in the person's currency ("$8.99"). */
  priceString: string;
  currency: string;
  /** Days of a free trial this person can get on this plan, or null. */
  trialDays: number | null;
}

export interface PlusCustomer {
  active: boolean;
  productId: string | null;
  periodType: string | null;
  willRenew: boolean;
  expiresAtMs: number | null;
  originalPurchaseMs: number | null;
  latestPurchaseMs: number | null;
  managementUrl: string | null;
}

export const NO_CUSTOMER: PlusCustomer = {
  active: false,
  productId: null,
  periodType: null,
  willRenew: false,
  expiresAtMs: null,
  originalPurchaseMs: null,
  latestPurchaseMs: null,
  managementUrl: null,
};

export type PlusBuyResult = { status: 'bought'; customer: PlusCustomer } | { status: 'cancelled' } | { status: 'pending' } | { status: 'failed' };

export interface PurchasesAdapter {
  /** Whether Plus can be bought on this device (a store key is set for it). */
  offered(): boolean;
  /** Starts the store for this person, or switches to them. False if it can't. */
  start(userId: string): Promise<boolean>;
  packages(): Promise<PlusPackage[]>;
  customer(): Promise<PlusCustomer>;
  /** Buys a step. With fromProductId (already on Plus) it's a change that starts at the next renewal. */
  buy(step: PlusStep, fromProductId: string | null): Promise<PlusBuyResult>;
  restore(): Promise<PlusCustomer>;
  manage(managementUrl: string | null): Promise<void>;
  onChange(listener: (customer: PlusCustomer) => void): () => void;
}
