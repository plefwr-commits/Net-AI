// Her stage: workouts for a pregnancy, the first year with a baby, and
// perimenopause and after. A yes from her doctor comes first, a headache means a
// call and not a workout, the phone checks every move the AI makes, and where she
// is never leaves the phone.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import type { BabyDay, BabyPlan } from '@core/baby.ts';
import { addDays } from '@core/days.ts';
import type { FeelGoodDay, FeelLevel, HelpTopic } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { STAGE_MOVES } from '@core/stageMoveList.ts';
import type { WorkoutIdea } from '@core/workoutIdeas.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearBaby } from '@/baby/baby.ts';
import { badgeQueueStore } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { clearCycle } from '@/cycle/cycle.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { levelUpStore } from '@/levels/levelState.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { clearMove, loadMove, moveStore, type MoveData } from '@/move/move.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { WorkoutIdeasScreen } from '@/screens/workout/WorkoutIdeasScreen.tsx';
import { WorkoutPlayerScreen } from '@/screens/workout/WorkoutPlayerScreen.tsx';
import { WorkoutScreen } from '@/screens/workout/WorkoutScreen.tsx';
import { requestWorkoutIdeas } from '@/workouts/workoutIdeasApi.ts';
import { workoutSessionStore } from '@/workouts/workoutSession.ts';

import { profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/workouts/workoutIdeasApi.ts', () => ({ requestWorkoutIdeas: jest.fn() }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const ask = requestWorkoutIdeas as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[\u{E000}-\u{F8FF}\u{F0000}-\u{FFFFD}]/gu, '');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|cure|treats|weight|calories|bounce back|snap back|body back)\b/i;
const TODAY = '2026-11-30';
const back = (n: number) => addDays(TODAY, -n);
const mama = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };
const older = { ...profile, birthDate: '1976-03-02' };
const man = { ...profile, sex: 'male' as const };

/** On November 30, 2026: 9, 22 and 32 weeks. */
const expecting = (due: string | null): BabyPlan => ({ kind: 'expecting', due });
const DUE = { first: '2027-07-05', second: '2027-03-30', third: '2027-01-25' };
const born = (n: number): BabyPlan => ({ kind: 'born', on: back(n), feeding: true });
const yes = (group: 'expecting' | 'born'): Partial<MoveData> => ({ cleared: { group, yes: true } });
const answers = (level: FeelLevel): FeelGoodDay => ({ date: TODAY, sleep: level, energy: level, mood: level, calm: level, gut: level, craving: null, at: `${TODAY}T15:00:00.000Z` });

/** Where she is and what she answered never leaves the phone. */
function expectNothingSent() {
  const sent = JSON.stringify([(track as jest.Mock).mock.calls, ask.mock.calls, rpc.mock.calls]);
  expect(sent).not.toMatch(/pregnan|baby|born|birth|trimester|menopaus|c-?section|cesarean|leak|headache|flash|due|2027|midwife|bones/i);
}

let outbox: Outbox;

/** Her answers, put on the phone the way the app keeps them. */
async function her(topics: HelpTopic[], over: { plan?: BabyPlan; days?: BabyDay[]; move?: Partial<MoveData>; feels?: FeelGoodDay[] } = {}) {
  await clearBaby('user-1', { erase: true });
  await clearMove('user-1', { erase: true });
  if (over.plan) await AsyncStorage.setItem('net-ai/baby/v1/user-1', JSON.stringify({ plan: over.plan, days: over.days ?? [] }));
  if (over.move) await AsyncStorage.setItem('net-ai/move/v1/user-1', JSON.stringify(over.move));
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics, asked: true, days: over.feels ?? [] }));
}

const kept = async () => JSON.parse((await AsyncStorage.getItem('net-ai/move/v1/user-1')) ?? 'null') as MoveData | null;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
}

async function open(node: ReactElement, who: typeof profile) {
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: [], recentWorkouts: [] }, status: 'ready', loads: 1 });
  await cacheProfile(who);
  await render(node);
  await flush();
}

async function openHome(who: typeof profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }], meals: [], profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await act(async () => {
    levelUpStore.set(null);
    badgeQueueStore.set([]);
    momentStore.set(null);
  });
}

