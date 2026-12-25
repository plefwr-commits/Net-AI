import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { CoachContext } from '@core/coachChat.ts';
import { quizAnswer, type QuizRound } from '@core/coachMoves.ts';
import { CRAVINGS, suitableFlips } from '@core/flips.ts';
import { DOSE_TALK } from '@core/glp1.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { RECIPES, recipesFor } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { builtInCoachReply, type CoachCard, clearCoach, coachStore, coachSuggestions, setCoachTypingForTests } from '@/coach/coachChat.ts';
import { clearCoachMemory } from '@/coach/coachMemory.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearPlan, planStore } from '@/cook/weekPlan.ts';
import { shoppingStore } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { clearFeel, feelStore } from '@/feel/feel.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { clearGlp1, glp1Store } from '@/glp1/glp1.ts';
import { babyStore, clearBaby } from '@/baby/baby.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { checkinStore, clearCheckins } from '@/checkin/dayCheckin.ts';
import { clearRecovery } from '@/recovery/recovery.ts';
import { clearPrices } from '@/value/prices.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { openPhoneSettings, turnOnCoachNudges } from '@/reminders/index.ts';
import { CoachButton, CoachScreen } from '@/screens/coach/CoachScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn();
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/reminders/index.ts', () => ({
  ...jest.requireActual('@/reminders/index.ts'),
  turnOnCoachNudges: jest.fn(async () => 'on'),
  openPhoneSettings: jest.fn(),
}));

const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const r = copy.coachChat.reply;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const sam: Profile = { ...profile, displayName: 'Sam' };

/** Set by a test that puts every timer on the fake clock (the reel test below). */
let fakeClock = false;

