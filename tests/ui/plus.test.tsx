// Stage 50: Net AI Plus on the phone. The preview before the stores are set
// up ("Watch the price drop"), the free trial, coming back at the price
// earned, the staircase, claiming a price drop (it starts at the next
// renewal), cancels, pending payments, failures, restoring, the store being
// unreachable, the way out from Setup, the Home card, the Settings row, the
// link at the free plan's AI limit, and the note before deleting an account.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import type { PlusStep } from '@core/plus.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { clearPlus, loadPlus, plusActiveNow, plusStore, plusView, usePlus } from '@/plus/plus.ts';
import { NO_CUSTOMER, type PlusBuyResult, type PlusCustomer, type PlusPackage } from '@/plus/purchaseTypes.ts';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import { PlusRow } from '@/screens/plus/PlusRow.tsx';
import { PlusScreen } from '@/screens/plus/PlusScreen.tsx';
import { homeDropStep, PriceDropCard } from '@/screens/plus/PriceDropCard.tsx';

import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

const mockAdapter = {
  offered: jest.fn(() => true),
  start: jest.fn(async (_userId: string) => true),
  packages: jest.fn(async (): Promise<PlusPackage[]> => LADDER),
  customer: jest.fn(async (): Promise<PlusCustomer> => NO_CUSTOMER),
  buy: jest.fn(async (_step: PlusStep, _from: string | null): Promise<PlusBuyResult> => ({ status: 'failed' })),
  restore: jest.fn(async (): Promise<PlusCustomer> => NO_CUSTOMER),
  manage: jest.fn(async (_url: string | null) => {}),
  onChange: jest.fn((_listener: (c: PlusCustomer) => void) => () => {}),
};
let mockServerRow: Record<string, unknown> | null = null;

jest.mock('@/plus/purchases', () => ({
  get purchases() {
    return mockAdapter;
  },
}));
jest.mock('@/lib/supabase.ts', () => ({
  getSupabase: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mockServerRow, error: null }) }) }) }),
  }),
}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const p = copy.plus;
const NOW = new Date('2027-01-10T18:00:00Z').getTime();
const DAY = 86_400_000;
const PRICES = [9.99, 8.99, 7.99, 6.99, 5.99, 4.99];
const LADDER: PlusPackage[] = PRICES.map((price, i) => ({
  step: (i + 1) as PlusStep,
  productId: `net_ai_plus_step_${i + 1}`,
  price,
  priceString: `$${price.toFixed(2)}`,
  currency: 'USD',
  trialDays: i === 0 ? 7 : null,
}));
const BANNED = /\b(left|remaining|budgets?|goals?|cheat|guilt|skip(ped)?)\b/i;

const customer = (over: Partial<PlusCustomer> = {}): PlusCustomer => ({
  active: true,
  productId: 'net_ai_plus_step_1',
  periodType: 'NORMAL',
  willRenew: true,
  expiresAtMs: NOW + 20 * DAY,
  originalPurchaseMs: NOW - 40 * DAY,
  latestPurchaseMs: NOW - 10 * DAY,
  managementUrl: null,
  ...over,
});

const serverRow = (over: Record<string, unknown> = {}) => ({
  active: true,
  step: 1,
  pending_step: null,
  months_paid: 1,
  step_months: [1, 0, 0, 0, 0, 0],
  trial: false,
  will_renew: true,
  expires_at: new Date(NOW + 20 * DAY).toISOString(),
  store: 'APP_STORE',
  last_event_ms: NOW - 10 * DAY,
  ...over,
});

const text = () => allText(screen.toJSON()).join(' | ');

