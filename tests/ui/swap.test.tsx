import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { CRAVINGS } from '@core/flips.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { profileStore } from '@/profile/profile.ts';
import { SwapScreen } from '@/screens/swap/SwapScreen.tsx';
import { requestRecipe, requestSwap } from '@/swap/api.ts';
import { SURPRISE_HOPS, surpriseBeat } from '@/swap/surprise.ts';
import { duration } from '@/theme/tokens.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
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
  original: { name: 'Mango sticky rice', portion: '1 plate', calories: 520, protein_g: 6, fiber_g: 2 },
  options: [
    { name: 'Mango coconut protein rice pudding', gain_line: '+30g protein, same coconut mango', portion: '1 bowl', calories: 420, protein_g: 36, fiber_g: 3 },
    { name: 'Mango Greek yogurt sticky rice bowl', gain_line: '+22g protein, same sweet rice', portion: '1 bowl', calories: 450, protein_g: 28, fiber_g: 3 },
    { name: 'Coconut chia mango jar', gain_line: '+12g protein and +9g fiber', portion: '1 jar', calories: 380, protein_g: 18, fiber_g: 11 },
  ],
};
const recipe = {
  ingredients: ['1/2 cup cooked rice', '1 scoop vanilla protein', '1/2 cup light coconut milk', '1/2 mango, diced'],
  steps: ['Warm the rice with the coconut milk.', 'Stir in the protein off the heat.', 'Top with mango.'],
};

beforeEach(() => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  lastLogStore.set(null);
  momentTriggerStore.set(null);
  profileStore.set(profile);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

afterEach(() => {
  jest.useRealTimers();
  profileStore.set(null);
});

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

/** Types a craving that isn't built in, so its flips come from the AI. */
async function aiCards(craving = '  Mango sticky rice ') {
  (requestSwap as jest.Mock).mockResolvedValue(swapOk);
  await render(<SwapScreen />);
  await fireEvent.changeText(screen.getByTestId('craving-input'), craving);
  await fireEvent.press(screen.getByTestId('swap-button'));
  await wait(0);
}

/** Turns the card to a flip and opens its recipe. */
async function make(option: number) {
  await fireEvent.press(screen.getByTestId(`swap-card-${option}`));
  await fireEvent.press(screen.getByTestId('flip-make'));
}

const showing = () => screen.getByTestId(/^flip-side-/).props.testID as string;

describe('Craving Flip: picking a craving', () => {
  it('tracks the open, shows craving tiles, and needs a typed craving before the arrow', async () => {
    await render(<SwapScreen />);
    expect(track).toHaveBeenCalledWith('swap_opened');
    expect(screen.getByTestId('craving-tile-pizza')).toBeTruthy();
    expect(screen.getByTestId('craving-tile-ice-cream')).toBeTruthy();
    expect(isDisabled(screen.getByTestId('swap-button'))).toBe(true);
    expect(screen.getByTestId('swap-button').props.accessibilityLabel).toBe('Flip it');
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'tacos');
    expect(isDisabled(screen.getByTestId('swap-button'))).toBe(false);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1); // Surprise me
    expect(isDisabled(screen.getByTestId('swap-surprise'))).toBe(false);
  });

  it('puts the cravings from kitchens they love first (Stage 53)', async () => {
    profileStore.set({ ...profile, kitchens: ['mexican'] });
    await render(<SwapScreen />);
    const tiles = screen.getAllByTestId(/^craving-tile-/).map((t) => t.props.testID);
    expect(tiles[0]).toBe('craving-tile-nachos');
    expect(tiles).toContain('craving-tile-pizza');
    // A heart on the loved ones, and screen readers hear why.
    expect(screen.getByTestId('craving-loved-nachos')).toBeTruthy();
    expect(screen.queryByTestId('craving-loved-pizza')).toBeNull();
    expect(screen.getByTestId('craving-tile-nachos').props.accessibilityLabel).toBe('Nachos, 0 of 3 flips made. From a kitchen you love: Mexican');
  });

  it('brings the world kitchens forward too: curry, ramen and empanadas (Stage 53)', async () => {
    profileStore.set({ ...profile, kitchens: ['indian', 'japanese', 'latin'] });
    await render(<SwapScreen />);
    const tiles = screen.getAllByTestId(/^craving-tile-/).map((t) => t.props.testID);
    expect(tiles.slice(0, 3)).toEqual(['craving-tile-ramen', 'craving-tile-curry', 'craving-tile-empanadas']);
    expect(tiles).toHaveLength(20);
    expect(screen.getByTestId('craving-loved-curry')).toBeTruthy();
  });

  it('says nothing of a collection until there is one', async () => {
    await render(<SwapScreen />);
    expect(screen.queryByTestId('flip-collection')).toBeNull();
    expect(text()).not.toMatch(/0 of 60/);
  });
});

