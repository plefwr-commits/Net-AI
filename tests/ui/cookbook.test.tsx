import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { type CookbookRecipe, emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { CookbookScreen } from '@/screens/cook/CookbookScreen.tsx';

import { snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const ops = <K extends string>(kind: K) => outbox.ops().filter((op) => op.kind === kind);

const recipe = (name: string, proteinG = 38): CookbookRecipe => ({
  name,
  emoji: null,
  proteinG,
  calories: 520,
  minutes: 20,
  ingredients: ['2 flatbreads', '150 g chicken'],
  steps: ['Heat the oven.', 'Build it.', 'Bake 8 min.'],
});

function seed() {
  const cook = (id: string, slug: string, cookedAt: string) => ({ id, slug, cookedAt });
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-02T18:00:00.000Z'),
      cookbook: [
        { slug: 'greek-yogurt-bowl', recipe: recipe('Greek yogurt bowl', 30), saved: true, updatedAt: '2026-12-01T08:00:00.000Z' },
        { slug: 'chicken-pesto-flatbread', recipe: recipe('Chicken pesto flatbread'), saved: false, updatedAt: '2026-11-20T08:00:00.000Z' },
      ],
      cookbookCooks: [
        cook('k1', 'chicken-pesto-flatbread', '2026-11-20T19:00:00.000Z'),
        cook('k2', 'chicken-pesto-flatbread', '2026-11-25T19:00:00.000Z'),
        cook('k3', 'chicken-pesto-flatbread', '2026-11-28T19:00:00.000Z'),
      ],
    },
    status: 'ready',
    loads: 1,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  chefSessionStore.set(null);
});

