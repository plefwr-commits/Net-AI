import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { newFirstWeek } from '@core/firstWeek.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearFirstWeek, skipToEverything } from '@/firstWeek/firstWeek.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { clearReportPrefs, setReportPrefs } from '@/report/reportPrefs.ts';
import { resetWaterForTests, waterStore } from '@/health/water.ts';
import { clearCheckins } from '@/checkin/dayCheckin.ts';
import { clearFeelGood } from '@/feelGood/feelGood.ts';
import { clearKind } from '@/kind/kind.ts';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from '@testing-library/react-native';

import { meal, profile, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const BANNED = /\b(left|remaining|budgets?|goals?|obese|overweight|underweight)\b/i;
const text = () => allText(screen.toJSON()).join(' | ');
// Meals at a Chicago hour on a date (UTC-6 in December).
const at = (date: string, hour: number, protein: number) =>
  meal({ proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: new Date(Date.parse(`${date}T00:00:00Z`) + (hour + 6) * 3600_000).toISOString() });

beforeEach(async () => {
  jest.clearAllMocks();
  resetWaterForTests();
  await AsyncStorage.clear();
  await clearReportPrefs('user-1', { erase: true });
  // Wednesday 2026-12-02, noon in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
      recentFrom: '2026-10-28T18:00:00.000Z',
      recentMeals: ['2026-11-29', '2026-11-30', '2026-12-01'].flatMap((d) => [at(d, 8, 30), at(d, 19, 40)]),
      recentWorkouts: [workout({ id: 'w1', date: '2026-11-30', minutes: 40 }), workout({ id: 'w2', date: '2026-12-01', minutes: 30, intensity: 'hard' })],
    },
    status: 'ready',
    loads: 1,
  });
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

async function open(who: Profile) {
  await cacheProfile(who);
  await render(<HealthScreen />);
}