describe('Craving Flip: Surprise me', () => {
  it('flips a craving it picked at once with Reduce Motion', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('swap-surprise'));
    expect(showing()).toBe('flip-side-0');
    expect(requestSwap).not.toHaveBeenCalled();
  });

  it('runs a light over the tiles, slower and slower, and flips the one it lands on', async () => {
    await setReduceMotion(false);
    jest.useFakeTimers();
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('swap-surprise'));
    expect(isDisabled(screen.getByTestId('swap-surprise'))).toBe(true);
    expect(text()).toContain('Picking one...');
    for (let at = 0; at < SURPRISE_HOPS - 1; at++) await act(async () => jest.advanceTimersByTimeAsync(surpriseBeat(at)));
    expect(screen.getByTestId('swap-surprise')).toBeTruthy(); // it has landed, and glows for a moment
    await act(async () => jest.advanceTimersByTimeAsync(duration.surpriseLand));
    expect(screen.getByTestId('flip-shuffle')).toBeTruthy();
  });

  it('gives way to a tile tapped while it runs', async () => {
    await setReduceMotion(false);
    jest.useFakeTimers();
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('swap-surprise'));
    await act(async () => jest.advanceTimersByTimeAsync(surpriseBeat(0)));
    await fireEvent.press(screen.getByTestId('craving-tile-donut'));
    await act(async () => jest.advanceTimersByTimeAsync(5000));
    expect(text()).toContain('Your craving: Glazed donut');
  });
});

