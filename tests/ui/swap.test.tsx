import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Animated, StyleSheet } from 'react-native';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { SwapScreen } from '@/screens/swap/SwapScreen.tsx';
import { requestRecipe, requestSwap } from '@/swap/api.ts';
import { duration } from '@/theme/tokens.ts';

import { SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, isDisabled, setReduceMotion } from './helpers.ts';

jest.mock('@/swap/api.ts', () => ({ requestSwap: jest.fn(), requestRecipe: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const loggedMeals = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

const SWAP_ID = '20000000-0000-4000-8000-000000000001';
const swapOk = {
  status: 'ok' as const,
  swapId: SWAP_ID,
  original: { portion: '1 medium (12 oz)', calories: 950, protein_g: 18 },
  options: [
    { name: 'Oreo protein shake', gain_line: '+30g protein, same cookies and cream', portion: '1 shake (16 oz)', calories: 420, protein_g: 48, fiber_g: 4 },
    { name: 'Greek yogurt Oreo bowl', gain_line: '+22g protein, same crunch', portion: '1 bowl', calories: 380, protein_g: 40, fiber_g: 3 },
    { name: 'Cottage cheese cookie dough', gain_line: '+25g protein, same sweet hit', portion: '1 cup', calories: 350, protein_g: 43, fiber_g: 5 },
  ],
};
const recipe = {
  ingredients: ['1 cup milk', '1 scoop vanilla protein', '2 Oreos', '1 cup ice'],
  steps: ['Blend the milk, protein and ice.', 'Add the Oreos and pulse twice.', 'Pour and eat with a spoon.'],
};

beforeEach(() => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  lastLogStore.set(null);
  momentTriggerStore.set(null);
});

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function cravingToCards(craving = '  Oreo Blizzard ') {
  (requestSwap as jest.Mock).mockResolvedValue(swapOk);
  await render(<SwapScreen />);
  await fireEvent.changeText(screen.getByTestId('craving-input'), craving);
  await fireEvent.press(screen.getByTestId('swap-button'));
  await wait(0);
}

/** The opacity of the animated wrapper around a swap card. */
function cardOpacity(index: number): number {
  const wrapper = screen.getByTestId(`swap-card-${index}`).parent;
  const style = StyleSheet.flatten(wrapper?.props.style) as { opacity?: number } | undefined;
  return style?.opacity ?? 1;
}

describe('Swap It', () => {
  it('tracks the open and needs a craving before it asks', async () => {
    await render(<SwapScreen />);
    expect(track).toHaveBeenCalledWith('swap_opened');
    expect(isDisabled(screen.getByTestId('swap-button'))).toBe(true);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('shows three cards with the gain line and numbers, and loads no recipe until a tap', async () => {
    await cravingToCards();
    expect(requestSwap).toHaveBeenCalledWith('Oreo Blizzard');
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`swap-card-${i}`)).toBeTruthy();
    expect(text()).toContain('Oreo protein shake');
    expect(text()).toContain('+30g protein, same cookies and cream');
    expect(text()).toContain('48g protein | 420 cal'); // the protein chip leads
    expect(requestRecipe).not.toHaveBeenCalled();
  });

  it('puts the cards first: "Swap it" comes back only for a new craving', async () => {
    await cravingToCards();
    expect(screen.queryByTestId('swap-button')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'pepperoni pizza');
    expect(screen.getByTestId('swap-button')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  // Native-driver animations don't advance in Jest, so this checks the setup:
  // every card starts face down, and each flip waits for the one before it.
  it('flips the cards over one at a time', async () => {
    await setReduceMotion(false);
    const timing = jest.spyOn(Animated, 'timing');
    await cravingToCards();
    await wait(0);
    expect([0, 1, 2].map(cardOpacity)).toEqual([0, 0, 0]);
    const flips = timing.mock.calls.map(([, config]) => config).filter((c) => c.duration === duration.cardFlip);
    expect(flips.map((c) => c.delay)).toEqual([0, duration.cardFlipStagger, 2 * duration.cardFlipStagger]);
    expect(flips.every((c) => c.useNativeDriver)).toBe(true);
  });

  it('shows the cards face up at once with Reduce Motion', async () => {
    await cravingToCards();
    await wait(0);
    expect([0, 1, 2].map(cardOpacity)).toEqual([1, 1, 1]);
  });

  it('opens a recipe as steps and logs the swap in one tap', async () => {
    (requestRecipe as jest.Mock).mockResolvedValue({ status: 'ok', recipe });
    await cravingToCards();
    await fireEvent.press(screen.getByTestId('swap-card-0'));
    await wait(0);
    expect(requestRecipe).toHaveBeenCalledWith(SWAP_ID, 0);
    expect(text()).toContain('Ingredients');
    expect(text()).toContain('1 scoop vanilla protein');
    expect(text()).toContain('Step 1 of 3');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(loggedMeals()).toHaveLength(0);

    await fireEvent.press(screen.getByTestId('log-swap'));
    expect(loggedMeals()).toEqual([
      expect.objectContaining({
        foodName: 'Oreo protein shake',
        portion: '1 shake (16 oz)',
        caloriesPerServing: 420,
        proteinGPerServing: 48,
        source: 'swap',
        swapId: SWAP_ID,
        swapOption: 0,
        countsAsSwap: true,
        isEstimate: true,
      }),
    ]);
    expect(track).toHaveBeenCalledWith('swap_made');
    expect(router.back).toHaveBeenCalled();
    expect(lastLogStore.get()).not.toBeNull(); // Home plays the log reaction and ticks the counter
  });

  it('can still log the swap when the recipe fails, and retries the recipe', async () => {
    (requestRecipe as jest.Mock).mockResolvedValueOnce({ status: 'fallback' }).mockResolvedValueOnce({ status: 'ok', recipe });
    await cravingToCards();
    await fireEvent.press(screen.getByTestId('swap-card-2'));
    await wait(0);
    expect(text()).toContain("Couldn't load the recipe.");
    await fireEvent.press(screen.getByTestId('recipe-retry'));
    await wait(0);
    expect(requestRecipe).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Step 1 of 3');
  });

  it('logs the original as typed from a text link, which is not a swap made', async () => {
    await cravingToCards();
    const link = screen.getByTestId('log-original');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0); // a text link, not an amber button
    await fireEvent.press(link);
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Oreo Blizzard', portion: '1 medium (12 oz)', caloriesPerServing: 950, swapOption: null, countsAsSwap: false }),
    ]);
    expect(track).not.toHaveBeenCalledWith('swap_made');
    expect(router.back).toHaveBeenCalled();
  });

  it('offers "Try another craving" when no swaps come back', async () => {
    (requestSwap as jest.Mock).mockResolvedValue({ status: 'fallback' });
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'pizza');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(text()).toContain("Couldn't find swaps for that one.");
    await fireEvent.press(screen.getByTestId('try-another'));
    expect(screen.getByTestId('craving-input').props.value).toBe('');
    expect(screen.queryByTestId('try-another')).toBeNull();
  });

  it('shows the daily AI limit', async () => {
    (requestSwap as jest.Mock).mockResolvedValue({ status: 'limit', scope: 'user_daily' });
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'pizza');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(screen.getByTestId('swap-limit').props.children).toBe("You've hit today's AI limit. Search and barcode still work.");
  });

  it('offers a guest who used their 3 AI actions a way to sign up', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    (requestSwap as jest.Mock).mockResolvedValue({ status: 'limit', scope: 'guest_lifetime' });
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'pizza');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(screen.getByTestId('swap-limit').props.children).toBe('Sign up free to keep scanning.');
    await fireEvent.press(screen.getByTestId('swap-sign-up'));
    expect(router.push).toHaveBeenCalledWith('/sign-in');
  });

  it('never uses the banned words', async () => {
    (requestRecipe as jest.Mock).mockResolvedValue({ status: 'ok', recipe });
    await cravingToCards();
    const seen = [text()];
    await fireEvent.press(screen.getByTestId('swap-card-1'));
    await wait(0);
    seen.push(text());
    expect(seen.join(' ')).not.toMatch(/\b(left|remaining|budget|goal)\b/i);
  });
});