describe('Health hub', () => {
  it("is theirs: their name, their numbers, and what matters most to them first", async () => {
    await open({ ...profile, displayName: 'Sam', focus: 'strength' });
    expect(track).toHaveBeenCalledWith('health_viewed');
    expect(screen.getByTestId('health-title').props.children).toBe("Sam's health");
    // Strength puts protein first.
    const cards = screen.getAllByTestId(/^health-(energy|protein|active|perMeal|rhythm|weight|water)$/).map((c) => c.props.testID);
    expect(cards.slice(0, 2)).toEqual(['health-water', 'health-protein']); // the one to do, then theirs
    expect(cards).toHaveLength(7);
    // 70 g a day on 3 days at 70 kg = 1.0 g/kg (0.45 g per lb) against 1.6 for Lose, in their own units.
    expect(screen.getByTestId('health-protein-value').props.children).toBe('0.45 g/lb');
    expect(screen.getByTestId('health-protein-status').props.children).toBe('On the way');
    expect(screen.getByTestId('health-active-value').props.children).toBe('100 of 150 min'); // 40 + 30 hard x2
    expect(screen.getByTestId('health-perMeal-value').props.children).toBe('6 of 6');
    await fireEvent.press(screen.getByTestId('health-rhythm'));
    expect(screen.getByTestId('health-rhythm-line').props.children).toBe('You usually eat from 8am to 7pm.');
    expect(screen.getByTestId('health-energy-value').props.children).toBe('1,420 cal at rest');
    expect(screen.getByTestId('health-water-value').props.children).toBe('About 10 cups');
    expect(screen.getByTestId('health-weight-value').props.children).toBe('111 to 149 lb');
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
  });

  it('opens how each one is worked out', async () => {
    await open(profile);
    expect(screen.queryByTestId('health-active-how')).toBeNull();
    await fireEvent.press(screen.getByTestId('health-active'));
    expect(screen.getByTestId('health-active-how')).toBeTruthy();
    expect(text()).toContain('Hard sessions count double');
    expect(track).toHaveBeenCalledWith('health_detail_opened', { metric: 'active' });
  });

  it('leaves out the weight range and says to check with a doctor while pregnant or breastfeeding', async () => {
    await open({ ...profile, goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(screen.queryByTestId('health-weight')).toBeNull();
    expect(screen.getByTestId('health-pregnant').props.children).toBe('Pregnancy and breastfeeding change these numbers. Check them with your doctor.');
    expect(screen.getByTestId('health-title').props.children).toBe('Your health');
  });

  it('says it in kilos to someone who uses kilos', async () => {
    await open({ ...profile, unitPreference: 'metric' });
    expect(screen.getByTestId('health-protein-value').props.children).toBe('1 g/kg');
    await fireEvent.press(screen.getByTestId('health-protein'));
    expect(screen.getByTestId('health-protein-line').props.children).toBe('On days you log, you average 1 g per kg. Your plan aims for 1.6.');
  });

  it('shows a new person where the score starts, with no zero and no dashes', async () => {
    homeDataStore.set({ server: emptyServerSnapshot('2026-12-02T17:00:00.000Z'), status: 'ready', loads: 1 });
    await open(profile);
    expect(screen.getByTestId('health-score-start')).toBeTruthy();
    expect(screen.queryByTestId('health-score')).toBeNull();
    expect(screen.getByTestId('health-protein-status').props.children).toBe('Log to see it');
    expect(screen.queryByTestId('health-protein-value')).toBeNull();
    expect(allText(screen.toJSON())).not.toContain('-');
  });

  it("waits with a new account's score until it has a few days to go on, instead of a low number", async () => {
    await clearFirstWeek('user-1', { erase: true });
    await AsyncStorage.setItem('net-ai/first-week/v1/user-1', JSON.stringify(newFirstWeek('2026-12-01')));
    const { server } = homeDataStore.get();
    homeDataStore.set({ server: { ...server!, recentMeals: [at('2026-12-01', 8, 30)] }, status: 'ready', loads: 1 });
    await open({ ...profile, sex: 'male' });
    await screen.findByTestId('health-score-start');
    expect(screen.queryByTestId('health-score')).toBeNull();
    expect(allText(screen.getByTestId('health-score-start')).join(' ')).toContain("On its way 2 more days with a meal and it's ready.");
    // Hiding the tour doesn't bring it back early.
    await act(async () => skipToEverything('2026-12-02'));
    expect(screen.queryByTestId('health-score')).toBeNull();
    await clearFirstWeek('user-1', { erase: true });
  });

  it('opens on a health score with their quickest win', async () => {
    await open({ ...profile, sex: 'male', focus: 'strength' });
    expect(screen.getByTestId('health-score')).toBeTruthy();
    // Showing up 3/7, protein 1.0/1.6, moving 100/150, spread 6/6.
    expect(screen.getByTestId('health-score-value').props.children).toBe(String(Math.round(100 * (3 / 7 + 1 / 1.6 + 100 / 150 + 1) / 4)));
    expect(screen.getByTestId('health-quickest-win').props.children).toBe('Your quickest win: log something today to keep showing up.');
    await fireEvent.press(screen.getByTestId('health-score'));
    expect(screen.getByTestId('health-score-how').props.children).toContain('How much you eat never counts.');
    expect(screen.getAllByTestId(/^health-part-/).map((b) => b.props.testID)).toEqual(['health-part-showingUp', 'health-part-protein', 'health-part-moving', 'health-part-spread']);
    expect(screen.queryByTestId('health-win-go')).toBeNull();
  });

  describe('for women, the score counts more than protein', () => {
    const bars = () => screen.getAllByTestId(/^health-part-/).map((b) => b.props.accessibilityLabel);
    const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
    beforeEach(async () => {
      await clearFeelGood('user-1', { erase: true });
      await clearKind('user-1', { erase: true });
      await clearCheckins('user-1', { erase: true });
    });

    it('counts rest, iron, calcium and fiber, and the small thing opens where to do it', async () => {
      await AsyncStorage.setItem('net-ai/kind/v1/user-1', JSON.stringify({ days: ['2026-11-30', '2026-12-01', '2026-12-02'].map((date) => ({ date, kind: null, breath: true, note: null })) }));
      await open(profile);
      await settle();
      // Rest 3/5, none of the three, protein 1.0/1.6, moving 100/150, logging 3/5.
      expect(bars()).toEqual(['Rest: 60%', 'Iron, calcium, fiber: 0%', 'Protein: 63%', 'Moving: 67%', 'Showing up: 60%']);
      expect(screen.getByTestId('health-score-value').props.children).toBe(String(Math.round((100 * (3 / 5 + 0 + 70 / 112 + 100 / 150 + 3 / 5)) / 5)));
      expect(screen.getByTestId('health-quickest-win').props.children).toMatch(/^Your quickest win: add .+ to your day, for iron\.$/);
      await fireEvent.press(screen.getByTestId('health-win-go'));
      expect(router.push).toHaveBeenCalledWith('/nutrients');
      await fireEvent.press(screen.getByTestId('health-score'));
      expect(screen.getByTestId('health-score-how').props.children).toContain('A rough night never takes anything away, and how much you eat never counts.');
      expect(text()).not.toMatch(BANNED);
      expect(countPrimaryButtons(screen.toJSON())).toBe(0);
      // Nothing about it is sent.
      expect((track as jest.Mock).mock.calls.map(([name]) => name)).toEqual(['health_viewed']);
    });

    it('suggests only food that suits how they eat', async () => {
      await open({ ...profile, diet: 'vegan' });
      await settle();
      const win = screen.getByTestId('health-quickest-win').props.children;
      expect(win).not.toMatch(/beef|lamb|liver|clams|sardines|yogurt|cheese/i);
    });

    it('leaves moving out while pregnant or breastfeeding', async () => {
      await open({ ...profile, goal: 'maintain', pregnantOrBreastfeeding: true });
      await settle();
      expect(bars()).toHaveLength(4);
      expect(bars().join()).not.toContain('Moving');
      await fireEvent.press(screen.getByTestId('health-score-more'));
      expect(screen.getByTestId('health-score-how').props.children).toContain('ask your doctor what is right for you');
    });

    it('goes back to the first score when they turn the check-in off, and to this one when he turns it on', async () => {
      await AsyncStorage.setItem('net-ai/feel-good/v1/user-1', JSON.stringify({ on: false, topics: [], days: [] }));
      await open(profile);
      await settle();
      expect(bars()).toContain('Protein spread: 100%');
      await screen.unmount();
      await clearFeelGood('user-1', { erase: true });
      await AsyncStorage.setItem('net-ai/feel-good/v1/user-1', JSON.stringify({ on: true, topics: [], days: [] }));
      await open({ ...profile, sex: 'male' });
      await settle();
      expect(bars()[0]).toBe('Rest: 0%');
    });
  });

  it('fills water glasses with a tap, empties the last with another, and cheers at the target', async () => {
    await open(profile);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    // 70 kg: 2,450 ml, about 10 cups of 237 ml (US units).
    expect(screen.getByTestId('water-count').props.children).toBe('0 of 10 cups');
    await fireEvent.press(screen.getByTestId('glass-2'));
    expect(screen.getByTestId('water-count').props.children).toBe('3 of 10 cups');
    await fireEvent.press(screen.getByTestId('glass-2'));
    expect(screen.getByTestId('water-count').props.children).toBe('2 of 10 cups');
    await fireEvent.press(screen.getByTestId('glass-9'));
    expect(screen.getByTestId('water-count').props.children).toBe('Hydrated! Nice work.');
    expect(track).toHaveBeenCalledWith('water_logged', { glasses: 10, reached: true });
    expect(waterStore.get()).toEqual({ date: '2026-12-02', glasses: 10 });
    expect(await AsyncStorage.getItem('net-ai/water/v1/user-1/2026-12-02')).toBe('10');
  });
  it('has a way in to the report for a dietitian or doctor, and shows the next visit', async () => {
    await open(profile);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(allText(screen.getByTestId('health-report-line')).join('')).toBe('What you eat, as a PDF for a dietitian or trainer');
    await fireEvent.press(screen.getByTestId('health-report'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/report', params: { from: 'health' } });

    await act(async () => setReportPrefs({ lastMadeAt: '2026-11-28T18:00:00.000Z' }));
    expect(allText(screen.getByTestId('health-report-line')).join('')).toBe('Last made Nov 28');
    await act(async () => setReportPrefs({ visit: '2026-12-08' }));
    expect(allText(screen.getByTestId('health-report-line')).join('')).toBe('Visit Tue, Dec 8. Your report is one tap away.');
    await act(async () => setReportPrefs({ visit: '2026-12-02' }));
    expect(allText(screen.getByTestId('health-report-line')).join('')).toBe('Visit today. Your report is one tap away.');
    // A visit that has passed is forgotten.
    await act(async () => setReportPrefs({ visit: '2026-12-01' }));
    expect(allText(screen.getByTestId('health-report-line')).join('')).toBe('Last made Nov 28');
  });

  it("has the page for her doctor's visit next to it, and says each visit once (Better help 4)", async () => {
    await open(profile);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    const line = (id: string) => allText(screen.getByTestId(id)).join('');
    expect(line('health-visit-line')).toBe('Your dates, how you have felt and your questions on one page');
    await fireEvent.press(screen.getByTestId('health-visit'));
    expect(router.push).toHaveBeenCalledWith('/visit');
    await act(async () => setReportPrefs({ visit: '2026-12-08', visitPage: true }));
    expect(line('health-visit-line')).toBe('Visit Tue, Dec 8. Your page is ready.');
    expect(line('health-report-line')).toBe('What you eat, as a PDF for a dietitian or trainer');
    // Set from the food report, it's said there.
    await act(async () => setReportPrefs({ visit: '2026-12-08', visitPage: false }));
    expect(line('health-visit-line')).toBe('Your dates, how you have felt and your questions on one page');
    expect(line('health-report-line')).toBe('Visit Tue, Dec 8. Your report is one tap away.');
  });

  it('is unchanged for a man', async () => {
    await clearFeelGood('user-1', { erase: true });
    await open({ ...profile, sex: 'male' });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.queryByTestId('health-visit')).toBeNull();
    expect(allText(screen.getByTestId('health-report-line')).join('')).toBe('A PDF for your dietitian, doctor or trainer');
  });
});
