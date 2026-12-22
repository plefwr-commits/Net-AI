import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearLearning, currentTasteHints, learnStore } from '@/learn/taste.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { LearnedScreen , insightsFor } from '@/screens/learned/LearnedScreen.tsx';
import { NoticedCard } from '@/screens/home/NoticedCard.tsx';

import { meal, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function seed(count: number) {
  const meals = Array.from({ length: count }, (_, i) =>
    meal({ foodName: i % 2 ? 'Chicken burrito bowl' : 'Greek yogurt parfait', proteinGPerServing: 35, proteinGAtLog: 35, loggedAt: `2026-11-${String(10 + Math.floor(i / 2)).padStart(2, '0')}T${i % 2 ? '19' : '14'}:00:00.000Z` }),
  );
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T18:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: meals }, status: 'ready', loads: 1 });
}

beforeEach(async () => {
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await clearLearning('user-1', { erase: true });
});

afterEach(() => {
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe("What I've learned (Stage 21)", () => {
  it('asks for a few more meals before it learns anything', async () => {
    seed(3);
    await render(<LearnedScreen />);
    await flush();
    expect(screen.getByTestId('learned-meter').props.accessibilityLabel).toBe('How well I know you: 5%');
    expect(text()).toContain('Log 2 more meals and I start learning what you love.');
    expect(screen.queryByTestId('learned-protein')).toBeNull();
  });

  it('shows what it noticed, marks new ones, and remembers they were seen', async () => {
    // The first look has nothing to compare with, so nothing says New.
    seed(20);
    const first = await render(<LearnedScreen />);
    await flush();
    expect(text()).not.toContain('| New |');
    const known = [...learnStore.get().seen].slice(0, -1);
    await first.unmount();
    learnStore.set((prev) => ({ ...prev, seen: new Set(known) }));
    await render(<LearnedScreen />);
    await flush();
    expect(screen.getByTestId('learned-meter').props.accessibilityLabel).toBe('How well I know you: 33%');
    expect(text()).toContain('You keep coming back to chicken and Greek yogurt.');
    expect(text()).toContain('You love bowls and Mexican food.');
    expect(text()).toContain('Chicken burrito bowl, 10 times');
    expect(text()).toContain('| New |');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(learnStore.get().seen.has('protein:chicken')).toBe(true);
  });

  it('sends learned keys with suggestions until learning is turned off', async () => {
    seed(20);
    await render(<LearnedScreen />);
    await flush();
    expect(currentTasteHints()).toEqual({ proteins: ['chicken', 'greek_yogurt'], styles: ['bowls', 'mexican'], move: null, moveMinutes: null });
    await fireEvent.press(screen.getByTestId('learned-switch'));
    await flush();
    expect(currentTasteHints()).toBeNull();
    expect(screen.getByTestId('learned-off')).toBeTruthy();
  });

  it("says what it noticed on Home's card", async () => {
    seed(20);
    await render(<LearnedScreen />);
    const first = insightsFor({
      meals: 20, known: 0.33, proteins: [{ key: 'chicken', count: 10 }], styles: [], favorites: [], firstMealAt: null, lastMealAt: null, proteinPeak: null, move: null, topCooked: null,
    })[0];
    await render(<NoticedCard insight={first} />);
    expect(screen.getByTestId('noticed-text').props.children).toBe('You keep coming back to chicken.');
    expect(text()).toContain('I noticed something');
  });
});