describe('Craving Flip: built-in flips', () => {
  it('flips a tapped craving at once, with no AI: the first flip is up, with a coin for each', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    expect(requestSwap).not.toHaveBeenCalled();
    expect(text()).toContain('Your craving: Pepperoni pizza');
    expect(text()).toContain('3 flips, same hit');
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`swap-card-${i}`)).toBeTruthy();
    expect(screen.getByTestId('swap-card-0').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('swap-card-1').props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByTestId('flip-name').props.children).toBe('Chicken pesto flatbread pizza');
    expect(text()).toContain('Most protein');
    expect(text()).toContain('42g | protein, up from 24g');
    expect(screen.getByTestId('flip-facts').props.children).toBe('480 cal, 6g fiber');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('turns over to the next flip, round and round, by the button or by its coin', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    const seen = [showing()];
    for (let i = 0; i < 3; i++) {
      await fireEvent.press(screen.getByTestId('flip-again'));
      seen.push(showing());
    }
    expect(seen).toEqual(['flip-side-0', 'flip-side-1', 'flip-side-2', 'flip-side-0']);
    await fireEvent.press(screen.getByTestId('swap-card-2'));
    expect(showing()).toBe('flip-side-2');
    expect(screen.getByTestId('swap-card-2').props.accessibilityState).toEqual({ selected: true });
  });

  it('shows the craving first, then the card turns by itself', async () => {
    await setReduceMotion(false);
    jest.useFakeTimers();
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    expect(screen.getByTestId('flip-shuffle').props.accessibilityLabel).toBe('Flipping Pepperoni pizza');
    expect(text()).toContain('Flipping it...');
    expect(screen.queryByTestId('swap-card-0')).toBeNull();
    expect(screen.queryByTestId('flip-make')).toBeNull();
    await act(async () => jest.advanceTimersByTimeAsync(duration.flipHold));
    await act(async () => jest.advanceTimersByTimeAsync(duration.flipHalf));
    expect(screen.queryByTestId('flip-shuffle')).toBeNull();
    expect(showing()).toBe('flip-side-0');
    expect(screen.getByTestId('swap-card-0')).toBeTruthy();
  });

  it('hides calories with Numbers off', async () => {
    calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] });
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    expect(text()).not.toMatch(/\d cal/);
    await act(async () => clearCalm('user-1', { erase: true }));
  });

  it('hides calories when they chose protein only', async () => {
    profileStore.set({ ...profile, calorieView: 'protein_only' });
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    expect(screen.getByTestId('flip-facts').props.children).toBe('6g fiber');
    await fireEvent.press(screen.getByTestId('flip-make'));
    expect(text()).not.toMatch(/\d cal/);
    expect(text()).toContain('42g protein');
  });

  it('shows only flips that suit how the user eats, and says so', async () => {
    profileStore.set({ ...profile, diet: 'vegetarian' });
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    expect(showing()).toBe('flip-side-2');
    // Only one suits: nothing to turn to.
    expect(screen.queryByTestId(/^swap-card-/)).toBeNull();
    expect(screen.queryByTestId('flip-again')).toBeNull();
    expect(text()).toContain('1 flip, same hit');
    expect(screen.getByTestId('flip-tailored')).toBeTruthy();
  });

  it('asks the AI when none of a craving\'s flips suit the eating style', async () => {
    (requestSwap as jest.Mock).mockResolvedValue(swapOk);
    profileStore.set({ ...profile, avoid: ['gluten'] });
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    await wait(0);
    expect(requestSwap).toHaveBeenCalledWith('pizza');
  });

  it('opens the recipe instantly and logs the flip after saving the flip itself', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    await fireEvent.press(screen.getByTestId('flip-make'));
    expect(requestRecipe).not.toHaveBeenCalled();
    expect(text()).toContain('Ingredients');
    expect(text()).toContain('2 tbsp pesto');
    expect(screen.getByTestId('flip-facts').props.children).toBe('42g protein, 480 cal, 6g fiber, 3 steps');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    await fireEvent.press(screen.getByTestId('log-swap'));
    const kinds = outbox.ops().map((op) => op.kind);
    expect(kinds).toEqual(['swap_insert', 'meal_insert']);
    const saved = outbox.ops()[0];
    if (saved.kind !== 'swap_insert') throw new Error('expected the flip first');
    expect(saved.swap.options).toHaveLength(3);
    expect(saved.swap.recipes['0'].ingredients).toContain('2 tbsp pesto');
    expect(loggedMeals()).toEqual([
      expect.objectContaining({
        foodName: 'Chicken pesto flatbread pizza',
        caloriesPerServing: 480,
        proteinGPerServing: 42,
        source: 'swap',
        swapId: saved.swap.id,
        swapOption: 0,
        countsAsSwap: true,
      }),
    ]);
    expect(track).toHaveBeenCalledWith('swap_made');
    expect(screen.getByTestId('flip-done')).toBeTruthy();
    expect(text()).toContain('Craving flipped!');
    expect(text()).toContain('+25 XP');
    expect(text()).toContain('+18g protein vs the original');
  });

  it('logs the original under its own name without saving a flip', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-burger'));
    await fireEvent.press(screen.getByTestId('log-original'));
    expect(outbox.ops().map((op) => op.kind)).toEqual(['meal_insert']);
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Cheeseburger', caloriesPerServing: 650, swapId: null, swapOption: null, countsAsSwap: false })]);
    expect(router.back).toHaveBeenCalled();
  });

  it('flips a typed craving it knows, and offers AI ideas for the exact words', async () => {
    (requestSwap as jest.Mock).mockResolvedValue(swapOk);
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'Dominos pepperoni pizza');
    await fireEvent.press(screen.getByTestId('swap-button'));
    expect(requestSwap).not.toHaveBeenCalled();
    expect(showing()).toBe('flip-side-0');
    await fireEvent.press(screen.getByTestId('ai-more'));
    await wait(0);
    expect(requestSwap).toHaveBeenCalledWith('Dominos pepperoni pizza');
    expect(text()).toContain('Mango coconut protein rice pudding');
  });

  it('stays on the payoff until they are ready, and can go straight to another craving', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-cookies'));
    await make(1);
    jest.useFakeTimers();
    await fireEvent.press(screen.getByTestId('log-swap'));
    await act(async () => jest.advanceTimersByTimeAsync(20_000));
    expect(router.back).not.toHaveBeenCalled();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('flip-another'));
    expect(screen.getByTestId('craving-tile-pizza')).toBeTruthy();
  });

  it('goes home from the payoff on a tap, and Home plays the log', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-fries'));
    await make(0);
    await fireEvent.press(screen.getByTestId('log-swap'));
    expect(lastLogStore.get()).not.toBeNull();
    await fireEvent.press(screen.getByTestId('flip-home'));
    expect(router.back).toHaveBeenCalled();
  });

  it('starts over from the flips', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-donut'));
    await fireEvent.press(screen.getByTestId('another-craving'));
    expect(screen.getByTestId('craving-tile-pizza')).toBeTruthy();
    expect(screen.getByTestId('craving-input').props.value).toBe('');
  });
});

