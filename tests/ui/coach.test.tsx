import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { CoachContext } from '@core/coachChat.ts';
import { CRAVINGS, suitableFlips } from '@core/flips.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { recipesFor } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { builtInCoachReply, clearCoach, coachStore, coachSuggestions, setCoachTypingForTests } from '@/coach/coachChat.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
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
const r = copy.coachChat.reply;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const sam: Profile = { ...profile, displayName: 'Sam' };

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

/** Two meals this morning: 60g of protein, 1,000 calories. */
function seed() {
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [
        meal({ foodName: 'Greek yogurt', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T15:00:00.000Z' }),
        meal({ foodName: 'Chicken wrap', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T16:00:00.000Z' }),
      ],
    },
    status: 'ready',
    loads: 1,
  });
}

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

describe('Ask Coach (Stage 32)', () => {
  it("says hello by name, with today's protein and streak and questions to tap", async () => {
    await open();
    expect(track).toHaveBeenCalledWith('coach_opened');
    expect(text()).toContain('Hey Sam! I know your day so far.');
    expect(text()).toContain('Here for you');
    expect(text()).toContain('60g of 112g protein');
    expect(text()).toContain('1 day streak');
    expect(screen.getByTestId('coach-suggest-How do I hit my protein?')).toBeTruthy();
    expect(screen.getByTestId('coach-suggest-What should I have for lunch?')).toBeTruthy();
    expect(screen.getByTestId('coach-send').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
  });

  it("asks Claude with the day, and answers from the day when Claude can't, with a dish to cook", async () => {
    await open();
    await press('coach-suggest-How do I hit my protein?');
    expect(invoke).toHaveBeenCalledWith('coach-chat', {
      body: {
        tz: 'America/Chicago',
        context: expect.objectContaining({
          dayPart: 'midday',
          proteinG: 60,
          proteinTargetG: 112,
          meals: 2,
          foodsToday: ['Chicken wrap', 'Greek yogurt'],
          calories: { eaten: 1000, max: 1590, mode: 'max' },
          streak: 1,
          loggedToday: true,
        }),
        messages: [{ role: 'user', text: 'How do I hit my protein?' }],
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
    await press('coach-action-log');
    expect(router.push).toHaveBeenCalledWith('/log');

    // Kept for today on this phone.
    const saved = JSON.parse((await AsyncStorage.getItem('net-ai/coach/v1/user-1'))!);
    expect(saved.date).toBe('2026-12-07');
    expect(saved.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'coach']);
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

  it('guests and hard moments are answered on the phone, never sent to the AI', async () => {
    sessionStore.set({ status: 'ready', userId: 'guest-1', isGuest: true });
    await open();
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
  };
  const extras = { name: null, gentle: false, prefs: { diet: 'any' as const, avoid: [], focus: null } };
  const vegan = { ...extras, prefs: { diet: 'vegan' as const, avoid: [], focus: null } };

  it('cheers a protein hit and starts an empty day strong', () => {
    expect(builtInCoachReply('how is my protein', { ...ctx, proteinG: 120 }, extras)).toEqual({ text: r.proteinHit(120, 112), actions: [{ kind: 'progress' }], topic: 'protein' });
    const start = builtInCoachReply('how is my protein', { ...ctx, proteinG: 0, meals: 0, loggedToday: false }, extras);
    expect(start.text).toMatch(/^Nothing logged yet today, so let's start strong: .+ has \d+g of protein toward your 112g\.$/);
    expect(start.actions.map((a) => a.kind)).toEqual(['cook', 'log']);
  });

  it('gives calories the way Home shows them', () => {
    expect(builtInCoachReply('calories?', ctx, extras).text).toMatch(/^You've had 1,000 calories so far today, and your max is 1,590\. You're at 60g/);
    expect(builtInCoachReply('calories?', { ...ctx, calories: { eaten: 1000, max: 1590, mode: 'target' } }, extras).text).toContain('your target is 1,590.');
    expect(builtInCoachReply('calories?', { ...ctx, calories: null }, extras).text).toMatch(/^Home leads with protein for you/);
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
    expect(first.actions.map((a) => a.kind)).toEqual(['cook', 'ideas']);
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
      'water', 'tired', 'lose weight', 'stop eating', 'my meds', 'vegan', 'craving chips', 'craving', 'what is love',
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
