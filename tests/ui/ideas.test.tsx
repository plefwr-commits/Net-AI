import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { RECIPES } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { deckStore } from '@/ideas/deck.ts';
import { resetHouseTurns } from '@/ideas/house.ts';
import { requestMealIdeas } from '@/ideas/ideasApi.ts';
import { lastLogStore } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { IdeasScreen } from '@/screens/ideas/IdeasScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/ideas/ideasApi.ts', () => ({ requestMealIdeas: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const loggedMeals = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

const idea = (name: string, protein = 40) => ({
  name,
  hook: `${protein}g protein, ready in 15 minutes`,
  portion: '1 bowl',
  calories: 450,
  protein_g: protein,
  minutes: 15,
  ingredients: ['150 g chicken', '1 cup rice'],
  steps: ['Cook the rice.', 'Sear the chicken and serve.'],
});
const ideas = ['Chicken rice bowl', 'Tuna melt', 'Tofu stir fry', 'Egg fried rice', 'Turkey wrap'].map((n) => idea(n));

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function dealt() {
  (requestMealIdeas as jest.Mock).mockResolvedValue({ status: 'ok', ideas, atMax: false });
  await render(<IdeasScreen />);
  await fireEvent.press(screen.getByTestId('deal-ideas'));
  await flush();
}

beforeEach(async () => {
  jest.clearAllMocks();
  // 12pm in Chicago: lunch.
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  deckStore.set({ kind: 'pick' });
  resetHouseTurns();
  lastLogStore.set(null);
  await cacheProfile(profile);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Meal ideas deck', () => {
  it('opens on the meal for the time of day, with one amber button and no banned words', async () => {
    await render(<IdeasScreen />);
    expect(track).toHaveBeenCalledWith('meal_ideas_opened');
    expect(screen.getByTestId('idea-meal-lunch').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it("deals for the meal picked, sending today's numbers and workout bonus", async () => {
    homeDataStore.set({
      server: {
        serverTime: '2026-11-30T17:00:00.000Z',
        recentFrom: '2026-10-26T18:00:00.000Z',
        days: [],
        recentMeals: [meal({ caloriesPerServing: 400, proteinGPerServing: 30, proteinGAtLog: 30 })],
        swapCountBefore: 0,
        milestones: [],
        momentsSeen: [],
        freezes: [],
        coachShown: [],
        recentWorkouts: [workout()],
      },
      status: 'ready',
      loads: 1,
    });
    (requestMealIdeas as jest.Mock).mockResolvedValue({ status: 'ok', ideas, atMax: false });
    await render(<IdeasScreen />);
    await fireEvent.press(screen.getByTestId('idea-meal-dinner'));
    await fireEvent.press(screen.getByTestId('deal-ideas'));
    await flush();
    expect(requestMealIdeas).toHaveBeenCalledWith({ meal: 'dinner', kcal: 400, proteinG: 30, workoutBonusKcal: 160 });
    expect(track).toHaveBeenCalledWith('meal_ideas_dealt', { meal: 'dinner', count: 5 });
  });

  it('shows one card at a time: the hook leads with protein, and a tap turns it over to the recipe', async () => {
    await dealt();
    expect(screen.getByTestId('idea-counter').props.children).toBe('1 of 5');
    expect(text()).toContain('Chicken rice bowl');
    expect(text()).toContain('40g protein, ready in 15 minutes');
    expect(text()).toContain('40g protein | 450 cal');
    await fireEvent.press(screen.getByTestId('idea-card'));
    expect(screen.getByTestId('idea-card-recipe')).toBeTruthy();
    expect(text()).toContain('1. Cook the rice.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('skips through the deck to the end, then offers to deal again', async () => {
    await dealt();
    await fireEvent.press(screen.getByTestId('idea-skip'));
    expect(screen.getByTestId('idea-counter').props.children).toBe('2 of 5');
    expect(text()).toContain('Tuna melt');
    for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('idea-skip'));
    expect(text()).toContain("That's the deck.");
    expect(screen.getByTestId('deal-ideas')).toBeTruthy();
    expect(loggedMeals()).toEqual([]);
  });

  it('logs the idea in one tap as an estimate from the deck, and goes home for the reaction', async () => {
    await dealt();
    await fireEvent.press(screen.getByTestId('idea-skip'));
    await fireEvent.press(screen.getByTestId('idea-log'));
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Tuna melt', portion: '1 bowl', caloriesPerServing: 450, proteinGPerServing: 40, source: 'idea', isEstimate: true }),
    ]);
    expect(track).toHaveBeenCalledWith('meal_idea_logged', { meal: 'lunch', position: 2 });
    expect(track).toHaveBeenCalledWith('meal_logged', { source: 'idea' });
    expect(lastLogStore.get()).not.toBeNull();
    expect(router.navigate).toHaveBeenCalledWith('/home');
  });

  it('cooks an idea in Chef mode from the card, front or back, and cooking it through logs it (Stage 15)', async () => {
    await dealt();
    expect(text()).toContain('Cook it step by step');
    expect(text()).toContain('2 steps');
    await fireEvent.press(screen.getByTestId('idea-card'));
    expect(screen.getByTestId('idea-card-cook-back')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('idea-card-cook-back'));
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get();
    expect(session?.recipe).toEqual(expect.objectContaining({ name: 'Chicken rice bowl', proteinG: 40, minutes: 15, steps: ['Cook the rice.', 'Sear the chicken and serve.'] }));
    expect(session?.homeAfter).toBe(true);
    expect(loggedMeals()).toHaveLength(0);
    await act(async () => session?.onMade());
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Chicken rice bowl', source: 'idea' })]);
    expect(track).toHaveBeenCalledWith('meal_idea_logged', { meal: 'lunch', position: 1, cooked: true });
    expect(deckStore.get().kind).toBe('pick');
  });

  it('says so at the max', async () => {
    (requestMealIdeas as jest.Mock).mockResolvedValue({ status: 'ok', ideas, atMax: true });
    await render(<IdeasScreen />);
    await fireEvent.press(screen.getByTestId('deal-ideas'));
    await flush();
    expect(screen.getByTestId('ideas-at-max')).toBeTruthy();
  });

  it("deals the app's own recipes when the AI can't answer, says so, and different ones next time", async () => {
    (requestMealIdeas as jest.Mock).mockResolvedValue({ status: 'fallback' });
    await render(<IdeasScreen />);
    await fireEvent.press(screen.getByTestId('deal-ideas'));
    await flush();
    expect(screen.getByTestId('idea-counter').props.children).toBe('1 of 5');
    expect(screen.getByTestId('ideas-house-line').props.children).toBe("From Net AI's own recipes, picked for your day.");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    const deckOf = () => {
      const s = deckStore.get();
      return s.kind === 'deck' ? s.ideas : [];
    };
    const first = deckOf();
    // Real dishes from the collection, for lunch, inside the day's calories.
    expect(first.every((d) => RECIPES.some((r) => r.name === d.name && r.meal === 'lunch' && r.calories <= 1615))).toBe(true);
    await act(async () => deckStore.set({ kind: 'done', meal: 'lunch' }));
    await fireEvent.press(screen.getByTestId('deal-ideas'));
    await flush();
    const names = first.map((d) => d.name);
    expect(deckOf().filter((d) => names.includes(d.name))).toEqual([]);
  });

  it('still deals at the AI limit, with a way to more', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    (requestMealIdeas as jest.Mock).mockResolvedValueOnce({ status: 'limit', scope: 'guest_lifetime' });
    await render(<IdeasScreen />);
    await fireEvent.press(screen.getByTestId('deal-ideas'));
    await flush();
    expect(screen.getByTestId('idea-card')).toBeTruthy();
    expect(screen.getByTestId('ideas-house-line').props.children).toBe("These are Net AI's own recipes. Sign up free for ideas from AI too.");
    await fireEvent.press(screen.getByTestId('ideas-sign-up'));
    expect(router.push).toHaveBeenCalledWith('/sign-in');

    await act(async () => deckStore.set({ kind: 'pick' }));
    (requestMealIdeas as jest.Mock).mockResolvedValueOnce({ status: 'limit', scope: 'free_daily' });
    await fireEvent.press(screen.getByTestId('deal-ideas'));
    await flush();
    await fireEvent.press(screen.getByTestId('plus-limit-ideas'));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/plus', params: { from: 'limit-ideas' } });
  });
});