describe('Craving Flip: cooking a flip in Chef mode (Stage 15)', () => {
  it('opens Chef mode on the flip, and cooking it through logs the flip with its payoff', async () => {
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    await make(0);
    expect(text()).toContain('3 steps');
    await fireEvent.press(screen.getByTestId('flip-cook'));
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get();
    expect(session?.recipe).toEqual(expect.objectContaining({ name: 'Chicken pesto flatbread pizza', emoji: '🍕', proteinG: 42 }));
    expect(session?.recipe.ingredients).toContain('2 tbsp pesto');
    expect(session?.art).toBe('pizza');
    expect(loggedMeals()).toHaveLength(0);
    await act(async () => session?.onMade());
    expect(outbox.ops().map((op) => op.kind)).toEqual(['swap_insert', 'meal_insert']);
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Chicken pesto flatbread pizza', swapOption: 0, countsAsSwap: true })]);
    expect(screen.getByTestId('flip-done')).toBeTruthy();
  });
});

describe('Craving Flip: the flip collection (Stage 13)', () => {
  const withCollected = (flipsCollected: { key: string; option: number }[]) =>
    homeDataStore.set({ server: { ...emptyServerSnapshot(new Date().toISOString()), flipsCollected }, status: 'ready', loads: 1 });
  const label = (key: string) => screen.getByTestId(`craving-tile-${key}`).props.accessibilityLabel as string;

  it('shows each craving\'s flips made, mastered cravings, and the whole collection', async () => {
    withCollected([{ key: 'pizza', option: 0 }, { key: 'pizza', option: 1 }, { key: 'pizza', option: 2 }, { key: 'burger', option: 1 }]);
    await render(<SwapScreen />);
    expect(label('pizza')).toBe('Pizza, mastered');
    expect(screen.getByTestId('craving-mastered-pizza')).toBeTruthy();
    expect(label('burger')).toBe('Burger, 1 of 3 flips made');
    expect(label('fries')).toBe('Fries, 0 of 3 flips made');
    expect(screen.queryByTestId('craving-mastered-burger')).toBeNull();
    expect(text()).toContain(`4 of ${CRAVINGS.length * 3} flips collected`);
    expect(CRAVINGS.length * 3).toBe(60);
  });

  it('starts with a flip not made yet, and marks the made ones; AI flips have no marks', async () => {
    withCollected([{ key: 'pizza', option: 0 }]);
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    expect(showing()).toBe('flip-side-1');
    expect(screen.queryByTestId('flip-side-1-made')).toBeNull();
    expect(screen.getByTestId('swap-card-0').props.accessibilityLabel).toBe('Chicken pesto flatbread pizza. Made');
    expect(screen.getByTestId('swap-card-1').props.accessibilityLabel).toMatch(/\. New$/);
    await fireEvent.press(screen.getByTestId('swap-card-0'));
    expect(screen.getByTestId('flip-side-0-made')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('another-craving'));
    (requestSwap as jest.Mock).mockResolvedValue(swapOk);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'mango sticky rice');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(screen.queryByTestId('flip-side-0-made')).toBeNull();
    expect(screen.getByTestId('swap-card-0').props.accessibilityLabel).toBe('Mango coconut protein rice pudding');
  });

  it('celebrates a new flip collected, and saves which craving it was', async () => {
    withCollected([{ key: 'burger', option: 1 }]);
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-burger'));
    await make(0);
    await fireEvent.press(screen.getByTestId('log-swap'));
    expect(text()).toContain('New flip collected! 2 of 3 burger flips');
    expect(screen.getByTestId('flip-coin-0').props.accessibilityLabel).toMatch(/\. Made$/);
    expect(screen.getByTestId('flip-coin-2').props.accessibilityLabel).toMatch(/\. New$/);
    expect(screen.getByTestId('flip-next').props.children).toMatch(/^Next to try: /);
    expect(screen.queryByTestId('flip-number')).toBeNull(); // the collection says it
    const saved = outbox.ops()[0];
    expect(saved.kind === 'swap_insert' && saved.swap.key).toBe('burger');
  });

  it('says so when a flip was made before', async () => {
    withCollected([{ key: 'burger', option: 1 }]);
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-burger'));
    await make(1);
    await fireEvent.press(screen.getByTestId('log-swap'));
    expect(text()).toContain('Made again. 1 of 3 burger flips collected');
  });

  it('masters a craving with its last flip, and the tile remembers it right away', async () => {
    withCollected([{ key: 'pizza', option: 0 }, { key: 'pizza', option: 1 }]);
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-pizza'));
    await make(2);
    await fireEvent.press(screen.getByTestId('log-swap'));
    expect(screen.getByTestId('flip-mastered')).toBeTruthy();
    expect(text()).toContain('Pizza mastered!');
    expect(screen.queryByTestId('flip-next')).toBeNull();
  });

  it('counts a flip logged on this phone before the server has it', async () => {
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
    await render(<SwapScreen />);
    await fireEvent.press(screen.getByTestId('craving-tile-chips'));
    await make(1);
    await fireEvent.press(screen.getByTestId('log-swap'));
    await fireEvent.press(screen.getByTestId('flip-home'));
    await screen.rerender(<SwapScreen key="again" />);
    expect(label('chips')).toBe('Chips, 1 of 3 flips made');
    expect(text()).toContain(`1 of ${CRAVINGS.length * 3} flips collected`);
  });
});