async function flush() {
  await act(async () => {
    for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await flush();
}

async function openPlus(from?: string) {
  (useLocalSearchParams as jest.Mock).mockReturnValue(from ? { from } : {});
  await render(<PlusScreen />);
  await flush();
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  await clearPlus(null, { erase: false });
  mockServerRow = null;
  mockAdapter.offered.mockReturnValue(true);
  mockAdapter.start.mockResolvedValue(true);
  mockAdapter.packages.mockResolvedValue(LADDER);
  mockAdapter.customer.mockResolvedValue(NO_CUSTOMER);
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  await setReduceMotion(false);
});

describe('before the stores are set up', () => {
  beforeEach(() => {
    mockAdapter.offered.mockReturnValue(false);
  });

  it('shows the staircase as a preview with nothing to buy, and plays the price drop', async () => {
    await openPlus();
    expect(screen.getByTestId('plus-preview')).toBeTruthy();
    expect(screen.queryByTestId('plus-buy')).toBeNull();
    expect(screen.queryByTestId('plus-restore')).toBeNull();
    expect(screen.getByTestId('plus-you-1')).toBeTruthy();
    expect(text()).toContain(p.title);
    expect(text()).toContain(p.comparePerDay(5));
    expect(text()).toContain(p.comparePerDay(40));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(mockAdapter.start).not.toHaveBeenCalled();

    await press('plus-watch');
    expect(screen.getByTestId('plus-you-6')).toBeTruthy();
    expect(screen.getByTestId('plus-step-line').props.children).toBe(p.stepFloor(6, '$4.99', '$5.00'));
    expect(text()).toContain(p.lockedIn);
  });

  it('walks the price down a month at a time with motion on', async () => {
    await setReduceMotion(false);
    jest.useFakeTimers({ now: NOW });
    await render(<PlusScreen />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100);
    });
    await fireEvent.press(screen.getByTestId('plus-watch'));
    for (const step of [1, 2, 3, 4, 5, 6]) {
      expect(screen.getByTestId(`plus-you-${step}`)).toBeTruthy();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(700);
      });
    }
    expect(screen.getByTestId('plus-you-6')).toBeTruthy();
  });

  it('tracks the view and the way out, which goes back', async () => {
    await openPlus('limit-scan');
    expect(track).toHaveBeenCalledWith('plus_viewed', { from: 'limit-scan' });
    await press('plus-not-now');
    expect(track).toHaveBeenCalledWith('plus_declined', { from: 'limit-scan' });
    expect(router.back).toHaveBeenCalled();
  });

  it('says what each month costs when one is tapped', async () => {
    await openPlus();
    await press('plus-stair-3');
    expect(screen.getByTestId('plus-step-line').props.children).toBe(p.stepMiddle(3, '$7.99', '$2.00'));
    await press('plus-stair-1');
    expect(screen.getByTestId('plus-step-line').props.children).toBe(p.stepFirst('$9.99'));
  });
});

