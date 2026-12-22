// Stage 39: the coach remembers (Saved to memory with Undo, picks that use
// it, What I remember), Sunday notes with one thing to try, and the
// experiment the coach keeps score on.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { RECIPES } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearCoach, coachStore, setCoachTypingForTests } from '@/coach/coachChat.ts';
import { clearCoachMemory, coachMemoryStore, loadCoachMemory, memoryForCoach, memoryPicks, notesDue } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearPlan } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { CoachMemoryScreen } from '@/screens/coach/CoachMemoryScreen.tsx';
import { CoachButton, CoachScreen } from '@/screens/coach/CoachScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn();
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const m = copy.coachMemory;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const sam: Profile = { ...profile, displayName: 'Sam' };
const MEMORY_KEY = 'net-ai/coach-memory/v1/user-1';

async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

async function say(words: string) {
  await fireEvent.changeText(screen.getByTestId('coach-input'), words);
  await press('coach-send');
}

/** Meals at 8am Chicago on each date (plus today's two at 9am and 10am). */
function seed(dates: { date: string; proteinG: number; name?: string }[] = []) {
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [
        meal({ foodName: 'Greek yogurt', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T15:00:00.000Z' }),
        meal({ foodName: 'Chicken wrap', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T16:00:00.000Z' }),
        ...dates.map((d) => meal({ foodName: d.name ?? 'Eggs and toast', proteinGPerServing: d.proteinG, proteinGAtLog: d.proteinG, loggedAt: `${d.date}T14:00:00.000Z` })),
      ],
    },
    status: 'ready',
    loads: 1,
  });
}

/** What the coach already remembers, on this phone, before the screen opens. */
async function remembered(state: Record<string, unknown>) {
  await AsyncStorage.setItem(MEMORY_KEY, JSON.stringify({ on: true, items: [], experiments: [], notesSeen: [], cheered: [], ...state }));
}

async function open(who: Profile = sam) {
  await cacheProfile(who);
  await render(<CoachScreen />);
  await settle();
}

const lastCoach = () => [...coachStore.get().messages].reverse().find((x) => x.role === 'coach')!;

beforeEach(async () => {
  jest.clearAllMocks();
  // Monday 2026-12-07, noon in Chicago.
  jest.useFakeTimers({
    now: new Date('2026-12-07T18:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'],
  });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await clearCoach(null, { erase: false });
  await clearCoachMemory(null, { erase: false });
  await clearPlan(null, { erase: false });
  setCoachTypingForTests(0);
  invoke.mockResolvedValue({ data: { status: 'fallback' }, error: null });
  seed();
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('the coach remembers (Stage 39)', () => {
  it('keeps what you tell it, says so with an Undo, and every pick leaves it out', async () => {
    await open();
    await say('I hate chicken');
    const answer = lastCoach();
    expect(answer.text).toBe(m.ack.nope);
    expect(answer.remembered).toEqual([{ id: expect.any(String), text: 'No chicken' }]);
    expect(coachMemoryStore.get().items).toMatchObject([{ kind: 'nope', text: 'No chicken', source: 'built_in' }]);
    expect(track).toHaveBeenCalledWith('coach_memory_saved', { kind: 'nope', source: 'built_in' });
    // Claude hears it too, with the question.
    expect(invoke).toHaveBeenCalledWith('coach-chat', { timeout: expect.any(Number), body: expect.objectContaining({ memory: [{ kind: 'nope', text: 'No chicken' }] }) });
    expect(text()).toContain(m.saved);
    expect(screen.getByTestId('coach-memory-count')).toBeTruthy();
    // The dish it offers has no chicken in it.
    const dish = RECIPES.find((r) => r.key === answer.actions.find((a) => a.kind === 'cook')?.recipeKey)!;
    expect(dish).toBeTruthy();
    expect(`${dish.name} ${dish.ingredients.join(' ')}`).not.toMatch(/chicken/i);
    expect(coachPrefs(sam, []).leaveOut).toEqual(['chicken']);

    await press(`coach-undo-${answer.id}`);
    expect(coachMemoryStore.get().items).toEqual([]);
    expect(lastCoach().forgotten).toBe(true);
    expect(text()).toContain(m.undone);
    expect(screen.queryByTestId('coach-memory-count')).toBeNull();
    expect(track).toHaveBeenCalledWith('coach_memory_forgotten', { count: 1, all: false });
  });

  it('answers the question too, with a fresh pick, when the fact comes with one', async () => {
    await open();
    await say('I love salmon, what should I have for lunch?');
    const answer = lastCoach();
    expect(answer.text.startsWith(`${m.ackShort} `)).toBe(true);
    expect(answer.remembered?.[0].text).toBe('You love salmon');
    expect(memoryPicks().loves).toEqual(['salmon']);
  });

  it('keeps what Claude noticed, once, and Claude answers', async () => {
    invoke.mockResolvedValue({
      data: { status: 'ok', reply: 'Size it is! Lead every meal with protein.', actions: ['plan'], suggestions: [], dish: null, remember: [{ kind: 'aim', text: 'You want to build muscle' }, { kind: 'bogus', text: 'x' }] },
      error: null,
    });
    await open();
    await say('Trying to put on some size this winter');
    expect(lastCoach().text).toBe('Size it is! Lead every meal with protein.');
    expect(lastCoach().remembered?.map((r) => r.text)).toEqual(['You want to build muscle']);
    expect(coachMemoryStore.get().items).toMatchObject([{ kind: 'aim', source: 'ai' }]);
    // Said again, it isn't saved again.
    await say('Any snack ideas?');
    expect(lastCoach().remembered).toBeUndefined();
    expect(coachMemoryStore.get().items).toHaveLength(1);
  });

  it('never keeps anything from a hard moment or a health question', async () => {
    await open();
    await say('I hate my body, I love pizza but I want to stop eating');
    expect(lastCoach().text).toBe(copy.coachChat.reply.care);
    await say('I have diabetes and I love rice');
    expect(coachMemoryStore.get().items).toEqual([]);
    expect(coachStore.get().messages.some((x) => x.remembered)).toBe(false);
  });

  it('keeps nothing while memory is off, and sends nothing', async () => {
    await remembered({ on: false, items: [{ id: 'a', kind: 'love', text: 'You love tacos', at: '2026-12-01T00:00:00.000Z', source: 'you' }] });
    await open();
    await say('I hate chicken');
    expect(coachMemoryStore.get().items).toHaveLength(1);
    expect(memoryForCoach()).toEqual([]);
    expect(memoryPicks()).toEqual({ leaveOut: [], avoid: [], loves: [] });
    expect(invoke).toHaveBeenCalledWith('coach-chat', { timeout: expect.any(Number), body: expect.objectContaining({ memory: [] }) });
  });

  it('brings back a dish that worked in the opener, and a dish made from the coach is remembered', async () => {
    await open();
    await say('What should I have for lunch?');
    const cook = lastCoach().actions.find((a) => a.kind === 'cook')!;
    await press('coach-action-cook');
    await act(async () => chefSessionStore.get()?.onMade?.());
    const win = coachMemoryStore.get().items.find((i) => i.kind === 'win')!;
    expect(win.dish?.recipeKey).toBe(cook.recipeKey);
    expect(win.source).toBe('cooked');

    screen.unmount();
    await open();
    const dish = win.dish!;
    expect(text()).toContain(m.winBack(dish.name, dish.proteinG));
  });
});

describe('Sunday notes (Stage 39)', () => {
  const lastWeek = [
    { date: '2026-11-30', proteinG: 40, name: 'Greek yogurt' },
    { date: '2026-12-01', proteinG: 120, name: 'Steak bowl' },
    { date: '2026-12-03', proteinG: 35, name: 'Greek yogurt' },
  ];

  it("show up on their own on Monday, once, with last week's best day, MVP and one thing to try", async () => {
    seed(lastWeek);
    await open();
    expect(screen.getByTestId('coach-notes')).toBeTruthy();
    expect(text()).toContain(m.introLast);
    expect(text()).toContain(m.notesTitle);
    expect(text()).toContain('Nov 30 to Dec 6');
    expect(allText(screen.getByTestId('notes-best')).join(' ')).toContain('Tuesday');
    expect(allText(screen.getByTestId('notes-best')).join(' ')).toContain(m.grams(120));
    expect(allText(screen.getByTestId('notes-mvp')).join(' ')).toContain('Steak bowl');
    expect(allText(screen.getByTestId('notes-protein-days')).join(' ')).toContain(m.proteinDaysValue(1, 7));
    expect(text()).toContain(m.workedDays(3));
    expect(track).toHaveBeenCalledWith('coach_notes_viewed', { auto: true, so_far: false });
    expect(coachMemoryStore.get().notesSeen).toEqual(['2026-11-30']);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    // Steady is the pick with only three days logged.
    expect(allText(screen.getByTestId('notes-next')).join(' ')).toBe(m.experiments.steady.title);
    // On Monday, the thing to try starts this week.
    expect(allText(screen.getByTestId('notes-try')).join(' ')).toContain(m.tryThisWeek);

    await press('notes-start');
    expect(coachMemoryStore.get().experiments).toEqual([{ key: 'steady', week: '2026-12-07' }]);
    expect(track).toHaveBeenCalledWith('coach_experiment_started', { key: 'steady' });
    expect(screen.getByTestId('notes-started')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    // The pill keeps score: today counts already.
    expect(allText(screen.getByTestId('coach-experiment')).join(' ')).toContain(m.pill(m.experiments.steady.title, 1, 5));

    screen.unmount();
    await open();
    expect(coachStore.get().messages.filter((x) => x.card?.kind === 'notes')).toHaveLength(1);
  });

  it('wait when last week had nothing logged', async () => {
    await open();
    expect(screen.queryByTestId('coach-notes')).toBeNull();
    expect(coachMemoryStore.get().notesSeen).toEqual([]);
  });

  it("put a gold dot on Home's coach only when they are ready", async () => {
    await act(async () => {
      await loadCoachMemory();
    });
    expect(notesDue(coachMemoryStore.get(), '2026-12-07', 600, [{ date: '2026-12-01', mealCount: 2 }])).toBe('2026-11-30');
    expect(notesDue(coachMemoryStore.get(), '2026-12-07', 600, [{ date: '2026-12-07', mealCount: 2 }])).toBeNull();
    expect(notesDue(coachMemoryStore.get(), '2026-12-09', 600, [{ date: '2026-12-08', mealCount: 2 }])).toBeNull();
    expect(notesDue(coachMemoryStore.get(), '2026-12-13', 1080, [{ date: '2026-12-08', mealCount: 2 }])).toBe('2026-12-07');

    await render(<CoachButton notes />);
    expect(screen.getByTestId('coach-notes-dot')).toBeTruthy();
    expect(screen.getByTestId('coach-open').props.accessibilityLabel).toContain(m.notesReady);
    await screen.rerender(<CoachButton />);
    expect(screen.queryByTestId('coach-notes-dot')).toBeNull();
  });

  it("answer \"How's my week?\" mid-week with the week so far, no AI needed", async () => {
    jest.setSystemTime(new Date('2026-12-09T18:00:00Z'));
    seed([{ date: '2026-12-08', proteinG: 50 }]);
    await remembered({ notesSeen: ['2026-11-30'] });
    await open();
    await say("How's my week going?");
    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getByTestId('coach-notes')).toBeTruthy();
    expect(text()).toContain(m.soFarTitle);
    expect(text()).toContain(m.introSoFar);
    expect(text()).toContain('Dec 7 to 9');
    expect(track).toHaveBeenCalledWith('coach_notes_viewed', { auto: false, so_far: true });
  });

  it('cheer a finished experiment once, and say how it went', async () => {
    jest.setSystemTime(new Date('2026-12-09T18:00:00Z'));
    seed([
      { date: '2026-12-08', proteinG: 30 },
      { date: '2026-12-09', proteinG: 28 },
    ]);
    await remembered({ notesSeen: ['2026-11-30'], experiments: [{ key: 'strong_start', week: '2026-12-07' }] });
    await open();
    expect(lastCoach().text).toBe(m.experimentDone(m.experiments.strong_start.title));
    expect(track).toHaveBeenCalledWith('coach_experiment_done', { key: 'strong_start' });
    expect(allText(screen.getByTestId('coach-experiment')).join(' ')).toContain(m.pill(m.experiments.strong_start.title, 3, 3));
    expect(text()).toContain(m.experimentDone(m.experiments.strong_start.title));

    screen.unmount();
    await open();
    expect(coachStore.get().messages.filter((x) => x.text === m.experimentDone(m.experiments.strong_start.title))).toHaveLength(1);
  });
});

describe('What I remember (Stage 39)', () => {
  const items = [
    { id: 'a', kind: 'love', text: 'You love salmon', at: '2026-12-01T00:00:00.000Z', source: 'built_in' },
    { id: 'b', kind: 'nope', text: 'No mushrooms', at: '2026-12-01T00:00:00.000Z', source: 'you' },
    { id: 'c', kind: 'win', text: 'Burrito bowl (+41g protein)', at: '2026-12-02T00:00:00.000Z', source: 'cooked', dish: { name: 'Burrito bowl', proteinG: 41, recipeKey: null } },
  ];

  async function openMemory() {
    await render(<CoachMemoryScreen />);
    await settle();
  }

  it('shows everything it keeps, by kind, and forgets one with a tap', async () => {
    await remembered({ items });
    await openMemory();
    expect(track).toHaveBeenCalledWith('coach_memory_opened', expect.objectContaining({}));
    expect(screen.getByTestId('memory-group-love')).toBeTruthy();
    expect(screen.getByTestId('memory-group-nope')).toBeTruthy();
    expect(screen.getByTestId('memory-group-win')).toBeTruthy();
    expect(text()).toContain(m.count(3));
    expect(text()).toContain(m.sources.cooked);
    expect(text()).toContain(m.privacy);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);

    await press('memory-forget-b');
    expect(coachMemoryStore.get().items.map((i) => i.id)).toEqual(['a', 'c']);
    expect(screen.queryByTestId('memory-group-nope')).toBeNull();
  });

  it('learns from what you type, starters included, and says when it can not keep something', async () => {
    await openMemory();
    expect(screen.getByTestId('memory-empty')).toBeTruthy();
    await press('memory-starter-No...');
    expect(screen.getByTestId('memory-input').props.value).toBe('No ');
    await fireEvent.changeText(screen.getByTestId('memory-input'), 'No mushrooms');
    await press('memory-add');
    expect(screen.getByTestId('memory-added')).toBeTruthy();
    expect(coachMemoryStore.get().items).toMatchObject([{ kind: 'nope', text: 'No mushrooms', source: 'you' }]);
    expect(screen.getByTestId('memory-input').props.value).toBe('');

    await fireEvent.changeText(screen.getByTestId('memory-input'), 'I want to lose 10 pounds');
    await press('memory-add');
    expect(screen.getByTestId('memory-cant')).toBeTruthy();
    expect(coachMemoryStore.get().items).toHaveLength(1);
  });

  it('turns off, and forgets everything only on a second tap', async () => {
    await remembered({ items });
    await openMemory();
    await press('memory-switch');
    expect(coachMemoryStore.get().on).toBe(false);
    expect(screen.getByTestId('memory-off')).toBeTruthy();
    expect(screen.queryByTestId('memory-teach')).toBeNull();
    expect(track).toHaveBeenCalledWith('coach_memory_set', { on: false });

    await press('memory-forget-all');
    expect(coachMemoryStore.get().items).toHaveLength(3);
    expect(text()).toContain(m.forgetAllSure(3));
    await press('memory-forget-all');
    expect(coachMemoryStore.get().items).toEqual([]);
    expect(text()).toContain(m.forgotAll);
    expect(track).toHaveBeenCalledWith('coach_memory_forgotten', { count: 3, all: true });
    expect(JSON.parse((await AsyncStorage.getItem(MEMORY_KEY))!).items).toEqual([]);
  });
});