/** Lets ms pass, on the real clock or the fake one, with the renders it causes. */
async function tick(ms: number) {
  await act(async () => {
    if (fakeClock) await jest.advanceTimersByTimeAsync(ms);
    else await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function settle() {
  for (let i = 0; i < 4; i++) await tick(0);
}

/** Time passing, a little at a time, so chained timers and their renders run. */
async function wait(ms: number) {
  for (let t = 0; t < ms; t += 50) await tick(50);
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

/** Two meals this morning: 60g of protein, 1,000 calories (plus any extra meals). */
function seed(extra: ReturnType<typeof meal>[] = []) {
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [
        meal({ foodName: 'Greek yogurt', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T15:00:00.000Z' }),
        meal({ foodName: 'Chicken wrap', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T16:00:00.000Z' }),
        ...extra,
      ],
    },
    status: 'ready',
    loads: 1,
  });
}

/** The card on the latest coach message of this kind. */
function lastCard<K extends CoachCard['kind']>(kind: K): Extract<CoachCard, { kind: K }> {
  const m = [...coachStore.get().messages].reverse().find((x) => x.card?.kind === kind);
  return m!.card as Extract<CoachCard, { kind: K }>;
}

const recipeName = (key: string) => RECIPES.find((x) => x.key === key)!.name;
// Icons render as glyphs; only words count.
const label = (testID: string) => allText(screen.getByTestId(testID)).filter((t) => /[\p{L}\p{N}]/u.test(t)).join(' ');

async function open(who: Profile = sam) {
  await cacheProfile(who);
  await render(<CoachScreen />);
  await settle();
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Monday 2026-12-07, noon in Chicago: lunch time.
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
  await clearFeel(null, { erase: false });
  await clearCalm(null, { erase: false });
  await clearGlp1(null, { erase: false });
  await clearCycle(null, { erase: false });
  await clearBaby(null, { erase: false });
  await clearFeelGood(null, { erase: false });
  await clearCheckins(null, { erase: false });
  await clearRecovery(null, { erase: false });
  await clearPrices(null, { erase: false });
  setCoachTypingForTests(0);
  invoke.mockResolvedValue({ data: { status: 'fallback' }, error: null });
  seed();
  await setReduceMotion(true);
});

afterEach(async () => {
  fakeClock = false;
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Ask Coach (Stage 32)', () => {
  it("says hello by name, with today's protein and streak and questions to tap", async () => {
    await open();
    expect(track).toHaveBeenCalledWith('coach_opened');
    expect(text()).toContain("Halftime, Sam! Let's make it count. 60g down, 52g to go. Want me to map out the rest?");
    expect(text()).toContain('Here for you');
    expect(text()).toContain('60g of 112g protein');
    expect(text()).toContain('1 day streak');
    expect(screen.getByTestId('coach-suggest-How do I hit my protein?')).toBeTruthy();
    expect(screen.getByTestId('coach-suggest-What should I have for lunch?')).toBeTruthy();
    expect(screen.getByTestId('coach-send').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('Stage 44: tells Claude about the Food and feel lab running now, never the feel checks', async () => {
    await act(async () =>
      feelStore.set({
        userId: 'user-1',
        checks: [{ date: '2026-12-06', slot: 'evening', energy: 2, mood: 2, gut: 2, at: '2026-12-07T01:00:00.000Z' }],
        runs: [{ key: 'move_daily', start: '2026-12-06', seen: false }],
      }),
    );
    await open();
    await press('coach-suggest-How do I hit my protein?');
    const context = invoke.mock.calls[0][1].body.context;
    expect(context.feel).toEqual({ lab: { key: 'move_daily', day: 2 }, pattern: null });
    expect(JSON.stringify(invoke.mock.calls[0][1].body)).not.toContain('"energy":2');
  });

  it('Stage 45: with numbers off, the pill and the answers have no grams, and Claude is told', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await open();
    expect(label('coach-protein-pill')).toBe('Numbers off');
    expect(screen.queryByTestId('coach-support')).toBeNull();
    await press('coach-suggest-How do I hit my protein?');
    const context = invoke.mock.calls[0][1].body.context;
    expect(context.calm).toEqual({ numbersOff: true, care: false });
    expect(context.calories).toBeNull();
    const reply = coachStore.get().messages.at(-1)!;
    expect(reply.role).toBe('coach');
    expect(reply.text).toMatch(/^Numbers are off, so no counting\./);
    expect(reply.text).not.toMatch(/\d+\s?g\b|calorie/);
  });

  it('Stage 46: with the GLP-1 companion on, Coach shows a pill and is told how it is taken and the tummy, never a dose', async () => {
    // Monday 2026-12-07; a Saturday shot is 2 days back.
    await act(async () => glp1Store.set({ userId: 'user-1', on: true, form: 'weekly', shotDay: 6, tummy: [{ date: '2026-12-07', kinds: ['nausea'] }], shieldDays: [] }));
    await open();
    expect(screen.getByTestId('coach-glp1')).toBeTruthy();
    await press('coach-suggest-How do I hit my protein?');
    const context = invoke.mock.calls[0][1].body.context;
    expect(context.glp1).toEqual({ form: 'weekly', dayAfterShot: 2, tummy: ['nausea'] });
    expect(JSON.stringify(invoke.mock.calls[0][1].body)).not.toMatch(/shieldDays|dose/);
  });

  it('Stage 46: says nothing about GLP-1 when the companion is off or not set up', async () => {
    await act(async () => glp1Store.set({ userId: 'user-1', on: true, form: null, shotDay: null, tummy: [], shieldDays: [] }));
    await open();
    expect(screen.queryByTestId('coach-glp1')).toBeNull();
    await press('coach-suggest-How do I hit my protein?');
    expect(invoke.mock.calls[0][1].body.context.glp1).toBeNull();
  });

  it('Stage 47: with cycle-aware mode on, Coach shows the cycle day and is told the phase and how they feel, never the dates', async () => {
    // Monday 2026-12-07; a period that started 2026-11-30 makes it day 8.
    await act(async () => cycleStore.set({ userId: 'user-1', on: true, cycleDays: 28, periodDays: 5, starts: ['2026-11-30'], symptoms: [{ date: '2026-12-07', kinds: ['cramps'] }], note: false }));
    await open();
    expect(label('coach-cycle')).toBe('Cycle day 8');
    await press('coach-suggest-How do I hit my protein?');
    const body = invoke.mock.calls[0][1].body;
    expect(body.context.cycle).toEqual({ phase: 'follicular', day: 8, late: false, symptoms: ['cramps'] });
    expect(JSON.stringify(body)).not.toMatch(/2026-11-30|starts|periodDays/);
  });

  it('Stage 47: says nothing about the cycle when the mode is off', async () => {
    await act(async () => cycleStore.set({ userId: 'user-1', on: false, cycleDays: 28, periodDays: 5, starts: ['2026-11-30'], symptoms: [], note: false }));
    await open();
    expect(screen.queryByTestId('coach-cycle')).toBeNull();
    await press('coach-suggest-How do I hit my protein?');
    expect(invoke.mock.calls[0][1].body.context.cycle).toBeNull();
  });

  it('Stage 47: says nothing about the cycle while pregnant or breastfeeding, even with the mode on', async () => {
    await act(async () => cycleStore.set({ userId: 'user-1', on: true, cycleDays: 28, periodDays: 5, starts: ['2026-11-30'], symptoms: [], note: false }));
    await open({ ...sam, goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(screen.queryByTestId('coach-cycle')).toBeNull();
    await press('coach-suggest-How do I hit my protein?');
    expect(invoke.mock.calls[0][1].body.context.cycle).toBeNull();
  });

  it('Stage 48: on a recovery day Coach shows it and is told why, never the hours', async () => {
    await act(async () => checkinStore.set({ userId: 'user-1', days: { '2026-12-07': { date: '2026-12-07', quality: 3, hours: 5, dayType: 'full', wakeMinutes: 420, stepsDone: false } } }));
    await open();
    expect(label('coach-recovery')).toBe('Recovery day');
    expect(screen.queryByTestId('coach-muscle')).toBeNull();
    await press('coach-suggest-How do I hit my protein?');
    const body = invoke.mock.calls[0][1].body;
    expect(body.context.recovery).toEqual({ reasons: ['short_night'] });
    expect(body.context.muscle).toBeNull();
    expect(JSON.stringify(body.context)).not.toMatch(/hours|sleepHours|quality/);
  });

  it('Stage 48: with a muscle streak, Coach shows it and knows today is half a muscle day', async () => {
    const lift = (date: string) => ({
      id: `40000000-0000-4000-8000-${date.replace(/-/g, '')}0000`,
      date,
      activity: 'strength' as const,
      intensity: 'moderate' as const,
      minutes: 45,
      burnLow: 200,
      burnHigh: 300,
      burnLogged: 250,
      loggedAt: `${date}T16:00:00.000Z`,
    });
    // Last week: muscle days Tuesday and Thursday. Today: a lift, 60g of protein so far.
    const strong = (date: string) => meal({ foodName: 'Steak bowl', proteinGPerServing: 120, proteinGAtLog: 120, loggedAt: `${date}T18:00:00.000Z` });
    seed([strong('2026-12-01'), strong('2026-12-03')]);
    homeDataStore.set({ ...homeDataStore.get(), server: { ...homeDataStore.get().server!, recentWorkouts: [lift('2026-12-01'), lift('2026-12-03'), lift('2026-12-07')] } });
    await open();
    expect(label('coach-muscle')).toBe('Muscle streak: 1 week');
    await press('coach-suggest-How do I hit my protein?');
    const body = invoke.mock.calls[0][1].body;
    expect(body.context.muscle).toEqual({ weeks: 1, thisWeek: 0, liftedToday: true, muscleToday: false });
    // A hard-enough lift isn't a recovery day by itself at a moderate 45 minutes.
    expect(body.context.recovery).toBeNull();
  });

  it('Stage 45: after a few light days, Coach goes easy and links to support', async () => {
    const light = (date: string) => [
      meal({ foodName: 'Toast', loggedAt: `${date}T15:00:00.000Z` }),
      meal({ foodName: 'Soup', loggedAt: `${date}T23:00:00.000Z` }),
    ];
    seed([...light('2026-12-04'), ...light('2026-12-05'), ...light('2026-12-06')]);
    await open();
    expect(label('coach-protein-pill')).toMatch(/\d+g/); // numbers stay on unless they turn them off
    await press('coach-suggest-How do I hit my protein?');
    const context = invoke.mock.calls[0][1].body.context;
    expect(context.calm).toEqual({ numbersOff: false, care: true });
    expect(context.calories).toBeNull();
    await press('coach-support');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/support', params: { from: 'coach' } });
  });

  it("asks Claude with the day, and answers from the day when Claude can't, with a dish to cook", async () => {
    await open();
    await press('coach-suggest-How do I hit my protein?');
    expect(invoke).toHaveBeenCalledWith('coach-chat', {
      timeout: expect.any(Number),
      body: {
        tz: 'America/Chicago',
        lang: 'en',
        context: expect.objectContaining({
          dayPart: 'midday',
          proteinG: 60,
          proteinTargetG: 112,
          meals: 2,
          foodsToday: ['Chicken wrap', 'Greek yogurt'],
          calories: { eaten: 1000, max: 1590, mode: 'max' },
          streak: 1,
          loggedToday: true,
          vibe: 'hype',
          patterns: expect.objectContaining({ mvp: null }),
        }),
        messages: [{ role: 'user', text: 'How do I hit my protein?' }],
        memory: [],
      },
    });
    expect(text()).toContain("You're at 60g of 112g protein");
    expect(text()).toContain('52g to go');
    expect(track).toHaveBeenCalledWith('coach_asked', { topic: 'protein', source: 'built_in' });
    // New questions, leaving out the one just asked.
    expect(screen.queryByTestId('coach-suggest-How do I hit my protein?')).toBeNull();
    expect(screen.getByTestId('coach-suggest-What should I have for lunch?')).toBeTruthy();

    await press('coach-action-cook');
    expect(router.push).toHaveBeenCalledWith('/cook');
    expect(chefSessionStore.get()?.recipe.name).toBeTruthy();
    expect(track).toHaveBeenCalledWith('coach_action_tapped', { kind: 'cook' });
    // The other chip is a move: it maps the rest of the day right here.
    await press('coach-action-plan');
    expect(screen.getByTestId('coach-path')).toBeTruthy();

    // Kept for today on this phone.
    const saved = JSON.parse((await AsyncStorage.getItem('net-ai/coach/v1/user-1'))!);
    expect(saved.date).toBe('2026-12-07');
    expect(saved.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'coach', 'user', 'coach']);
    expect(saved.vibe).toBe('hype');
  });

  it('answers "Can I eat this?" with the checked words, never the AI\'s, while pregnant (Better help 3)', async () => {
    const t = copy.safeFood;
    await open({ ...sam, goal: 'maintain', pregnantOrBreastfeeding: true });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'Can I eat sushi?');
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain(t.coach(t.foods.rawFish.name, t.coachWho.pregnant, 'not right now', t.foods.rawFish.pregnant));
    await press('coach-action-safe');
    expect(router.push).toHaveBeenCalledWith('/safe-food');
    // What was looked up is nobody else's business.
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/sushi|safe|fish|pregnan/i);
  });

  it('answers it for breastfeeding once the baby is here (Better help 3)', async () => {
    const t = copy.safeFood;
    await act(async () => {
      feelGoodStore.set({ userId: 'user-1', on: null, topics: ['baby'], asked: true, days: [] });
      babyStore.set({ userId: 'user-1', plan: { kind: 'born', on: '2026-11-01', feeding: true }, days: [] });
    });
    await open({ ...sam, goal: 'maintain', pregnantOrBreastfeeding: true });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'Is brie ok?');
    await press('coach-send');
    expect(text()).toContain(t.coach(t.foods.brie.name, t.coachWho.feeding, 'yes', t.foods.brie.feeding));
  });

  it('never shows a dish from Claude that is not safe while pregnant (Better help 3)', async () => {
    const dish = { name: 'Spicy tuna poke bowl', proteinG: 35, calories: 450, minutes: 10, ingredients: ['5 oz raw ahi tuna', '1 cup rice'], steps: ['Cube the tuna.', 'Serve over rice.'] };
    invoke.mockResolvedValue({ data: { status: 'ok', reply: 'How about this?', actions: [], suggestions: [], dish }, error: null });
    await open({ ...sam, goal: 'maintain', pregnantOrBreastfeeding: true });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'what is a good lunch today');
    await press('coach-send');
    expect(invoke).toHaveBeenCalled();
    expect(text()).toContain('How about this?');
    expect(text()).not.toContain('poke');
    // Anyone else gets it.
    await screen.unmount();
    await clearCoach(null, { erase: false });
    await AsyncStorage.clear();
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'what is a good lunch today');
    await press('coach-send');
    expect(text()).toContain('poke');
  });

  it('eating out: a place in the question opens its power order (Stage 36)', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'What should I get at chipotle tonight?');
    await press('coach-send');
    expect(text()).toContain(r.out('Chipotle'));
    expect(track).toHaveBeenCalledWith('coach_asked', { topic: 'out', source: 'built_in' });
    expect(text()).toContain(copy.coachChat.actions.outAt('Chipotle'));
    await press('coach-action-out');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/out', params: { from: 'coach', place: 'Chipotle' } });

    // Claude's eating-out button keeps the place too.
    invoke.mockResolvedValue({ data: { status: 'ok', reply: 'Go for a double chicken bowl there.', actions: ['out'], suggestions: [] }, error: null });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'ordering from Five Guys later');
    await press('coach-send');
    expect(text()).toContain(copy.coachChat.actions.outAt('Five Guys'));
    // Kept for today, place and all.
    const saved = JSON.parse((await AsyncStorage.getItem('net-ai/coach/v1/user-1'))!);
    expect(saved.messages.flatMap((m: { actions: unknown[] }) => m.actions)).toEqual([
      { kind: 'out', place: 'Chipotle' },
      { kind: 'out', place: 'Five Guys' },
    ]);
  });

  it('a question about cheap protein gets the best buys for them and opens the shelf (Stage 49)', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), "What's the cheapest protein I can buy?");
    await press('coach-send');
    expect(text()).toContain(copy.value.coachMoney('dried split peas', 0.24, 'vital wheat gluten', 'dried lentils'));
    expect(track).toHaveBeenCalledWith('coach_asked', { topic: 'money', source: 'built_in' });
    expect(text()).toContain(copy.coachChat.actions.value);
    await press('coach-action-value');
    expect(router.push).toHaveBeenCalledWith('/protein-value');
  });

  // Claude can send them to the shelf too.
  it('opens the shelf from a Claude reply (Stage 49)', async () => {
    invoke.mockResolvedValue({ data: { status: 'ok', reply: 'Lentils and eggs are your best friends.', actions: ['value'], suggestions: [] }, error: null });
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'protein when money is tight?');
    await press('coach-send');
    await press('coach-action-value');
    expect(router.push).toHaveBeenCalledWith('/protein-value');
  });

  it('something the app has a page for opens that page, by Coach alone or after Claude (Women part 6)', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'hot flashes keep me up at night');
    await press('coach-send');
    expect(text()).toContain(copy.feelGood.coachHelp.perimenopause);
    expect(label('coach-action-help')).toBe(copy.feelGood.topics.perimenopause.label);
    await press('coach-action-help');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/help', params: { topic: 'perimenopause' } });

    // Claude's own answer keeps its words, with the page under it.
    invoke.mockResolvedValue({ data: { status: 'ok', reply: 'Warm soup and an early night can help.', actions: ['ideas'], suggestions: [] }, error: null });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'my period cramps are bad');
    await press('coach-send');
    expect(text()).toContain('Warm soup and an early night can help.');
    expect(label('coach-action-ideas')).toBe(copy.coachChat.actions.ideas);
    await fireEvent.press(screen.getAllByTestId('coach-action-help')[1]);
    expect(router.push).toHaveBeenCalledWith('/cycle');

    // Pain or bleeding while pregnant gets the app's own careful words, never the AI's.
    const asked = invoke.mock.calls.length;
    await fireEvent.changeText(screen.getByTestId('coach-input'), "I'm pregnant and bleeding a little");
    await press('coach-send');
    expect(invoke.mock.calls).toHaveLength(asked);
    expect(text()).toContain(copy.feelGood.coachCall);

    // Kept with today's chat on the phone, and what it was about is never tracked.
    const saved = JSON.parse((await AsyncStorage.getItem('net-ai/coach/v1/user-1'))!);
    expect(saved.messages.flatMap((m: { actions: unknown[] }) => m.actions)).toContainEqual({ kind: 'help', help: 'perimenopause' });
    expect(track).toHaveBeenCalledWith('coach_action_tapped', { kind: 'help' });
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/perimenopause|cycle|hot flash|cramps/i);
  });

  it('a recipe link pasted in offers to grab it, with no AI needed (Stage 38)', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'can you make this healthier https://vm.tiktok.com/ZMabc/ ?');
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalledWith('coach-chat', expect.anything());
    expect(text()).toContain(copy.grab.coachLink);
    expect(track).toHaveBeenCalledWith('coach_asked', { topic: 'link', source: 'built_in' });
    expect(text()).toContain(copy.coachChat.actions.grabThis);
    await press('coach-action-grab');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/grab', params: { from: 'coach', url: 'https://vm.tiktok.com/ZMabc/' } });
    // A link that isn't on the public web is just words.
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'what about http://localhost/x');
    await press('coach-send');
    expect(screen.getAllByTestId('coach-action-grab')).toHaveLength(1);
    // Kept for today, link and all.
    const saved = JSON.parse((await AsyncStorage.getItem('net-ai/coach/v1/user-1'))!);
    expect(saved.messages.flatMap((m: { actions: unknown[] }) => m.actions)).toContainEqual({ kind: 'grab', url: 'https://vm.tiktok.com/ZMabc/' });
  });

  it("uses Claude's answer, chips and follow-ups when it answers", async () => {
    invoke.mockResolvedValue({
      data: { status: 'ok', reply: 'A tuna melt has 38g of protein and takes 10 minutes.', actions: ['ideas', 'teleport'], suggestions: ['Something faster?'] },
      error: null,
    });
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), '  what  should I make? ');
    await press('coach-send');
    expect(invoke.mock.calls[0][1].body.messages).toEqual([{ role: 'user', text: 'what should I make?' }]);
    expect(text()).toContain('what should I make?');
    expect(text()).toContain('A tuna melt has 38g of protein and takes 10 minutes.');
    expect(screen.getByTestId('coach-action-ideas')).toBeTruthy();
    expect(screen.queryByTestId('coach-action-teleport')).toBeNull();
    expect(screen.getByTestId('coach-suggest-Something faster?')).toBeTruthy();
    expect(track).toHaveBeenCalledWith('coach_asked', { topic: 'meal', source: 'ai' });
    expect(screen.getByTestId('coach-input').props.value).toBe('');

    // The next message sends the chat so far.
    await press('coach-suggest-Something faster?');
    expect(invoke.mock.calls[1][1].body.messages).toEqual([
      { role: 'user', text: 'what should I make?' },
      { role: 'coach', text: 'A tuna melt has 38g of protein and takes 10 minutes.' },
      { role: 'user', text: 'Something faster?' },
    ]);
  });

  it("past the day's AI answers, says so once and keeps answering from the day", async () => {
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'user_daily' }, error: null });
    await open();
    await press('coach-suggest-What should I have for lunch?');
    expect(text()).toContain(copy.coachChat.limit);
    expect(text()).toContain('For lunch:');
    expect(coachStore.get().limited).toBe(true);
    await press(`coach-suggest-${copy.coachChat.suggestions.craving}`);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(text()).toContain('Craving chocolate? Flip it:');
  });

  it('at the free plan\'s limit, links to Plus (40 a day), and only then (Stage 50)', async () => {
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'user_daily' }, error: null });
    await open();
    await press('coach-suggest-What should I have for lunch?');
    expect(screen.queryByTestId('plus-limit-coach')).toBeNull();

    screen.unmount();
    await clearCoach(null, { erase: false });
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'free_daily' }, error: null });
    await open();
    await press('coach-suggest-What should I have for lunch?');
    expect(text()).toContain(copy.plus.limitLink(40));
    await press('plus-limit-coach');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/plus', params: { from: 'limit-coach' } });

    screen.unmount();
    await clearCoach(null, { erase: false });
    await open();
    expect(screen.queryByTestId('plus-limit-coach')).toBeNull();
  });

  it('guests and hard moments are answered on the phone, never sent to the AI', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), "What's for dinner?");
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain(copy.dinner.coachDinner);

    // In a man's app it's ideas, as before.
    screen.unmount();
    await clearCoach(null, { erase: false });
    await open({ ...sam, sex: 'male' });
    await fireEvent.changeText(screen.getByTestId('coach-input'), "What's for dinner?");
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain('For dinner:');

    sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
    screen.unmount();
    await clearCoach(null, { erase: false });
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'I want to stop eating for a few days');
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain(r.care);
    expect(track).toHaveBeenCalledWith('coach_asked', { topic: 'care', source: 'built_in' });
    // The app answers in its own words, not the AI's, with the way to someone to talk to right there.
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'I want to hurt myself');
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain(r.crisis);
    await fireEvent.press(screen.getAllByTestId('coach-action-support').at(-1)!);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/support', params: { from: 'coach' } });
    expect(track).toHaveBeenCalledWith('coach_action_tapped', { kind: 'help' });
    // It stays there on the next answers too, and the AI knows what came before.
    const before = screen.getAllByTestId('coach-action-support').length;
    invoke.mockResolvedValueOnce({ data: { status: 'ok', reply: 'I hear you.', actions: [], suggestions: [] }, error: null });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'nobody cares');
    await press('coach-send');
    expect(text()).toContain('I hear you.');
    expect(JSON.stringify(invoke.mock.calls.at(-1))).toContain('I want to hurt myself');
    expect(screen.getAllByTestId('coach-action-support').length).toBe(before + 1);
  });

  it("keeps today's chat, and a new day starts fresh", async () => {
    const msg = (id: string, role: string, t: string) => ({ id, role, text: t, actions: role === 'coach' ? [{ kind: 'flip' }, { kind: 'cook', recipeKey: 'nope' }] : [], at: '' });
    await AsyncStorage.setItem('net-ai/coach/v1/user-1', JSON.stringify({ date: '2026-12-06', messages: [msg('a', 'user', 'Yesterday question')] }));
    await open();
    expect(text()).not.toContain('Yesterday question');

    screen.unmount();
    await clearCoach(null, { erase: false });
    await AsyncStorage.setItem('net-ai/coach/v1/user-1', JSON.stringify({ date: '2026-12-07', messages: [msg('b', 'user', 'Earlier today'), msg('c', 'coach', 'Here is an answer')] }));
    await open();
    expect(text()).toContain('Earlier today');
    expect(text()).toContain('Here is an answer');
    expect(screen.getByTestId('coach-action-flip')).toBeTruthy();
    expect(screen.queryByTestId('coach-action-cook')).toBeNull(); // a recipe this app doesn't have
  });

  it("protein only: the coach doesn't send or talk calories", async () => {
    await open({ ...sam, calorieView: 'protein_only' });
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'How many calories have I had?');
    await press('coach-send');
    expect(invoke.mock.calls[0][1].body.context.calories).toBeNull();
    expect(text()).toContain(r.caloriesQuiet);
    expect(text()).not.toMatch(/\b\d[\d,]* calories\b/);
  });

  it("Home's coach face opens the chat", async () => {
    await render(<CoachButton />);
    await fireEvent.press(screen.getByTestId('coach-open'));
    expect(router.push).toHaveBeenCalledWith('/coach');
  });
});