describe('Your cookbook (Stage 17)', () => {
  it('starts empty, with one way to find something to cook', async () => {
    homeDataStore.set({ server: emptyServerSnapshot('2026-12-02T18:00:00.000Z'), status: 'ready', loads: 1 });
    await render(<CookbookScreen />);
    expect(rpc).not.toHaveBeenCalled();
    expect(text()).toContain('Your cookbook');
    expect(screen.getByTestId('cookbook-empty')).toBeTruthy();
    expect(screen.queryByTestId('cookbook-filter')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('cookbook-find'));
    expect(router.push).toHaveBeenCalledWith('/ideas');
  });

  it('shows every dish saved or cooked, newest first, with how many times', async () => {
    seed();
    await render(<CookbookScreen />);
    expect(text()).toContain('2 dishes, cooked 3 times');
    expect(screen.getByTestId('cookbook-chicken-pesto-flatbread-cooks').props.children).toBe('Cooked 3 times');
    expect(screen.getByTestId('cookbook-greek-yogurt-bowl-cooks').props.children).toBe('Not cooked yet');
    expect(within(screen.getByTestId('cookbook-greek-yogurt-bowl-cook')).getByText('Cook it step by step')).toBeTruthy(); // never cooked: not "again"
    expect(within(screen.getByTestId('cookbook-chicken-pesto-flatbread-cook')).getByText('Cook it again')).toBeTruthy();
    const order = text().indexOf('Greek yogurt bowl') < text().indexOf('Chicken pesto flatbread');
    expect(order).toBe(true); // saved Dec 1 beats cooked Nov 28
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(text()).not.toMatch(/kcal|calories/i);
  });

  it('filters to saved and most cooked', async () => {
    seed();
    await render(<CookbookScreen />);
    await fireEvent.press(screen.getByText('Most cooked'));
    expect(text().indexOf('Chicken pesto flatbread')).toBeLessThan(text().indexOf('Greek yogurt bowl'));
    await fireEvent.press(screen.getByText('Saved'));
    expect(screen.queryByTestId('cookbook-chicken-pesto-flatbread')).toBeNull();
    expect(screen.getByTestId('cookbook-greek-yogurt-bowl')).toBeTruthy();
  });

  it('takes a dish out of the saved ones with the heart, and a cooked dish stays', async () => {
    seed();
    await render(<CookbookScreen />);
    await fireEvent.press(screen.getByTestId('cookbook-chicken-pesto-flatbread-heart'));
    expect(ops('cookbook_put')).toEqual([expect.objectContaining({ entry: expect.objectContaining({ slug: 'chicken-pesto-flatbread', saved: true }) })]);
    expect(screen.getByTestId('cookbook-chicken-pesto-flatbread-heart').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await fireEvent.press(screen.getByTestId('cookbook-greek-yogurt-bowl-heart'));
    expect(screen.queryByTestId('cookbook-greek-yogurt-bowl')).toBeNull(); // never cooked, no heart: gone
    expect(screen.getByTestId('cookbook-chicken-pesto-flatbread')).toBeTruthy();
  });

  it('opens Recipe from a link from the top, and credits a grabbed recipe to its creator (Stage 38)', async () => {
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot('2026-12-02T18:00:00.000Z'),
        cookbook: [
          {
            slug: 'crispy-chicken-tacos',
            recipe: { ...recipe('Crispy chicken tacos', 31), servings: 4, source: { site: 'tiktok', url: 'https://www.tiktok.com/@chefmaya/video/7301', author: 'Chef Maya' } },
            saved: true,
            updatedAt: '2026-12-01T08:00:00.000Z',
          },
        ],
      },
      status: 'ready',
      loads: 1,
    });
    await render(<CookbookScreen />);
    expect(within(screen.getByTestId('cookbook-grab')).getByText('Recipe from a link')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cookbook-grab'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/grab', params: { from: 'cookbook' } });
    expect(allText(screen.getByTestId('cookbook-crispy-chicken-tacos-source'))).toContain('From Chef Maya on TikTok');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await fireEvent.press(screen.getByTestId('cookbook-crispy-chicken-tacos-source'));
    expect(openURL).toHaveBeenCalledWith('https://www.tiktok.com/@chefmaya/video/7301');
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
  });

  it('cooks a dish again in Chef mode, and cooking it through logs it', async () => {
    seed();
    await render(<CookbookScreen />);
    await fireEvent.press(screen.getByTestId('cookbook-chicken-pesto-flatbread-cook'));
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get();
    expect(session?.recipe).toEqual(expect.objectContaining({ name: 'Chicken pesto flatbread', proteinG: 38, steps: recipe('x').steps }));
    expect(ops('meal_insert')).toHaveLength(0);
    await act(async () => session?.onMade());
    expect(ops('meal_insert')).toEqual([expect.objectContaining({ meal: expect.objectContaining({ foodName: 'Chicken pesto flatbread', source: 'idea', proteinGPerServing: 38 }) })]);
    expect(track).toHaveBeenCalledWith('meal_idea_logged', { from: 'cookbook' });
  });

  it('loads the cookbook itself when opened straight to (a web reload)', async () => {
    const saved = { slug: 'egg-bites', recipe: recipe('Egg bites', 24), saved: true, updated_at: '2026-12-01T08:00:00.000Z' };
    rpc.mockResolvedValue({ data: { ...snapshotJson(), cookbook: [saved], cookbook_cooks: [] }, error: null });
    await act(async () => bootStore.set({ ready: true, hasProfile: true }));
    await render(<CookbookScreen />);
    expect(screen.queryByTestId('cookbook-empty')).toBeNull(); // not "empty" while it loads
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(rpc).toHaveBeenCalledWith('home_snapshot', expect.anything());
    expect(screen.getByTestId('cookbook-egg-bites')).toBeTruthy();
    await act(async () => bootStore.set({ ready: false, hasProfile: false }));
  });

  it("puts a dish's ingredients on the shopping list, once, and links to it (Stage 18)", async () => {
    await clearShoppingList(null, { erase: false });
    seed();
    await render(<CookbookScreen />);
    await fireEvent.press(screen.getByTestId('cookbook-chicken-pesto-flatbread-shop'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(shoppingStore.get().items.map((i) => [i.text, i.aisle, i.dish])).toEqual([
      ['2 flatbreads', 'grains', 'Chicken pesto flatbread'],
      ['150 g chicken', 'protein', 'Chicken pesto flatbread'],
    ]);
    expect(screen.getByTestId('cookbook-chicken-pesto-flatbread-shopped').props.children).toBe('Added 2 to your list');
    expect(screen.queryByTestId('cookbook-chicken-pesto-flatbread-shop')).toBeNull();
    expect(text()).toContain('2 to get');
    await fireEvent.press(screen.getByTestId('cookbook-shopping'));
    expect(router.push).toHaveBeenCalledWith('/shopping');
  });
});