/** The drawings on the screen. They're hidden from a screen reader, so a plain search for them finds nothing. */
const drawnIds = (start: string) => screen.queryAllByTestId(new RegExp(`^${start}`), { includeHiddenElements: true }).map((n) => String(n.props.testID));

const aiMove = (name: string, detail = '10 reps', seconds: number | null = null) => ({ name, detail, seconds });
const aiWorkout = (key: string, name: string, moves: WorkoutIdea['moves']): WorkoutIdea => ({ key, name, hook: 'Made for today', place: 'home', focus: 'strength', minutes: 20, activity: 'strength', intensity: 'hard', rounds: 3, moves });

beforeEach(async () => {
  jest.clearAllMocks();
  // 12pm in Chicago, Monday 2026-11-30. Only the clock is faked.
  jest.useFakeTimers({
    now: new Date('2026-11-30T18:00:00Z'),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
      'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval',
      'clearInterval', 'setTimeout', 'clearTimeout',
    ],
  });
  await clearMove('user-1', { erase: true });
  await clearBaby('user-1', { erase: true });
  await clearCycle('user-1', { erase: true });
  await clearFeelGood('user-1', { erase: true });
  await clearChanges('user-1', { erase: true });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  appOpenStore.set({ openId: 1, momentShown: false });
  workoutSessionStore.set(null);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Moves for her stage', () => {
  it('has a workout ready for where she is, and says why it looks that way', async () => {
    const stages: [BabyPlan, 'expecting' | 'born', string, string][] = [
      [expecting(DUE.first), 'expecting', '9 weeks pregnant. Keep the strength you have', 'No jumping, and nothing on your belly.'],
      [expecting(DUE.second), 'expecting', '22 weeks pregnant. Strong legs', 'Nothing flat on your back, no crunches and no jumping.'],
      [expecting(DUE.third), 'expecting', '32 weeks pregnant. Steady legs', 'Nothing flat on your back, no crunches and no jumping.'],
      [born(20), 'born', 'A few quiet minutes at a time', 'No lifting, no jumping and no crunches while you heal.'],
      [born(60), 'born', 'Building back slowly', 'No jumping and no crunches yet.'],
      [born(200), 'born', 'Strength for lifting, carrying', 'for your pelvic floor.'],
    ];
    for (const [plan, group, line, why] of stages) {
      await her(['baby'], { plan, move: yes(group) });
      await open(<WorkoutIdeasScreen />, mama);
      expect(text()).toContain(line);
      expect(words('moves-why')).toContain(why);
      expect(countPrimaryButtons(screen.toJSON())).toBe(1);
      expect(text()).not.toMatch(BANNED);
      await screen.unmount();
    }
    expectNothingSent();
  });

  it('asks about her doctor or midwife first, and only loosens up and walks until there is a yes', async () => {
    await her(['baby'], { plan: expecting(DUE.second) });
    await open(<WorkoutIdeasScreen />, mama);
    expect(words('moves-ask')).toContain('Has your doctor or midwife said exercise is fine for you?');
    expect(words('moves-name')).toBe('Loosen up');
    expect(screen.queryByTestId('moves-aim-strong')).toBeNull();
    expect(screen.queryByTestId('moves-ai')).toBeNull();
    await press('moves-not');
    expect((await kept())?.cleared).toEqual({ group: 'expecting', yes: false });
    expect(words('moves-not-yet')).toContain('Gentle moves for now');
    expect(screen.queryByTestId('moves-ai')).toBeNull();
    await press('moves-now-yes');
    expect(screen.queryByTestId('moves-not-yet')).toBeNull();
    expect(words('moves-name')).toBe('Strong all over');
    expect(screen.getByTestId('moves-ai')).toBeTruthy();
    // And back again, if the answer changes.
    await press('moves-fit', 'moves-wait');
    expect(words('moves-name')).toBe('Loosen up');
    expectNothingSent();
  });

  it('asks again after the birth: a yes for the pregnancy is not a yes for that', async () => {
    await her(['baby'], { plan: born(20), move: yes('expecting') });
    await open(<WorkoutIdeasScreen />, mama);
    expect(screen.getByTestId('moves-ask')).toBeTruthy();
    expect(screen.queryByTestId('moves-ai')).toBeNull();
  });

  it('gives a call and a breath, not a workout, on a day with a headache or swelling', async () => {
    await her(['baby'], { plan: expecting(DUE.third), days: [{ date: TODAY, signs: ['headache'] }], move: yes('expecting') });
    await open(<WorkoutIdeasScreen />, mama);
    expect(words('moves-call')).toContain('Rest today');
    expect(words('moves-call')).toContain('call your doctor or midwife right away');
    for (const id of ['moves-start', 'moves-workout', 'moves-ai']) expect(screen.queryByTestId(id)).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    await press('moves-breathe');
    expect(router.push).toHaveBeenCalledWith('/breathe');
    expectNothingSent();
  });

  it('goes softer and shorter on a hard day, and says so', async () => {
    await her(['baby'], { plan: expecting(DUE.second), move: { ...yes('expecting'), minutes: 30 }, feels: [answers(1)] });
    await open(<WorkoutIdeasScreen />, mama);
    expect(words('moves-name')).toBe('Loosen up');
    expect(words('moves-workout')).toContain('10 min. An easy pace.');
    expect(words('moves-why')).toContain('Softer, because today is a low one.');
  });

  it('follows what she picks, keeps it, and shows another one or how a move is done', async () => {
    await her(['perimenopause']);
    await open(<WorkoutIdeasScreen />, older);
    expect(text()).toContain('Strength, balance and firm steps');
    expect(screen.queryByTestId('moves-ask')).toBeNull();
    await press('moves-aim-balance');
    expect(words('moves-name')).toBe('Steady on your feet');
    const first = words('moves-workout');
    await press('moves-another');
    expect(words('moves-workout')).not.toBe(first);
    await press('moves-time-10', 'moves-place-outside');
    expect(words('moves-workout')).toContain('10 min.');
    await press('moves-fit', 'moves-easy-knees', 'moves-gear-band');
    expect(words('moves-why')).toContain('No kneeling and no deep bends, for your knees.');
    expect(await kept()).toEqual({ easyOn: ['knees'], gear: ['band'], cleared: null, minutes: 10, place: 'outside', wishes: [] });
    await press('moves-easy-knees');
    expect((await kept())?.easyOn).toEqual([]);
    const shown = STAGE_MOVES.find((m) => screen.queryAllByText(m.en[0]).length > 0)!;
    await fireEvent.press(screen.getAllByText(shown.en[0])[0]!);
    expect(text()).toContain(shown.en[1]);
    expectNothingSent();
  });

  it('says when to stop, for where she is', async () => {
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await open(<WorkoutIdeasScreen />, mama);
    await press('moves-stop');
    expect(words('moves-stop-signs')).toContain('Bleeding, or fluid leaking');
    expect(words('moves-stop-signs')).toContain('call 911');
    expect(text()).toContain('not medical advice');
    await screen.unmount();
    await her(['perimenopause']);
    await open(<WorkoutIdeasScreen />, older);
    await press('moves-stop');
    expect(words('moves-stop-signs')).toContain('Chest pain or pressure');
    expect(words('moves-stop-signs')).not.toContain('midwife');
  });
});