describe('Craving Flip: AI flips', () => {
  it('shows the flips with what stays the same and their numbers, and loads no recipe until asked', async () => {
    await aiCards();
    expect(requestSwap).toHaveBeenCalledWith('Mango sticky rice');
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`swap-card-${i}`)).toBeTruthy();
    expect(text()).toContain('Mango coconut protein rice pudding');
    expect(text()).toContain('Same coconut mango');
    expect(text()).toContain('36g | protein, up from 6g');
    expect(screen.queryByTestId('ai-more')).toBeNull();
    expect(requestRecipe).not.toHaveBeenCalled();
  });

  it('rocks the craving while the AI thinks, then turns to the answer', async () => {
    await setReduceMotion(false);
    let answer: (value: typeof swapOk) => void = () => {};
    (requestSwap as jest.Mock).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    jest.useFakeTimers();
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'mango sticky rice');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await act(async () => jest.advanceTimersByTimeAsync(5000));
    expect(screen.getByTestId('flip-shuffle')).toBeTruthy();
    expect(text()).not.toContain('Mango sticky rice, '); // no numbers it doesn't have yet
    await act(async () => answer(swapOk));
    await act(async () => jest.advanceTimersByTimeAsync(1));
    await act(async () => jest.advanceTimersByTimeAsync(duration.flipHalf));
    expect(showing()).toBe('flip-side-0');
  });

  it('opens a recipe as steps and logs the flip in one tap', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot(new Date().toISOString()), swapCountBefore: 4 }, status: 'ready', loads: 1 });
    (requestRecipe as jest.Mock).mockResolvedValue({ status: 'ok', recipe });
    await aiCards();
    await make(0);
    await wait(0);
    expect(requestRecipe).toHaveBeenCalledWith(SWAP_ID, 0);
    expect(text()).toContain('Ingredients');
    expect(text()).toContain('1 scoop vanilla protein');
    expect(text()).toContain('Warm the rice with the coconut milk.');
    expect(screen.getByTestId('flip-cook')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(loggedMeals()).toHaveLength(0);

    await fireEvent.press(screen.getByTestId('log-swap'));
    expect(outbox.ops().map((op) => op.kind)).toEqual(['meal_insert']); // an AI flip is already saved
    expect(loggedMeals()).toEqual([
      expect.objectContaining({
        foodName: 'Mango coconut protein rice pudding',
        portion: '1 bowl',
        caloriesPerServing: 420,
        proteinGPerServing: 36,
        source: 'swap',
        swapId: SWAP_ID,
        swapOption: 0,
        countsAsSwap: true,
        isEstimate: true,
      }),
    ]);
    expect(track).toHaveBeenCalledWith('swap_made');
    expect(text()).toContain('Craving flipped!');
    expect(screen.getByTestId('flip-number').props.children).toBe('Flip number 5'); // no collection to say it
    expect(lastLogStore.get()).not.toBeNull(); // Home plays the log reaction and ticks the counter
  });

  it('can still log the flip when the recipe fails, and retries the recipe', async () => {
    (requestRecipe as jest.Mock).mockResolvedValueOnce({ status: 'fallback' }).mockResolvedValueOnce({ status: 'ok', recipe });
    await aiCards();
    await make(2);
    await wait(0);
    expect(text()).toContain("Couldn't load the recipe.");
    expect(screen.getByTestId('log-swap')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('recipe-retry'));
    await wait(0);
    expect(requestRecipe).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('flip-recipe')).toBeTruthy();
  });

  it('logs the original as typed from a text link, which is not a flip made', async () => {
    await aiCards();
    const link = screen.getByTestId('log-original');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1); // "Make this": this one is a text link
    await fireEvent.press(link);
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Mango sticky rice', portion: '1 plate', caloriesPerServing: 520, swapId: SWAP_ID, swapOption: null, countsAsSwap: false }),
    ]);
    expect(track).not.toHaveBeenCalledWith('swap_made');
    expect(router.back).toHaveBeenCalled();
  });

  it('offers the closest built-in cravings when no flips come back, and a clean start', async () => {
    (requestSwap as jest.Mock).mockResolvedValue({ status: 'fallback' });
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'mango sticky rice');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(screen.getByTestId('swap-fallback').props.children).toBe('Couldn\'t flip "mango sticky rice" just now.');
    // Near a sweet craving: sweet ones, ready at once.
    for (const key of ['chocolate', 'cookies', 'ice-cream']) expect(screen.getByTestId(`craving-near-${key}`)).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('try-another'));
    expect(screen.getByTestId('craving-input').props.value).toBe('');
    expect(screen.queryByTestId('try-another')).toBeNull();
  });

  it('shows the daily AI limit', async () => {
    (requestSwap as jest.Mock).mockResolvedValue({ status: 'limit', scope: 'user_daily' });
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'mango sticky rice');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(screen.getByTestId('swap-limit').props.children).toBe("That's today's AI.");
    await fireEvent.press(screen.getByTestId('craving-near-chocolate'));
    expect(showing()).toBe('flip-side-0');
  });

  it('offers a guest who used their 3 AI actions a way to sign up, while built-in flips still work', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    (requestSwap as jest.Mock).mockResolvedValue({ status: 'limit', scope: 'guest_lifetime' });
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'mango sticky rice');
    await fireEvent.press(screen.getByTestId('swap-button'));
    await wait(0);
    expect(screen.getByTestId('swap-limit').props.children).toBe('Sign up free to flip anything you type.');
    await fireEvent.press(screen.getByTestId('craving-tile-chips'));
    expect(screen.getByTestId('swap-card-0')).toBeTruthy();
  });

  it('drops a late AI answer once the user has gone back', async () => {
    let answer: (value: typeof swapOk) => void = () => {};
    (requestSwap as jest.Mock).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await render(<SwapScreen />);
    await fireEvent.changeText(screen.getByTestId('craving-input'), 'mango sticky rice');
    await fireEvent.press(screen.getByTestId('swap-button'));
    expect(screen.getByTestId('flip-shuffle')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('another-craving'));
    await act(async () => answer(swapOk));
    expect(screen.queryByTestId('swap-card-0')).toBeNull();
    expect(screen.getByTestId('craving-tile-pizza')).toBeTruthy();
  });

  it('drops a late recipe once the user has gone back to the flips', async () => {
    let answer: (value: { status: 'ok'; recipe: typeof recipe }) => void = () => {};
    (requestRecipe as jest.Mock).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await aiCards();
    await make(0);
    expect(text()).toContain('Getting the recipe');
    expect(isDisabled(screen.getByTestId('flip-cook'))).toBe(true);
    await fireEvent.press(screen.getByTestId('screen-leave'));
    await act(async () => answer({ status: 'ok', recipe }));
    expect(screen.getByTestId('swap-card-1')).toBeTruthy();
    expect(screen.queryByTestId('log-swap')).toBeNull();
  });

  it('never uses the banned words', async () => {
    (requestRecipe as jest.Mock).mockResolvedValue({ status: 'ok', recipe });
    await aiCards();
    const seen = [text()];
    await make(1);
    await wait(0);
    seen.push(text());
    expect(seen.join(' ')).not.toMatch(/\b(left|remaining|budget|goal)\b/i);
  });
});