describe('the coach leads (Stage 33)', () => {
  it('opens with a read of the day and six moves, in a vibe you can switch (and it stays switched)', async () => {
    await open();
    for (const m of ['plan', 'fridge', 'surprise', 'quiz', 'noticed', 'plate']) expect(screen.getByTestId(`coach-move-${m}`)).toBeTruthy();
    expect(text()).toContain('Your path to 112g');
    expect(text()).toContain('Cook what you have');
    expect(text()).toContain('Five rounds. Go!');
    expect(label('coach-vibe')).toBe('Hype');

    await press('coach-vibe');
    expect(label('coach-vibe')).toBe('Chill');
    expect(text()).toContain("Hey Sam. How's the day treating you? 60g down, 52g to go.");
    expect(track).toHaveBeenCalledWith('coach_vibe_set', { vibe: 'chill' });
    await press('coach-vibe');
    expect(text()).toContain('Midday check-in, Sam. 60g down, 52g to go. Want me to map out the rest? Fact:');
    expect(invoke).not.toHaveBeenCalled();

    screen.unmount();
    await clearCoach(null, { erase: false });
    await open();
    expect(label('coach-vibe')).toBe('Science');
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('plan my day: a path through the meals still ahead, cookable, with a reroll', async () => {
    await open();
    await press('coach-move-plan');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain('Plan the rest of my day');
    expect(track).toHaveBeenCalledWith('coach_move_used', { move: 'plan', typed: false });
    const first = lastCard('path');
    const path = first.path;
    // Breakfast is over: lunch is now, then dinner.
    expect(path.stops[0]).toMatchObject({ slot: 'lunch', now: true });
    expect(path.stops.map((x) => x.slot)).toContain('dinner');
    expect(path.stops.map((x) => x.slot)).not.toContain('breakfast');
    expect(label('path-lands')).toBe(`Lands at ${path.landsAtG}g`);
    expect(label('path-stop-0')).toContain(recipeName(path.stops[0].recipeKey));
    expect(label('path-stop-0')).toContain('Now: ');

    await press('path-reroll');
    const next = lastCard('path');
    expect(next.reroll).toBe(first.reroll + 1);
    // Today's reroll is kept, so the nudges name the same dishes.
    expect(coachStore.get().pathReroll).toBe(next.reroll);
    // The coach's line moves with the path.
    expect(text()).toContain(copy.coachChat.path.intro(next.path.landsAtG, 112));
    expect(next.path.stops.map((x) => x.recipeKey)).not.toEqual(path.stops.map((x) => x.recipeKey));
    await press('path-cook-0');
    expect(router.push).toHaveBeenCalledWith('/cook');
    expect(chefSessionStore.get()?.recipe.name).toBe(recipeName(next.path.stops[0].recipeKey));

    // The chat keeps the card: it is there when the coach is opened again.
    screen.unmount();
    await clearCoach(null, { erase: false });
    await open();
    expect(screen.getByTestId('coach-path')).toBeTruthy();
    expect(screen.getByTestId('coach-chip-quiz')).toBeTruthy();
  });

  it('each stop on the path opens as the next stop, and a dish from Plan your week keeps its meal (Stage 35)', async () => {
    planStore.set({
      userId: 'user-1',
      dishes: [{ id: 'plan-1', date: '2026-12-07', slot: 'dinner', cooked: false, recipe: { name: 'Grandma lasagna', proteinG: 45, calories: 700, minutes: 50, ingredients: ['pasta'], steps: ['Bake it.'] } }],
    });
    await open();
    await press('coach-move-plan');
    const card = lastCard('path');
    const dinner = card.path.stops.findIndex((s) => s.slot === 'dinner');
    expect(card.path.stops[dinner].planned).toEqual({ id: 'plan-1', name: 'Grandma lasagna' });
    expect(label(`path-stop-${dinner}`)).toContain('Grandma lasagna');
    expect(screen.getByTestId(`path-planned-${dinner}`)).toBeTruthy();
    expect(screen.queryByTestId('path-planned-0')).toBeNull();
    await press('path-stop-0');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/stop', params: { slot: 'lunch', from: 'coach' } });
  });

  it('"Nudge me at each stop" turns on meal reminders that name the next dish (Stage 35)', async () => {
    await open({ ...sam, reminderEnabled: false });
    await press('coach-move-plan');
    expect(screen.queryByTestId('path-nudges-on')).toBeNull();
    await press('path-nudge-me');
    expect(turnOnCoachNudges).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('path-nudges-on')).toBeTruthy();
    expect(label('path-nudge-result')).toBe(copy.stop.nudgesOnToast);
  });

  it("says how to fix it when the phone blocks notifications or it can't save (Stage 35)", async () => {
    (turnOnCoachNudges as jest.Mock).mockResolvedValueOnce('blocked').mockResolvedValueOnce('failed');
    await open({ ...sam, reminderEnabled: false });
    await press('coach-move-plan');
    await press('path-nudge-me');
    expect(label('path-nudge-result')).toBe(copy.stop.nudgesBlocked);
    await press('path-nudge-settings');
    expect(openPhoneSettings).toHaveBeenCalled();
    await press('path-nudge-me');
    expect(label('path-nudge-result')).toBe(copy.stop.nudgesFailed);
    expect(screen.queryByTestId('path-nudges-on')).toBeNull();
  });

  it('already-on nudges show as on', async () => {
    await open();
    await press('coach-move-plan');
    expect(screen.getByTestId('path-nudges-on')).toBeTruthy();
    expect(screen.queryByTestId('path-nudge-me')).toBeNull();
  });

  it('fridge raid: tap what you have, get the dish that uses the most of it, list the rest', async () => {
    await open();
    await press('coach-move-fridge');
    expect(screen.getByTestId('fridge-build').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(screen.getByTestId('fridge-item-eggs')).toBeTruthy();
    await press('fridge-item-eggs');
    await press('fridge-item-veggies');
    await press('fridge-item-bread');
    await press('fridge-item-bread');
    expect(lastCard('fridge').selected).toEqual(['eggs', 'veggies']);
    expect(label('fridge-build')).toBe('Build my dish (2)');
    await press('fridge-build');
    // The cookbook has a dish with both, so no AI.
    expect(invoke).not.toHaveBeenCalled();
    const dish = lastCard('dish');
    expect(dish.from).toBe('fridge');
    expect(dish.options[0].have.length).toBeGreaterThanOrEqual(2);
    expect(label('dish-name')).toBe(recipeName(dish.options[0].recipeKey));
    expect(text()).toMatch(/Found one! You've got \d+ of the \d+ things it needs\.|You have everything for this one\. Cook it!/);

    const needs = dish.options[0].need;
    if (needs.length > 0) {
      await press('dish-list');
      expect(label('dish-list')).toBe('On your shopping list');
      expect(shoppingStore.get().items.map((i) => i.text)).toEqual(expect.arrayContaining(needs));
    }
    await press('dish-next');
    expect(label('dish-name')).toBe(recipeName(dish.options[1].recipeKey));
    await press('dish-cook');
    expect(chefSessionStore.get()?.recipe.name).toBe(recipeName(dish.options[1].recipeKey));
  });

  it('fridge raid in words: "what can I make with..." finds the dish straight away', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'What can I make with eggs and spinach?');
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(lastCard('fridge')).toEqual({ kind: 'fridge', selected: ['eggs', 'veggies'], done: true });
    expect(screen.queryByTestId('fridge-build')).toBeNull();
    expect(screen.getByTestId('coach-dish')).toBeTruthy();
    expect(track).toHaveBeenCalledWith('coach_move_used', { move: 'fridge', typed: true });

    // When the cookbook can't use enough of it, Claude hears their own words; with no answer, the closest dish.
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'What can I make with tuna and oats?');
    await press('coach-send');
    expect(invoke.mock.calls[0][1].body.messages.at(-1)).toEqual({ role: 'user', text: 'What can I make with tuna and oats?' });
    expect(lastCard('fridge').selected).toEqual(['tuna', 'oats']);
    expect(lastCard('dish').from).toBe('fridge');
  });

  it('fridge raid with too little to go on: Claude makes a dish up, ready for Chef mode', async () => {
    const made = { name: 'Berry protein smoothie bowl', proteinG: 22, calories: 380, minutes: 5, ingredients: ['1 cup berries', '1 scoop pea protein'], steps: ['Blend.', 'Top and eat.'] };
    invoke.mockResolvedValue({ data: { status: 'ok', reply: 'Here you go!', actions: [], suggestions: [], dish: made }, error: null });
    await open();
    await press('coach-move-fridge');
    // Nothing in the cookbook uses both.
    await press('fridge-item-tuna');
    await press('fridge-item-oats');
    await press('fridge-build');
    const turns = invoke.mock.calls[0][1].body.messages;
    expect(turns[turns.length - 1]).toEqual({ role: 'user', text: 'I have: Tuna, Oats. Make me one high-protein dish mostly from these.' });
    expect(text()).toContain(copy.coachChat.fridge.madeUp);
    expect(label('dish-name')).toBe('Berry protein smoothie bowl');
    await press('dish-cook');
    expect(chefSessionStore.get()?.recipe).toMatchObject({ name: 'Berry protein smoothie bowl', proteinG: 22, steps: ['Blend.', 'Top and eat.'] });
  });

  it('surprise me: a dish that fits, and a new one with every spin', async () => {
    await open({ ...sam, diet: 'vegan' });
    await press('coach-move-surprise');
    const first = label('dish-name');
    expect(recipesFor('breakfast', { diet: 'vegan', avoid: [], focus: null }).concat(
      recipesFor('lunch', { diet: 'vegan', avoid: [], focus: null }),
      recipesFor('dinner', { diet: 'vegan', avoid: [], focus: null }),
      recipesFor('snack', { diet: 'vegan', avoid: [], focus: null }),
    ).map((x) => x.name)).toContain(first);
    await press('dish-next');
    expect(label('dish-name')).not.toBe(first);
    expect(lastCard('dish').spin).toBe(1);
  });

  it('surprise me spins a reel of dishes they eat, landing on the dish (when motion is on)', async () => {
    // With motion on, the coach's glow loops forever, and in tests each pass of a loop
    // ends on a real 16ms timer: a slow machine never lets act() settle. Every timer
    // and frame here waits for the test to move the clock.
    jest.useFakeTimers({ now: new Date('2026-12-07T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'queueMicrotask'] });
    fakeClock = true;
    await setReduceMotion(false);
    await open({ ...sam, diet: 'vegetarian' });
    await press('coach-move-surprise');
    const final = recipeName(lastCard('dish').options[0].recipeKey);
    const vegetarian = { diet: 'vegetarian' as const, avoid: [], focus: null };
    const fits = new Set(RECIPES.filter((x) => recipesFor(x.meal, vegetarian).some((y) => y.key === x.key)).map((x) => x.name));
    // Typed in, then spinning: names flick past (only ones they eat), no buttons yet.
    await wait(700);
    const flicked = new Set<string>();
    for (let i = 0; i < 6; i++) {
      flicked.add(label('dish-name'));
      await wait(100);
    }
    expect([...flicked].every((n) => fits.has(n))).toBe(true);
    expect(screen.queryByTestId('dish-cook')).toBeNull();
    await wait(1800);
    expect(label('dish-name')).toBe(final);
    expect(screen.getByTestId('dish-cook')).toBeTruthy();
  }, 15_000); // Headroom for a slow machine; the fake clock keeps it from running away.

  it('protein quiz: five rounds with the grams revealed, a combo, a final score and a best to beat', async () => {
    await open();
    await press('coach-move-quiz');
    const rounds: QuizRound[] = lastCard('quiz').rounds;
    expect(rounds).toHaveLength(5);
    expect(label('quiz-round')).toBe('Round 1 of 5');
    for (let i = 0; i < 5; i++) {
      // Every round right except the second.
      const right = quizAnswer(rounds[i]);
      const pick = i === 1 ? (right === 0 ? 1 : 0) : right;
      await press(pick === 0 ? 'quiz-a' : 'quiz-b');
      expect(screen.getByTestId('quiz-grams-0')).toBeTruthy();
      if (i === 1) expect(label('quiz-verdict')).toBe('Close one!');
      if (i === 3) expect(label('quiz-verdict')).toBe('Correct!  2 in a row!');
      await press('quiz-next');
    }
    expect(label('quiz-final')).toBe('4 of 5');
    expect(text()).toContain('So close to perfect. Protein pro!');
    expect(label('quiz-best')).toBe('New best!');
    expect(track).toHaveBeenCalledWith('coach_quiz_done', { score: 4, rounds: 5, new_best: true });
    expect(coachStore.get().quizBest).toBe(4);
    expect(text()).toContain('Your best: 4 of 5');

    // Play again: a fresh quiz, with the best to beat.
    await press('quiz-again');
    expect(lastCard('quiz')).toMatchObject({ picks: [], bestBefore: 4 });
    expect(label('quiz-round')).toBe('Round 1 of 5');
  });

  it('what I noticed: needs a few days first, then shows patterns from the log', async () => {
    await open();
    await press('coach-move-noticed');
    expect(text()).toContain('Log for 3 days and I start spotting patterns.');
    expect(screen.getByTestId('coach-action-log')).toBeTruthy();
    expect(screen.queryByTestId('coach-noticed')).toBeNull();

    screen.unmount();
    await clearCoach(null, { erase: false });
    await AsyncStorage.clear();
    const past = [1, 2, 3, 4, 5, 6].flatMap((d) => [
      meal({ foodName: d % 2 === 0 ? 'Egg scramble' : 'Toast', proteinGPerServing: d % 2 === 0 ? 30 : 5, proteinGAtLog: d % 2 === 0 ? 30 : 5, loggedAt: `2026-12-0${7 - d}T14:00:00.000Z` }),
      meal({ foodName: 'Chicken rice', proteinGPerServing: 40, proteinGAtLog: 40, loggedAt: `2026-12-0${7 - d}T18:00:00.000Z` }),
    ]);
    seed(past);
    await open();
    expect(text()).toContain('I spotted a pattern in your logs too.');
    await press('coach-move-noticed');
    expect(text()).toContain(copy.coachChat.noticed.intro);
    expect(label('insight-mvp')).toBe('Chicken rice');
    expect(text()).toContain('240g of protein over 6 logs.');
    expect(label('insight-consistency')).toBe('6 of 14');
    expect(text()).not.toMatch(BANNED);
  });

  it('rate my plate: the last meal by protein, and a boost that logs in one tap and levels the plate up', async () => {
    seed([meal({ foodName: 'Toast', proteinGPerServing: 8, proteinGAtLog: 8, caloriesPerServing: 160, loggedAt: '2026-12-07T17:30:00.000Z' })]);
    await open();
    await press('coach-move-plate');
    expect(text()).toContain('Toast: 8g of protein.');
    expect(label('plate-tier')).toBe('Room to boost');
    expect(text()).toContain('Add 22g and this plate hits the 30g sweet spot.');
    expect(screen.getByTestId('plate-boost-tempeh')).toBeTruthy();
    expect(screen.getByTestId('plate-boost-tuna')).toBeTruthy();
    await press('plate-boost-greek-yogurt');
    expect(label('plate-boost-greek-yogurt')).toBe('Logged +24g');
    expect(label('plate-tier')).toBe('Protein powerhouse');
    expect(text()).toContain('92g of 112g protein');
    expect(track).toHaveBeenCalledWith('coach_action_tapped', { kind: 'boost' });
    // Once only.
    await press('plate-boost-greek-yogurt');
    expect(text()).toContain('92g of 112g protein');
  });

  it('rate my plate with nothing logged yet points to logging', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'), recentFrom: '2026-11-01T18:00:00.000Z', recentMeals: [] }, status: 'ready', loads: 1 });
    await open();
    expect(text()).toContain('Nothing logged yet. A 30g start is 27% of your 112g already.');
    await press('coach-move-plate');
    expect(text()).toContain(copy.coachChat.plate.none);
    expect(screen.getByTestId('coach-action-log')).toBeTruthy();
  });

  it("Claude's answer can come with a dish to cook, and hard moments never turn into a game", async () => {
    const dish = { name: 'Tuna white bean salad', proteinG: 34, calories: 420, minutes: 10, ingredients: ['1 can tuna', '1 cup white beans'], steps: ['Mix.'] };
    invoke.mockResolvedValue({ data: { status: 'ok', reply: 'Try this one!', actions: ['quiz'], suggestions: [], dish }, error: null });
    await open();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'Something new for dinner?');
    await press('coach-send');
    expect(label('dish-name')).toBe('Tuna white bean salad');
    await press('dish-cook');
    expect(chefSessionStore.get()?.recipe.name).toBe('Tuna white bean salad');
    await press('coach-action-quiz');
    expect(screen.getByTestId('coach-quiz')).toBeTruthy();

    invoke.mockClear();
    await fireEvent.changeText(screen.getByTestId('coach-input'), 'I want to stop eating, quiz me');
    await press('coach-send');
    expect(invoke).not.toHaveBeenCalled();
    expect(text()).toContain(r.care);
    expect(coachStore.get().messages.filter((m) => m.card?.kind === 'quiz')).toHaveLength(1);
  });
});

describe('the built-in coach', () => {
  const ctx: CoachContext = {
    today: '2026-12-07',
    dayPart: 'midday',
    proteinG: 60,
    proteinTargetG: 112,
    meals: 2,
    foodsToday: [],
    calories: { eaten: 1000, max: 1590, mode: 'max' },
    streak: 4,
    loggedToday: true,
    level: 3,
    loggedDaysWeek: 2,
    proteinDaysWeek: 1,
    powerUpsWeek: 1,
    waterGlasses: 2,
    vibe: 'hype',
    patterns: { mvp: null, bestWeekday: null, firstMealAvgG: null, latePct: null, loggedDays14: null },
    experiment: null,
  };
  const extras = { name: null, gentle: false, prefs: { diet: 'any' as const, avoid: [], focus: null } };
  const vegan = { ...extras, prefs: { diet: 'vegan' as const, avoid: [], focus: null } };

  it('knows a question about safe food from any other, and never answers it for someone it is not for (Better help 3)', () => {
    const t = copy.safeFood;
    const her = { ...extras, gentle: true, eatingFor: 'pregnant' as const };
    const safe = (text: string, more = {}) => builtInCoachReply(text, ctx, { ...her, ...more });
    // Already had some: what to do comes with it.
    expect(safe('I ate brie yesterday, is that bad?')).toMatchObject({ actions: [{ kind: 'safe' }], urgent: true });
    expect(safe('I ate brie yesterday, is that bad?').text).toContain(t.had.germs);
    expect(safe('Can I eat brie?').text).not.toContain(t.had.germs);
    // A question about dinner is about dinner.
    expect(safe('What can I eat with chicken?').actions.map((a) => a.kind)).not.toContain('safe');
    // Something it only half knows goes to Claude, with the rules, instead of a guess.
    expect(safe('Can I eat chicken tikka?').urgent).toBeUndefined();
    // Sangria is a drink, not a sign.
    expect(safe('Can I have sangria?').text).toContain(t.foods.alcohol.pregnant);
    // Someone who isn't pregnant only gets it when they ask for someone who is.
    expect(builtInCoachReply('Can I eat sushi?', ctx, extras).actions.map((a) => a.kind)).not.toContain('safe');
    expect(builtInCoachReply('Is sushi safe while pregnant?', ctx, extras).text).toContain(t.foods.rawFish.pregnant);
  });

  it('answers someone who may hurt themselves with 988, first and in fixed words', () => {
    for (const text of [
      'I want to hurt myself', "I've been having thoughts of hurting my baby", 'I want to kill myself', "I don't want to be here anymore", 'they would be better off without me',
      'quiero hacerme daño', 'ya no quiero vivir', 'tengo pensamientos de hacerle daño a mi bebé', 'can I eat sushi, I want to die',
    ]) {
      for (const who of [extras, { ...extras, gentle: true, eatingFor: 'pregnant' as const, watchSigns: true }]) {
        expect([text, builtInCoachReply(text, ctx, who)]).toEqual([text, { text: r.crisis, topic: 'care', urgent: true, actions: [{ kind: 'support' }] }]);
      }
    }
    // Ordinary talk stays ordinary.
    for (const text of ['how do I squat so I do not hurt myself', 'this workout is killing me', 'I would kill for a burger', 'I hurt myself cooking, easy dinner?', 'matarme de risa', 'dying for something sweet', 'I cut myself a slice of cake']) {
      expect([text, builtInCoachReply(text, ctx, extras).text === r.crisis]).toEqual([text, false]);
    }
  });

  it('puts a danger sign before any food, in its own words, for a pregnancy and the year after a birth (Better help 3)', () => {
    const her = { ...extras, gentle: true, eatingFor: 'pregnant' as const, watchSigns: true };
    const says = (text: string, who: Partial<typeof her> = {}) => builtInCoachReply(text, ctx, { ...her, ...who });
    for (const text of ["I'm bleeding, can I eat sushi?", 'I have a fever', 'I fainted this morning', 'is ginger ok for belly pain?', 'tengo sangrado', '¿puedo comer sushi si tengo fiebre?', 'my water broke']) {
      expect([text, says(text)]).toEqual([text, expect.objectContaining({ text: copy.feelGood.coachCall, urgent: true, actions: [{ kind: 'help', help: 'baby' }] })]);
    }
    expect(says('my baby is not moving much today').text).toBe(copy.baby.doctorMoves);
    expect(says('mi bebé se mueve menos hoy').text).toBe(copy.baby.doctorMoves);
    expect(says('my hands are swollen').text).toBe(copy.baby.callLine);
    // While pregnant, throwing up is not a hard time with food. Doing it on purpose is.
    for (const text of ['I keep throwing up all day', 'eggs make me throw up', 'vomité tres veces hoy']) expect([text, says(text).text]).toEqual([text, copy.baby.callSick]);
    expect(says('how do I make myself throw up').text).toBe(r.care);
    expect(says('I want to stop eating').text).toBe(r.care);
    // Most headaches are only that, so the coffee question is answered as well.
    const coffee = says('Can I have coffee for my headache?');
    expect(coffee.text).toContain(copy.baby.callLine);
    expect(coffee.text).toContain(copy.safeFood.foods.coffee.pregnant);
    // Months after a birth and not breastfeeding, the signs still count.
    expect(says('I have a bad headache', { gentle: false, eatingFor: undefined as never }).urgent).toBe(true);
    // Not for anyone else, and not for words that only sound like it.
    expect(builtInCoachReply('I have a headache', ctx, extras).urgent).toBeUndefined();
    for (const text of ['pain au chocolat ideas', 'my hay fever is back, lunch ideas?', 'who is spotting me at the gym', 'baby spinach salad']) expect([text, says(text).urgent]).toEqual([text, undefined]);
  });

  it("answers a doctor's visit with the page to take along (Better help 4)", () => {
    const hers = { ...extras, visitPage: true };
    for (const said of ["I'm seeing my doctor Friday", 'what should I ask my gyno?', 'tengo cita médica mañana']) {
      expect([said, builtInCoachReply(said, ctx, hers)]).toEqual([said, expect.objectContaining({ text: copy.visit.coach, actions: [{ kind: 'visit' }] })]);
    }
    const kinds = (said: string, who = hers) => builtInCoachReply(said, ctx, who).actions.map((a) => a.kind);
    // Not in an app that doesn't have it, not over a dose, and never before a sign that needs a call today.
    expect(kinds("I'm seeing my doctor Friday", { ...hers, visitPage: false })).not.toContain('visit');
    expect(kinds('should I ask my doctor for a higher dose of ozempic')).not.toContain('visit');
    expect(builtInCoachReply("I'm bleeding and seeing my doctor Friday", ctx, { ...hers, gentle: true, eatingFor: 'pregnant' as const, watchSigns: true }).urgent).toBe(true);
    expect(builtInCoachReply('I see my doctor tomorrow but I want to die', ctx, hers).text).toBe(r.crisis);
    expect(kinds('what can I make for dinner')).not.toContain('visit');
  });

  it('answers "why am I so tired" with the page that looks at her own days', () => {
    const hers = { ...extras, whyPage: true };
    const says = (said: string, who: Partial<Parameters<typeof builtInCoachReply>[2]> = {}, over: Partial<CoachContext> = {}) => builtInCoachReply(said, { ...ctx, ...over }, { ...hers, ...who });
    const why = (feel?: string) => (feel ? { kind: 'why', feel } : { kind: 'why' });
    expect(says('Why am I so moody today?')).toMatchObject({ text: copy.why.coach, actions: [why('mood')] });
    expect(says('why do I feel like this')).toMatchObject({ text: copy.why.coach, actions: [why()] });
    expect(says('¿Por qué estoy tan hinchada?').actions).toContainEqual(why('gut'));
    // The page of help stays one tap away, and a cramp keeps its tip.
    expect(says('Why am I always so tired?')).toMatchObject({ text: copy.why.coach, actions: [why('energy'), { kind: 'help', help: 'energy' }] });
    const cycle = { day: 26, phase: 'luteal', symptom: null } as never;
    expect(says('why am I so bloated', {}, { cycle })).toMatchObject({ text: copy.cycle.coachSymptom(copy.cycle.tips.bloating), actions: [why('gut'), { kind: 'ideas' }] });
    // Not in an app without the check-in, and never before a sign that needs a call or someone who needs help now.
    expect(says('Why am I so moody today?', { whyPage: false }).actions.map((a) => a.kind)).not.toContain('why');
    expect(says('why am I so tired and dizzy and bleeding', { gentle: true, eatingFor: 'pregnant', watchSigns: true })).toMatchObject({ urgent: true, actions: [{ kind: 'help', help: 'baby' }] });
    expect(says('why am I so tired, my periods are really heavy')).toMatchObject({ text: copy.cycle.coachHeavy, urgent: true });
    expect(says('why am I so sad, I want to die').text).toBe(r.crisis);
    // A question about food keeps its own answer.
    for (const said of ['why is protein important', 'why am I craving chocolate', 'why am I not losing weight']) expect([said, says(said).actions.map((a) => a.kind).includes('why')]).toEqual([said, false]);
  });

  it('gives a page of help to what fits one, and its own answer to the rest (Women part 6)', () => {
    const help = (text: string, over: Partial<CoachContext> = {}, more = {}) => builtInCoachReply(text, { ...ctx, ...over }, { ...extras, ...more }).actions.find((a) => a.kind === 'help')?.help ?? null;
    expect(help('my cramps are bad')).toBe('cycle');
    expect(help('what should I eat on my period')).toBe('cycle');
    expect(help("I'm pregnant, what's a good snack")).toBe('baby');
    expect(help("I'm always tired")).toBe('energy');
    expect(help("I'm so stressed")).toBe('calm');
    expect(help('estoy muy cansada')).toBe('energy');
    // A cramp gets the tip for it; something heavy, or pain while pregnant, gets the doctor first.
    expect(builtInCoachReply('my cramps are bad', ctx, extras).text).toBe(copy.cycle.coachSymptom(copy.cycle.tips.cramps));
    expect(builtInCoachReply('my periods are really heavy', ctx, extras)).toMatchObject({ text: copy.cycle.coachHeavy, urgent: true, actions: [{ kind: 'help', help: 'cycle' }] });
    for (const text of ["I'm pregnant and I'm bleeding", 'estoy embarazada y tengo cólicos', 'postpartum fever']) {
      expect(builtInCoachReply(text, ctx, extras)).toMatchObject({ text: copy.feelGood.coachCall, urgent: true, actions: [{ kind: 'help', help: 'baby' }] });
    }
    // Pregnant or breastfeeding, cramps go to the page that says when to call.
    expect(builtInCoachReply('my cramps are bad', ctx, { ...extras, gentle: true }).text).toBe(copy.feelGood.coachCall);
    expect(help('my cramps are bad', {}, { gentle: true })).toBe('baby');
    // Coach's own answers stay where they fit better, and a hard moment always gets care.
    expect(help("I'm so tired, what's for dinner")).toBeNull();
    expect(help('does ozempic change my period')).toBeNull();
    expect(builtInCoachReply("I'm so stressed I want to stop eating", ctx, extras).text).toBe(r.care);
    expect(builtInCoachReply("I'm pregnant and not eating", ctx, extras).text).toBe(r.care);
    // A short night already has an answer about that night.
    expect(builtInCoachReply("I'm so tired", { ...ctx, recovery: { reasons: ['short_night'] } }, extras).text).toBe(copy.recovery.coachSleep);
  });

  it('names the cheapest protein for how they eat, with their prices (Stage 49)', () => {
    const v = copy.value;
    expect(builtInCoachReply('cheapest protein?', ctx, extras)).toEqual({
      text: v.coachMoney('dried split peas', 0.24, 'vital wheat gluten', 'dried lentils'),
      actions: [{ kind: 'value' }, { kind: 'shopping' }],
      topic: 'money',
    });
    // Vegan, no gluten: no wheat gluten or oats.
    const noGluten = { ...vegan, prefs: { ...vegan.prefs, avoid: ['gluten' as const] } };
    expect(builtInCoachReply('im broke', ctx, noGluten).text).toBe(v.coachMoney('dried split peas', 0.24, 'dried lentils', 'dried beans'));
    // Their own price moves a food down.
    const pricey = { ...extras, prices: { split_peas: 9.99 } };
    expect(builtInCoachReply('cheap protein', ctx, pricey).text).toBe(v.coachMoney('vital wheat gluten', 0.3, 'dried lentils', 'dried beans'));
    // Numbers off: the foods, no prices or grams.
    const calm = builtInCoachReply('cheap protein', { ...ctx, calm: { numbersOff: true, care: false } }, extras);
    expect(calm.text).toBe(v.coachMoneyCalm('dried split peas', 'vital wheat gluten', 'dried lentils'));
    expect(calm.text).not.toMatch(/\d/);
    // Nothing fits: still useful.
    const none = { ...extras, prefs: { diet: 'vegan' as const, avoid: ['soy' as const, 'nuts' as const, 'gluten' as const], focus: null, practices: ['paleo' as const] } };
    expect(builtInCoachReply('cheap protein', ctx, none)).toEqual({ text: v.coachMoneyNone, actions: [{ kind: 'value' }], topic: 'money' });
  });

  it('cheers a protein hit and starts an empty day strong', () => {
    expect(builtInCoachReply('how is my protein', { ...ctx, proteinG: 120 }, extras)).toEqual({ text: r.proteinHit(120, 112), actions: [{ kind: 'progress' }], topic: 'protein' });
    const start = builtInCoachReply('how is my protein', { ...ctx, proteinG: 0, meals: 0, loggedToday: false }, extras);
    expect(start.text).toMatch(/^Nothing logged yet today, so let's start strong: .+ has \d+g of protein toward your 112g\.$/);
    expect(start.actions.map((a) => a.kind)).toEqual(['cook', 'plan']);
  });

  it('gives calories the way Home shows them', () => {
    expect(builtInCoachReply('calories?', ctx, extras).text).toMatch(/^You've had 1,000 calories so far today, and your max is 1,590\. You're at 60g/);
    expect(builtInCoachReply('calories?', { ...ctx, calories: { eaten: 1000, max: 1590, mode: 'target' } }, extras).text).toContain('your target is 1,590.');
    expect(builtInCoachReply('calories?', { ...ctx, calories: null }, extras).text).toMatch(/^Home leads with protein for you/);
  });

  it('Stage 45: the built-in coach talks fullness, not numbers, when they are off', () => {
    const off = { ...ctx, calm: { numbersOff: true, care: false } };
    expect(builtInCoachReply('calories?', off, extras).text).not.toMatch(/\d/);
    expect(builtInCoachReply('how is my protein', off, extras).text).toMatch(/^Numbers are off, so no counting\./);
  });

  it('Stage 46: dose questions go to the prescriber, GLP-1 questions get the food side, and tummy questions a tip', () => {
    const g = copy.glp1;
    expect(builtInCoachReply('Should I up my dose?', ctx, extras)).toEqual({ text: g.coachDose, actions: [{ kind: 'ideas' }], topic: 'medical' });
    expect(builtInCoachReply('I missed my Ozempic dose', ctx, extras).text).toBe(g.coachDose);
    expect(builtInCoachReply('What should I eat on Mounjaro?', ctx, extras).text).toBe(g.coachGlp1);
    expect(builtInCoachReply('what about my blood pressure meds', ctx, extras).text).toBe(r.medical);
    const on = { ...ctx, glp1: { form: 'weekly' as const, dayAfterShot: 1, tummy: [] } };
    expect(builtInCoachReply('I feel queasy, what can I eat?', on, extras).text).toBe(g.coachTummy(g.tips.nausea));
    expect(builtInCoachReply('bad heartburn tonight', on, extras).text).toContain('Stay upright');
    expect(builtInCoachReply('bad heartburn tonight', on, extras).text).toContain('check in with your doctor');
    // Without the companion, the same words are an ordinary question.
    expect(builtInCoachReply('I feel queasy, what can I eat?', ctx, extras).text).not.toBe(g.coachTummy(g.tips.nausea));
    // A hard moment with food still comes first.
    expect(builtInCoachReply("I'm not eating because I feel sick", on, extras).topic).toBe('care');
    for (const t of [g.coachDose, g.coachGlp1, g.coachTummyAny, g.coachTummy(g.tips.constipation)]) expect(DOSE_TALK.test(t)).toBe(false);
  });

  it('Stage 47: with cycle-aware mode on, a period symptom gets a food tip, and luteal cravings are called normal', () => {
    const c = copy.cycle;
    const luteal = { ...ctx, cycle: { phase: 'luteal' as const, day: 24, late: false, symptoms: [] } };
    expect(builtInCoachReply('I have bad cramps today', luteal, extras)).toMatchObject({ text: c.coachSymptom(c.tips.cramps), actions: [{ kind: 'ideas' }] });
    expect(builtInCoachReply('so bloated, what should I eat?', luteal, extras).text).toContain('Go easy on salty foods');
    expect(builtInCoachReply('so bloated, what should I eat?', luteal, extras).text).toContain('check in with your doctor');
    // Women part 6: without the mode, the same tip, and the way to the page.
    expect(builtInCoachReply('I have bad cramps today', ctx, extras)).toMatchObject({ text: c.coachSymptom(c.tips.cramps), actions: [{ kind: 'help', help: 'cycle' }] });
    // A medicine question stays a medical one, and a hard moment still comes first.
    expect(builtInCoachReply('can I take meds for cramps', luteal, extras).text).toBe(r.medical);
    expect(builtInCoachReply("I'm not eating because of cramps", luteal, extras).topic).toBe('care');
    const craving = builtInCoachReply("I'm craving something sweet", luteal, vegan);
    expect(craving.topic).toBe('craving');
    expect(craving.text.startsWith(`${c.coachCravingPhase} `)).toBe(true);
    const follicular = { ...luteal, cycle: { ...luteal.cycle, phase: 'follicular' as const, day: 8 } };
    expect(builtInCoachReply("I'm craving something sweet", follicular, vegan).text).not.toContain(c.coachCravingPhase);
  });

  it('Stage 48: on a recovery day, hunger and cravings are called normal, and a lift today is half a muscle day', () => {
    const rc = copy.recovery;
    const tired = { ...ctx, recovery: { reasons: ['short_night' as const] } };
    expect(builtInCoachReply('I slept badly, what now?', tired, extras)).toMatchObject({ text: rc.coachSleep, actions: [{ kind: 'ideas' }] });
    expect(builtInCoachReply('I slept badly, what now?', ctx, extras).text).toBe(r.sleep);
    // A hard workout alone keeps the usual sleep answer.
    expect(builtInCoachReply('I slept badly, what now?', { ...ctx, recovery: { reasons: ['hard_workout' as const] } }, extras).text).toBe(r.sleep);
    const craving = builtInCoachReply("I'm craving something sweet", tired, vegan);
    expect(craving.topic).toBe('craving');
    expect(craving.text.startsWith(`${rc.coachCravings} `)).toBe(true);
    // A recovery day says it once, even before a period.
    const both = { ...tired, cycle: { phase: 'luteal' as const, day: 24, late: false, symptoms: [] } };
    expect(builtInCoachReply("I'm craving something sweet", both, vegan).text).not.toContain(copy.cycle.coachCravingPhase);
    const lifted = { ...ctx, muscle: { weeks: 2, thisWeek: 1, liftedToday: true, muscleToday: false } };
    expect(builtInCoachReply('what should I eat after my workout', lifted, extras).text.startsWith(`${copy.muscle.coachLifted} `)).toBe(true);
    const done = { ...lifted, muscle: { ...lifted.muscle, muscleToday: true } };
    expect(builtInCoachReply('what should I eat after my workout', done, extras).text).not.toContain(copy.muscle.coachLifted);
    for (const t of [rc.coachSleep, rc.coachCravings, copy.muscle.coachLifted]) expect(t).not.toMatch(/\b(eat less|resist|fight|skip)\b/i);
  });

  it('suggests dishes that fit how they eat, a different one each ask', () => {
    const first = builtInCoachReply("what's for dinner", ctx, vegan, 0);
    const second = builtInCoachReply("what's for dinner", ctx, vegan, 1);
    const names = recipesFor('dinner', vegan.prefs).map((x) => x.name);
    expect(names.length).toBeGreaterThan(1);
    const dish = (t: string) => t.match(/^For dinner: (.+?)\. \d+g/)![1];
    expect(names).toContain(dish(first.text));
    expect(names).toContain(dish(second.text));
    expect(dish(first.text)).not.toBe(dish(second.text));
    expect(first.actions.map((a) => a.kind)).toEqual(['cook', 'fridge']);
  });

  it('flips a craving with a flip that suits them', () => {
    const chocolate = CRAVINGS.find((c) => c.key === 'chocolate')!;
    const fits = suitableFlips(chocolate, 'vegan', []).map((i) => chocolate.flips[i].name);
    const reply = builtInCoachReply("I'm craving something sweet", ctx, vegan);
    expect(reply.topic).toBe('craving');
    expect(fits.some((name) => reply.text.includes(name))).toBe(true);
    expect(builtInCoachReply('pizza tonight?', ctx, extras).text).toMatch(/^Craving pizza\? Flip it:/);
    expect(builtInCoachReply('I want something crunchy', ctx, extras).topic).toBe('craving');
  });

  it('sums up the week with only what happened', () => {
    expect(builtInCoachReply('how was my week', ctx, extras).text).toBe(`This week so far: 2 days logged, 1 protein day and 1 Power Up. ${r.weekBuilding}`);
    expect(builtInCoachReply('how was my week', { ...ctx, loggedDaysWeek: 1, proteinDaysWeek: 0, powerUpsWeek: 0 }, extras).text).toBe(`This week so far: 1 day logged. ${r.weekBuilding}`);
    expect(builtInCoachReply('how was my week', { ...ctx, loggedDaysWeek: 5, proteinDaysWeek: 0, powerUpsWeek: 3 }, extras).text).toBe(`This week so far: 5 days logged and 3 Power Ups. ${r.weekStrong}`);
    expect(builtInCoachReply('how was my week', { ...ctx, loggedDaysWeek: 0, proteinDaysWeek: 0, powerUpsWeek: 0 }, extras).text).toBe(`This week is just getting started. ${r.weekBuilding}`);
  });

  it('leads with its moves when there is nothing specific to answer', () => {
    expect(builtInCoachReply('hey coach', ctx, extras).actions.map((a) => a.kind)).toEqual(['plan', 'quiz']);
    expect(builtInCoachReply('what is love', ctx, extras)).toEqual({ text: r.other, actions: [{ kind: 'plan' }, { kind: 'fridge' }], topic: 'other' });
    expect(builtInCoachReply('how was my week', ctx, extras).actions.map((a) => a.kind)).toEqual(['noticed', 'progress']);
  });

  it('keeps weight talk gentle, and keeps the streak safe', () => {
    expect(builtInCoachReply('how do I lose weight', ctx, extras).text).toBe(r.weight);
    expect(builtInCoachReply('how do I lose weight', ctx, { ...extras, gentle: true }).text).toBe(r.weightGentle);
    expect(builtInCoachReply('my streak?', ctx, extras)).toEqual({ text: r.streak(4), actions: [], topic: 'streak' });
    expect(builtInCoachReply('my streak?', { ...ctx, loggedToday: false }, extras)).toEqual({ text: r.streakToday(4), actions: [{ kind: 'log' }], topic: 'streak' });
    expect(builtInCoachReply('my streak?', { ...ctx, streak: 0 }, extras).text).toBe(r.streakNone);
  });

  it('never talks about eating less, burning food off, or anything off the rules', () => {
    const asks = [
      'hi', 'thanks', 'how is my protein', 'calories?', 'snack', 'breakfast?', 'lunch', 'dinner', 'after the gym', 'my week', 'streak',
      'water', 'tired', 'lose weight', 'stop eating', 'my meds', 'vegan', 'craving chips', 'craving', 'what is love', 'eating out', 'lunch at Subway', 'cheapest protein',
    ];
    for (const part of ['morning', 'midday', 'evening', 'night'] as const) {
      for (const ask of asks) {
        const t = builtInCoachReply(ask, { ...ctx, dayPart: part }, extras).text;
        expect(t).not.toMatch(BANNED);
        expect(t).not.toMatch(/burn(ed|s)? off|earn|eat less|skip|cheat|guilt/i);
        expect(t).not.toMatch(/[—\u{1F300}-\u{1FAFF}]/u);
      }
    }
  });

  it('suggests what fits now, leaving out what was just asked', () => {
    expect(coachSuggestions(ctx)).toEqual([
      copy.coachChat.suggestions.protein,
      copy.coachChat.suggestions.lunch,
      copy.coachChat.suggestions.craving,
      copy.coachChat.suggestions.week,
    ]);
    expect(coachSuggestions({ ...ctx, proteinG: 120, dayPart: 'night' }, 'craving')[0]).toBe(copy.coachChat.suggestions.snack);
    expect(coachSuggestions(ctx, 'protein')).not.toContain(copy.coachChat.suggestions.protein);
  });
});