describe("the AI's workouts", () => {
  it('tells it which moves to leave out and nothing about her, and swaps what does not suit her', async () => {
    ask.mockResolvedValue({
      status: 'ok',
      workouts: [
        aiWorkout('a', 'Prenatal power', [aiMove('Sit to stand'), aiMove('Jumping jacks', '30 sec', 30), aiMove('Sit-ups'), aiMove('Wall push-ups')]),
        aiWorkout('b', 'Standing tall', [aiMove('Calf raises'), aiMove('Shoulder blade squeezes'), aiMove('March in place', '45 sec', 45)]),
      ],
    });
    await her(['baby'], { plan: expecting(DUE.second), move: { ...yes('expecting'), easyOn: ['leaks'], gear: ['band'] } });
    await open(<WorkoutIdeasScreen />, mama);
    expect(words('moves-ai-private')).toContain('Your dates and how you feel stay on this phone.');
    expect(words('moves-ai-private')).toContain('your plan says pregnant or breastfeeding');
    await fireEvent.changeText(screen.getByTestId('moves-ai-words'), 'All standing up');
    await press('moves-ai-make');
    const sent = ask.mock.calls[0][0];
    expect(sent).toMatchObject({ minutes: 20, place: 'home', focus: 'strength' });
    expect(sent.note).toContain('no jumping');
    expect(sent.note).toContain('nothing lying on the back');
    expect(sent.note).toContain('All standing up');
    expect(sent.note.length).toBeLessThanOrEqual(200);
    expect(words('moves-ai-checked')).toMatch(/we changed \d moves to suit you better/);
    const made = words('moves-ai-made');
    expect(made).not.toMatch(/Jumping jacks|Sit-ups|Prenatal/);
    expect(made).toContain('Standing tall');
    // Still one gold button, and hers is the workout above.
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(track).toHaveBeenCalledWith('workout_ideas_made', { minutes: 20, place: 'home', focus: 'strength' });
    expectNothingSent();
    await press('workout-idea-b-start');
    expect(workoutSessionStore.get()).toMatchObject({ madeForYou: true, her: { stops: 'expecting' } });
    // The moves the app knows come with their drawing.
    expect(workoutSessionStore.get()!.idea.moves.map((m) => m.key)).toEqual(['calfRaise', 'squeeze', 'march']);
  });

  it('only draws a move that is exactly the one it knows', async () => {
    await her(['perimenopause']);
    ask.mockResolvedValue({ status: 'ok', workouts: [aiWorkout('c', 'Up and down', [aiMove('Squats'), aiMove('Squat and reach'), aiMove('Wall push-ups'), aiMove('March in place', '45 sec', 45)])] });
    await open(<WorkoutIdeasScreen />, older);
    await press('moves-ai-make', 'workout-idea-c-start');
    expect(workoutSessionStore.get()!.idea.moves.map((m) => [m.name, m.key])).toEqual([['Squats', 'squat'], ['Squat and reach', undefined], ['Wall push-ups', 'wallPush'], ['March in place', 'march']]);
    await screen.unmount();
    await render(<WorkoutPlayerScreen />);
    expect(drawnIds('move-figure-')).toEqual(['move-figure-squat']);
    await press('workout-play-next');
    expect(drawnIds('move-figure-')).toEqual([]);
    expect(words('workout-play-detail')).toBe('10 reps');
  });

  it('keeps her own workout ready when the AI has no more, or it did not work', async () => {
    await her(['perimenopause']);
    ask.mockResolvedValue({ status: 'limit', scope: 'daily' });
    await open(<WorkoutIdeasScreen />, older);
    expect(words('moves-ai-private')).not.toContain('pregnant');
    await press('moves-ai-make');
    expect(words('moves-ai-limit')).toContain('Your moves above are always here.');
    ask.mockResolvedValue({ status: 'fallback' });
    await press('moves-ai-make');
    expect(words('moves-ai-fallback')).toContain('Your moves above are ready');
    expect(screen.getByTestId('moves-start')).toBeTruthy();
  });
});

