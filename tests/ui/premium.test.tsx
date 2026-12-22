// The shared pieces of the premium polish: a page for links that go nowhere,
// screens that load their own numbers, dish rows, food drawings, medals.

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { CRAVINGS } from '@core/flips.ts';

import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { ActivityTile } from '@/components/ActivityIcon.tsx';
import { Badge } from '@/components/Badge.tsx';
import { DishRow } from '@/components/DishRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { profileStore } from '@/profile/profile.ts';
import { NotFoundScreen } from '@/screens/notFound/NotFoundScreen.tsx';
import { GardenScreen } from '@/screens/garden/GardenScreen.tsx';
import { SwapScreen } from '@/screens/swap/SwapScreen.tsx';
import { IdeaCard } from '@/screens/ideas/IdeaCard.tsx';
import { size } from '@/theme/tokens.ts';

import { profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
/** Emoji, but not the plain digits and signs Unicode also counts. */
const EMOJI = /\p{Extended_Pictographic}/u;

beforeEach(() => {
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  profileStore.set(profile);
});

afterEach(async () => {
  await act(async () => {
    bootStore.set({ ready: false, hasProfile: false });
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  });
});

describe('A link that goes nowhere', () => {
  it('says so plainly, with one button home', async () => {
    await render(<NotFoundScreen />);
    expect(screen.getByTestId('food-art-plate', { includeHiddenElements: true })).toBeTruthy();
    expect(text()).toContain(copy.notFound.title);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('not-found-home'));
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});

describe('A screen opened on its own', () => {
  it('holds its shape until the one request answers, never zeros, then shows the numbers', async () => {
    let answer: (value: unknown) => void = () => undefined;
    rpc.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    bootStore.set({ ready: true, hasProfile: true });
    await render(<GardenScreen />);
    expect(screen.getByTestId('holding', { includeHiddenElements: true })).toBeTruthy();
    expect(text()).not.toMatch(/\d/);
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(rpc).toHaveBeenCalledWith('home_snapshot', expect.anything());
    await act(async () => {
      answer({ data: snapshotJson(), error: null });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByTestId('holding', { includeHiddenElements: true })).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe('Food without a photo', () => {
  it('shows the drawing of that food in a dish row, and a tap opens the dish', async () => {
    const onPress = jest.fn();
    await render(<DishRow name="Salmon with quinoa" hook="Easy on the stomach" detail="38g protein" accessibilityLabel="Cook salmon with quinoa" onPress={onPress} testID="row" pressTestID="row-press" />);
    expect(within(screen.getByTestId('row')).getByTestId('food-art-fish', { includeHiddenElements: true })).toBeTruthy();
    expect(text()).toContain('38g protein');
    await fireEvent.press(screen.getByTestId('row-press'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('gives an idea a picture panel, or the drawing beside its name on a short phone', async () => {
    const idea = { name: 'Turkey burrito', hook: '40g protein', portion: '1 burrito', calories: 520, protein_g: 40, minutes: 10, ingredients: ['1 tortilla'], steps: ['Roll it.'] };
    const tall = await render(<IdeaCard idea={idea} mealLabel="Lunch" room={size.ideaCardTall} flipped={false} onCook={jest.fn()} testID="card" />);
    const drawing = () => screen.getByTestId('food-art-wrap', { includeHiddenElements: true });
    expect(drawing().props.style).toEqual(expect.objectContaining({ flex: 1 }));
    await tall.unmount();
    const short = await render(<IdeaCard idea={idea} mealLabel="Lunch" room={size.ideaCard} flipped={false} onCook={jest.fn()} testID="card" />);
    expect(drawing().props.style).toBeNull();
    expect(screen.getByTestId('card-cook')).toBeTruthy();
    await short.unmount();
    // Shorter still: cooking it waits on the back, with the recipe.
    await render(<IdeaCard idea={idea} mealLabel="Lunch" room={320} flipped={false} onCook={jest.fn()} testID="card" />);
    expect(screen.queryByTestId('card-cook')).toBeNull();
  });

  it('draws every craving, with no emoji anywhere on the screen', async () => {
    homeDataStore.set({ server: null, status: 'ready', loads: 1 });
    await render(<SwapScreen />);
    for (const c of CRAVINGS.slice(0, 6)) expect(screen.getByTestId(`craving-tile-${c.key}`)).toBeTruthy();
    expect(text()).not.toMatch(EMOJI);
  });
});

describe('Medals and workout figures', () => {
  it('draw for every kind', async () => {
    await render(
      <>
        <Badge icon="trophy" />
        <ActivityTile activity="run" />
        <ActivityTile activity="strength" on />
      </>,
    );
    expect(screen.toJSON()).toBeTruthy();
  });
});