describe('starting Plus', () => {
  it('offers the free trial at the first price, with the terms right under the button', async () => {
    await openPlus();
    expect(screen.getByTestId('plus-buy').props.accessibilityLabel ?? text()).toBeTruthy();
    expect(text()).toContain(p.startTrial(7));
    const terms = screen.getByTestId('plus-terms-line').props.children as string;
    expect(terms).toBe(`${p.termsTrial(7, '$9.99', '$4.99')} ${p.billedBy}`);
    expect(terms).toMatch(/renews monthly until you cancel/);
    expect(screen.getByTestId('plus-restore')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('starts the trial and celebrates', async () => {
    mockAdapter.buy.mockResolvedValueOnce({ status: 'bought', customer: customer({ periodType: 'TRIAL', expiresAtMs: NOW + 7 * DAY }) });
    await openPlus();
    await press('plus-buy');
    expect(mockAdapter.buy).toHaveBeenCalledWith(1, null);
    expect(track).toHaveBeenCalledWith('plus_started', { step: 1, trial: true, from: 'settings' });
    expect(screen.getByTestId('plus-welcome')).toBeTruthy();
    expect(text()).toContain(p.welcomeTrial('Jan 17'));
    expect(screen.getByTestId('plus-month').props.children).toBe(p.statusTrial);
    expect(screen.getByTestId('plus-done')).toBeTruthy();
    expect(screen.queryByTestId('plus-not-now')).toBeNull();
  });

  it('shows the plain price when there is no trial to have', async () => {
    mockAdapter.packages.mockResolvedValueOnce(LADDER.map((l) => ({ ...l, trialDays: null })));
    await openPlus();
    expect(text()).toContain(p.start('$9.99'));
    expect(screen.getByTestId('plus-terms-line').props.children).toBe(`${p.terms('$9.99', '$4.99')} ${p.billedBy}`);
  });

  it('starts someone coming back at the price they earned', async () => {
    mockServerRow = serverRow({ active: false, months_paid: 3, step: 3, step_months: [1, 1, 1, 0, 0, 0], will_renew: false });
    mockAdapter.buy.mockResolvedValueOnce({ status: 'bought', customer: customer({ productId: 'net_ai_plus_step_4' }) });
    await openPlus();
    expect(screen.getByTestId('plus-subtitle').props.children).toBe(p.welcomeBack('$6.99'));
    expect(text()).toContain(p.comeBack('$6.99'));
    expect(screen.getByTestId('plus-you-4')).toBeTruthy();
    await press('plus-buy');
    expect(mockAdapter.buy).toHaveBeenCalledWith(4, null);
    expect(track).toHaveBeenCalledWith('plus_started', { step: 4, trial: false, from: 'settings' });
  });

  it('says nothing after a cancel, and explains a pending payment or a failure', async () => {
    await openPlus();
    mockAdapter.buy.mockResolvedValueOnce({ status: 'cancelled' });
    await press('plus-buy');
    expect(screen.queryByTestId(/^plus-outcome-/)).toBeNull();
    mockAdapter.buy.mockResolvedValueOnce({ status: 'pending' });
    await press('plus-buy');
    expect(screen.getByTestId('plus-outcome-pending').props.children).toBe(p.pending);
    mockAdapter.buy.mockResolvedValueOnce({ status: 'failed' });
    await press('plus-buy');
    expect(screen.getByTestId('plus-outcome-failed').props.children).toBe(p.failed);
    expect(track).not.toHaveBeenCalledWith('plus_started', expect.anything());
  });

  it('restores Plus, or says there was none', async () => {
    await openPlus();
    await press('plus-restore');
    expect(screen.getByTestId('plus-outcome-restored').props.children).toBe(p.nothingToRestore);
    mockAdapter.restore.mockResolvedValueOnce(customer());
    await press('plus-restore');
    expect(screen.getByTestId('plus-outcome-restored').props.children).toBe(p.restored);
    expect(track).toHaveBeenLastCalledWith('plus_restored', { found: true });
    expect(screen.getByTestId('plus-month')).toBeTruthy();
  });

  it('offers a retry when the store cannot be reached', async () => {
    mockAdapter.start.mockResolvedValueOnce(false);
    await openPlus();
    expect(screen.getByTestId('plus-unavailable')).toBeTruthy();
    expect(screen.queryByTestId('plus-buy')).toBeNull();
    await press('plus-retry');
    expect(screen.queryByTestId('plus-unavailable')).toBeNull();
    expect(screen.getByTestId('plus-buy')).toBeTruthy();
  });

  it('suggests an account to a guest, who can still buy', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    await openPlus();
    expect(screen.getByTestId('plus-account-hint')).toBeTruthy();
    expect(screen.getByTestId('plus-buy')).toBeTruthy();
    await press('plus-account');
    expect(router.push).toHaveBeenCalledWith('/sign-in');
  });
});

describe('from the end of Setup', () => {
  it('goes on to Home for free, or to logging once Plus starts', async () => {
    await openPlus('setup');
    expect(screen.getByTestId('plus-not-now').props.accessibilityLabel ?? text()).toBeTruthy();
    expect(text()).toContain(p.continueFree);
    await press('plus-not-now');
    expect(router.replace).toHaveBeenCalledWith('/home');

    mockAdapter.buy.mockResolvedValueOnce({ status: 'bought', customer: customer({ periodType: 'TRIAL' }) });
    await press('plus-buy');
    expect(track).toHaveBeenCalledWith('plus_started', { step: 1, trial: true, from: 'setup' });
    await press('plus-start-logging');
    expect(router.replace).toHaveBeenLastCalledWith('/home');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });
});

describe('on Plus', () => {
  it('shows the month, the renewal, the stats and the drop to claim', async () => {
    mockServerRow = serverRow();
    mockAdapter.customer.mockResolvedValueOnce(customer());
    await openPlus();
    expect(screen.getByTestId('plus-month').props.children).toBe(p.statusMonth(1));
    expect(screen.getByTestId('plus-renews').props.children).toBe(p.renews('Jan 30', '$9.99'));
    expect(screen.getByTestId('plus-months').props.children).toBe('1');
    expect(screen.getByTestId('plus-saved').props.children).toBe('$0.00');
    expect(screen.getByTestId('plus-lowest').props.children).toBe(p.lowestInValue(5));
    expect(screen.getByTestId('plus-drop')).toBeTruthy();
    expect(screen.getByTestId('plus-drop-to').props.children).toBe('$8.99');
    expect(screen.getByTestId('plus-mark-2')).toBeTruthy();
    expect(text()).toContain(p.claim('$8.99'));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('claims the drop, celebrates, and remembers it until the renewal', async () => {
    mockServerRow = serverRow();
    mockAdapter.customer.mockResolvedValue(customer());
    mockAdapter.buy.mockResolvedValueOnce({ status: 'bought', customer: customer() });
    await openPlus();
    await press('plus-claim');
    expect(mockAdapter.buy).toHaveBeenCalledWith(2, 'net_ai_plus_step_1');
    expect(track).toHaveBeenCalledWith('plus_price_claimed', { step: 2 });
    expect(screen.getByTestId('plus-claimed')).toBeTruthy();
    expect(text()).toContain(p.claimedLine('$8.99', 'Jan 30'));
    expect(screen.queryByTestId('plus-claim')).toBeNull();
    expect(screen.getByTestId('plus-done')).toBeTruthy();
    expect(screen.getByTestId('plus-renews').props.children).toBe(p.renews('Jan 30', '$8.99'));
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/plus/v1/user-1')) ?? '{}').claimed).toEqual({ step: 2, untilMs: NOW + 20 * DAY });

    // Back later, before the server hears: still claimed.
    await clearPlus(null, { erase: false });
    await loadPlus(true);
    expect(plusView(plusStore.get(), NOW).claimable).toBeNull();
    expect(plusView(plusStore.get(), NOW).nextStep).toBe(2);
  });

  it('claims the best price earned in one go after missing a few', async () => {
    mockServerRow = serverRow({ months_paid: 4, step_months: [4, 0, 0, 0, 0, 0] });
    mockAdapter.customer.mockResolvedValueOnce(customer());
    await openPlus();
    expect(text()).toContain(p.claim('$5.99'));
    expect(screen.getByTestId('plus-saved').props.children).toBe('$0.00');
  });

  it('has nothing to claim at the lowest price, and counts the savings', async () => {
    mockServerRow = serverRow({ step: 6, months_paid: 8, step_months: [1, 1, 1, 1, 1, 3] });
    mockAdapter.customer.mockResolvedValueOnce(customer({ productId: 'net_ai_plus_step_6' }));
    await openPlus();
    expect(screen.queryByTestId('plus-claim')).toBeNull();
    expect(screen.getByTestId('plus-lowest').props.children).toBe(p.lowestInValue(0));
    expect(screen.getByTestId('plus-saved').props.children).toBe('$25.00');
  });

  it('estimates paid months from the store when the server has not heard yet', async () => {
    mockAdapter.customer.mockResolvedValueOnce(customer());
    await openPlus();
    expect(screen.getByTestId('plus-months').props.children).toBe('2');
    expect(screen.queryByTestId('plus-saved')).toBeNull();
    expect(text()).toContain(p.claim('$7.99'));
  });

  it('says when Plus ends after a cancel, and opens the store to manage it', async () => {
    mockServerRow = serverRow({ will_renew: false });
    mockAdapter.customer.mockResolvedValueOnce(customer({ willRenew: false, managementUrl: 'https://apps.apple.com/account/subscriptions' }));
    await openPlus();
    expect(screen.getByTestId('plus-renews').props.children).toBe(p.ends('Jan 30'));
    expect(screen.getByTestId('plus-ends-line').props.children).toBe(p.endsLine('$8.99'));
    expect(screen.queryByTestId('plus-claim')).toBeNull();
    await press('plus-manage');
    expect(mockAdapter.manage).toHaveBeenCalledWith('https://apps.apple.com/account/subscriptions');
  });

  it('has nothing to claim during the trial', async () => {
    mockAdapter.customer.mockResolvedValueOnce(customer({ periodType: 'TRIAL', originalPurchaseMs: NOW - DAY, latestPurchaseMs: NOW - DAY }));
    await openPlus();
    expect(screen.getByTestId('plus-month').props.children).toBe(p.statusTrial);
    expect(screen.queryByTestId('plus-claim')).toBeNull();
  });

  it('follows changes the store reports while open', async () => {
    let listener: ((c: PlusCustomer) => void) | null = null;
    mockAdapter.onChange.mockImplementationOnce((l) => {
      listener = l;
      return () => {};
    });
    await openPlus();
    expect(screen.getByTestId('plus-buy')).toBeTruthy();
    await act(async () => listener?.(customer()));
    expect(screen.getByTestId('plus-month')).toBeTruthy();
    expect(plusActiveNow(NOW)).toBe(true);
  });
});

describe('Home, Settings and the AI limit', () => {
  function View({ today }: { today: string }) {
    const view = usePlus(NOW);
    const step = homeDropStep(view, today);
    return step === null ? null : <PriceDropCard view={view} step={step} today={today} />;
  }

  it('puts the price drop on Home until it is claimed or put off for the day', async () => {
    mockServerRow = serverRow();
    mockAdapter.customer.mockResolvedValue(customer());
    await render(<View today="2027-01-10" />);
    await flush();
    expect(screen.getByTestId('plus-drop-card-from').props.children).toBe('$9.99');
    expect(screen.getByTestId('plus-drop-card-to').props.children).toBe('$8.99');
    await press('plus-drop-open');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/plus', params: { from: 'home' } });
    await press('plus-drop-later');
    expect(screen.queryByTestId('plus-drop-card')).toBeNull();
    await screen.rerender(<View today="2027-01-11" />);
    expect(screen.getByTestId('plus-drop-card')).toBeTruthy();
  });

  it('never shows the Home card without a drop, off Plus, or in the preview', async () => {
    const base = plusView({ ...plusStore.get(), userId: 'user-1' }, NOW, true);
    expect(homeDropStep({ ...base, active: true, claimable: null }, '2027-01-10')).toBeNull();
    expect(homeDropStep({ ...base, active: false, claimable: 2 }, '2027-01-10')).toBeNull();
    expect(homeDropStep({ ...base, offered: false, active: true, claimable: 2 }, '2027-01-10')).toBeNull();
    expect(homeDropStep({ ...base, active: true, claimable: 2 }, '2027-01-10')).toBe(2);
  });

  it('shows where someone stands in Settings', async () => {
    await render(<PlusRow />);
    await flush();
    expect(screen.getByTestId('settings-plus-line').props.children).toBe(p.settingsFree);
    await press('settings-plus');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/plus', params: { from: 'settings' } });
    await screen.unmount();

    mockServerRow = serverRow();
    mockAdapter.customer.mockResolvedValue(customer());
    await clearPlus(null, { erase: false });
    await render(<PlusRow />);
    await flush();
    expect(screen.getByTestId('settings-plus-line').props.children).toBe(p.settingsClaim('$8.99'));
    await screen.unmount();

    mockServerRow = serverRow({ step: 2, months_paid: 1 });
    mockAdapter.customer.mockResolvedValue(customer({ productId: 'net_ai_plus_step_2' }));
    await clearPlus(null, { erase: false });
    await render(<PlusRow />);
    await flush();
    expect(screen.getByTestId('settings-plus-line').props.children).toBe(p.settingsOn(1, '$8.99'));
  });

  it('links to Plus only at the free plan’s limit', async () => {
    await render(<PlusLimitLink scope="free_daily" from="scan" />);
    expect(text()).toContain(p.limitLink(40));
    await press('plus-limit-scan');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/plus', params: { from: 'limit-scan' } });
    await screen.rerender(<PlusLimitLink scope="user_daily" from="scan" />);
    expect(screen.queryByTestId('plus-limit-scan')).toBeNull();
    await screen.rerender(<PlusLimitLink scope="guest_lifetime" from="scan" />);
    expect(screen.queryByTestId('plus-limit-scan')).toBeNull();
    await screen.rerender(<PlusLimitLink scope={null} from="scan" />);
    expect(screen.queryByTestId('plus-limit-scan')).toBeNull();
  });

  it('forgets one account’s Plus when another signs in, and erases it on delete', async () => {
    mockServerRow = serverRow();
    mockAdapter.customer.mockResolvedValue(customer());
    await loadPlus(true);
    expect(plusActiveNow(NOW)).toBe(true);
    sessionStore.set({ status: 'ready', userId: 'user-2', isGuest: false });
    expect(plusActiveNow(NOW)).toBe(false);
    await AsyncStorage.setItem('net-ai/plus/v1/user-1', '{"laterDay":"2027-01-10"}');
    await clearPlus('user-1', { erase: true });
    expect(await AsyncStorage.getItem('net-ai/plus/v1/user-1')).toBeNull();
    expect(plusStore.get().userId).toBeNull();
  });
});