describe('the drawings', () => {
  it('shows her doing every move, and moving when a row is open', async () => {
    await her(['baby'], { plan: expecting(DUE.third), move: yes('expecting') });
    await open(<WorkoutIdeasScreen />, mama);
    const tiles = drawnIds('move-tile-');
    expect(tiles.length).toBeGreaterThan(6);
    // Only a picture: the row's name and its words say the same.
    expect(screen.queryAllByTestId(/^move-tile-/)).toEqual([]);
    expect(drawnIds('move-figure-')).toEqual([]);
    const key = tiles[0]!.replace('move-tile-', '');
    const move = STAGE_MOVES.find((m) => m.key === key)!;
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${move.en[0]}\\. `)));
    expect(drawnIds('move-figure-')).toEqual([`move-figure-${key}`]);
    expect(text()).toContain(move.en[1]);
  });

  it('draws her the way she is: a bump while it shows, and none for anyone else', async () => {
    const bumps: Record<string, number | undefined> = {};
    const starts = async (name: string, topics: HelpTopic[], who: typeof profile, over: Parameters<typeof her>[1]) => {
      await her(topics, over);
      await open(<WorkoutIdeasScreen />, who);
      await press('moves-start');
      bumps[name] = workoutSessionStore.get()!.her?.bump;
      await screen.unmount();
    };
    await starts('first', ['baby'], mama, { plan: expecting(DUE.first), move: yes('expecting') });
    await starts('second', ['baby'], mama, { plan: expecting(DUE.second), move: yes('expecting') });
    await starts('third', ['baby'], mama, { plan: expecting(DUE.third), move: yes('expecting') });
    await starts('born', ['baby'], mama, { plan: born(20), move: yes('born') });
    await starts('change', ['perimenopause'], older, {});
    expect(bumps).toEqual({ first: 0, second: 0.6, third: 1, born: 0, change: 0 });
    expectNothingSent();
  });

  it('stands still with Reduce Motion, once at the start and once where it goes', async () => {
    await her(['perimenopause']);
    await open(<WorkoutIdeasScreen />, older);
    await press('moves-start');
    await screen.unmount();
    const { idea } = workoutSessionStore.get()!;
    workoutSessionStore.set({ idea: { ...idea, moves: [{ name: 'Squats', detail: '10 reps', seconds: null, key: 'squat' }] }, madeForYou: false, startedAt: Date.now() });
    await setReduceMotion(false);
    await render(<WorkoutPlayerScreen />);
    await flush();
    const drawings = () => screen.getByTestId('move-figure-squat', { includeHiddenElements: true }).children.length;
    expect(drawings()).toBe(1);
    await screen.unmount();
    await setReduceMotion(true);
    await render(<WorkoutPlayerScreen />);
    await flush();
    expect(drawings()).toBe(2);
    await setReduceMotion(false);
  });

  it('counts down beside its button under a drawing, and leaves the usual workouts as they were', async () => {
    const idea = aiWorkout('x', 'Two moves', [{ name: 'March in place', detail: '45 sec', seconds: 45, key: 'march' }, { name: 'High knees', detail: '30 sec', seconds: 30 }]);
    workoutSessionStore.set({ idea: { ...idea, rounds: 1 }, madeForYou: false, startedAt: Date.now() });
    await cacheProfile(older);
    await render(<WorkoutPlayerScreen />);
    // The countdown says how long, so nothing else does.
    expect(screen.getByTestId('workout-play-left').props.children).toBe('0:45');
    expect(screen.queryByTestId('workout-play-detail')).toBeNull();
    expect(drawnIds('move-figure-')).toEqual(['move-figure-march']);
    await press('workout-play-next');
    expect(words('workout-play-detail')).toBe('30 sec');
    expect(drawnIds('move-figure-')).toEqual([]);
    await screen.unmount();
    await open(<WorkoutIdeasScreen />, man);
    expect(drawnIds('move-')).toEqual([]);
  });

  it('says halfway and last one only when they are', async () => {
    const moves = Array.from({ length: 9 }, (_, i) => aiMove(`Move ${i + 1}`));
    workoutSessionStore.set({ idea: { ...aiWorkout('n', 'Nine', moves), rounds: 1 }, madeForYou: false, startedAt: Date.now() });
    await cacheProfile(older);
    await render(<WorkoutPlayerScreen />);
    const said: number[][] = [[], []];
    for (let i = 1; i <= 9; i++) {
      if (text().includes('Halfway there')) said[0]!.push(i);
      if (text().includes('Last one.')) said[1]!.push(i);
      if (i < 9) await press('workout-play-next');
    }
    // Five of nine behind you, and the ninth.
    expect(said).toEqual([[6], [9]]);
  });
});

describe('doing it', () => {
  it('says how each move is done, keeps the warning signs at hand, and saves it under a name that says nothing', async () => {
    await her(['baby'], { plan: born(20), move: { ...yes('born'), minutes: 5 } });
    await open(<WorkoutIdeasScreen />, mama);
    await press('moves-start');
    expect(router.push).toHaveBeenCalledWith('/workout-play');
    await screen.unmount();
    await render(<WorkoutPlayerScreen />);
    const move = workoutSessionStore.get()!.idea.moves[0]!;
    expect(words('workout-play-how')).toBe(move.how);
    await press('workout-play-stop');
    expect(words('workout-play-stop-signs')).toContain('Bleeding that gets heavier');
    for (let i = 0; i < 40 && screen.queryByTestId('workout-play-next'); i++) await press('workout-play-next');
    expect(screen.queryByTestId('workout-play-stop')).toBeNull();
    await press('workout-play-log');
    const saved = JSON.stringify(outbox.ops().flatMap((op) => (op.kind === 'workout_insert' ? [op.workout] : [])));
    expect(saved).toContain('"date":"2026-11-30"');
    expect(saved).not.toMatch(/baby|birth|pregnan|heal|postpartum/i);
    expectNothingSent();
  });
});

describe('the way in', () => {
  it('is on Today with her other baby rows, once the first week is behind her', async () => {
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await openHome(mama);
    expect(words('baby-moves')).toBe('Your moves for today20 min. Strong all over.');
    expect(screen.queryByTestId('home-moves')).toBeNull();
    await press('baby-moves');
    expect(router.push).toHaveBeenCalledWith('/workout-ideas');
    await screen.unmount();
    await her(['baby'], { plan: born(3) });
    await openHome(mama);
    expect(screen.queryByTestId('baby-moves')).toBeNull();
    expectNothingSent();
  });

  it('has its own row on Today in perimenopause, and says so on a headache day', async () => {
    await her(['perimenopause']);
    await openHome(older);
    expect(words('home-moves')).toContain('Your moves for today');
    expect(screen.queryByTestId('baby-moves')).toBeNull();
    await screen.unmount();
    await her(['baby'], { plan: expecting(DUE.third), days: [{ date: TODAY, signs: ['swelling'] }] });
    await openHome(mama);
    expect(words('baby-moves')).toContain('Rest today, and see why.');
  });

  it('is on the help pages it belongs to, and where a workout is logged', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'perimenopause' });
    await her(['perimenopause']);
    await open(<HelpScreen />, older);
    expect(screen.getByTestId('help-moves')).toBeTruthy();
    await screen.unmount();
    await open(<WorkoutScreen />, older);
    expect(words('workout-ideas-open')).toContain('Moves for you');
    await screen.unmount();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'baby' });
    await her(['baby'], { plan: expecting(DUE.second) });
    await open(<HelpScreen />, mama);
    expect(screen.getByTestId('help-moves')).toBeTruthy();
  });

  it('changes nothing for a man, or for a woman without one of these stages', async () => {
    await her(['energy']);
    await openHome(profile);
    expect(screen.queryByTestId('home-moves')).toBeNull();
    expect(screen.queryByTestId('baby-moves')).toBeNull();
    await screen.unmount();
    for (const who of [man, profile]) {
      await open(<WorkoutIdeasScreen />, who);
      expect(screen.getByTestId('workout-ideas-make')).toBeTruthy();
      expect(screen.queryByTestId('moves-title')).toBeNull();
      await screen.unmount();
    }
  });

  it('does not bring a pregnancy back once she has put it away', async () => {
    await her(['baby'], { plan: { kind: 'ended' } as BabyPlan });
    await open(<WorkoutIdeasScreen />, mama);
    expect(screen.queryByTestId('moves-title')).toBeNull();
    expect(text()).not.toMatch(/pregnan|midwife/i);
  });
});

describe('what the phone keeps', () => {
  it('reads only answers it knows, and forgets them with the account', async () => {
    await AsyncStorage.setItem('net-ai/move/v1/user-1', JSON.stringify({ easyOn: ['knees', 'nonsense'], gear: 'band', cleared: { group: 'change', yes: true }, minutes: 900, place: 'moon' }));
    await act(async () => loadMove());
    expect(moveStore.get()).toEqual({ userId: 'user-1', easyOn: ['knees'], gear: [], cleared: null, minutes: null, place: 'home', wishes: [] });
    await act(async () => clearMove('user-1', { erase: true }));
    expect(await kept()).toBeNull();
  });
});
