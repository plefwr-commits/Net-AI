import { WORKOUT_IDEA_COUNT, workoutIdeasSpec } from '@core/aiSchemas.ts';
import type { BodyProfile } from '@core/types.ts';

import { handleWorkoutIdeas, type WorkoutIdeasDeps } from '../../supabase/functions/workout-ideas/handler.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const profile: BodyProfile = {
  goal: 'lose',
  sex: 'female',
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
};

const workout = (name: string, seconds = 40, rounds = 3) => ({
  name,
  hook: 'Strong legs, no gear',
  activity: 'hiit',
  intensity: 'moderate',
  rounds,
  moves: [
    { name: 'Squats', detail: '15 reps', seconds: 0 },
    { name: 'Plank', detail: `${seconds} sec`, seconds },
  ],
});
const set = (names = ['Leg burner', 'Core blast', 'Couch cardio'], seconds = 40, rounds = 3) => JSON.stringify({ workouts: names.map((n) => workout(n, seconds, rounds)) });

function harness(replies: FakeReply[], caller = { userId: 'u1', isGuest: false }, who: BodyProfile = profile) {
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const deps: WorkoutIdeasDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') ? caller : null),
    loadProfile: async () => who,
    usage,
    claude,
    model: 'claude-haiku-5-5',
    track: () => async () => undefined,
    nowMs: () => Date.parse('2026-12-02T18:00:00Z'),
  };
  const call = (body: Record<string, unknown>, auth = true) =>
    handleWorkoutIdeas(
      new Request('https://x/workout-ideas', {
        method: 'POST',
        headers: auth ? { Authorization: 'Bearer t', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, claude, usage };
}

const ask = { tz: 'America/Chicago', minutes: 20, place: 'home', focus: 'strength' };

describe('the workout ideas shape', () => {
  it('is three different workouts that fit the time', () => {
    expect(WORKOUT_IDEA_COUNT).toBe(3);
    expect(workoutIdeasSpec(20).check?.(JSON.parse(set()))).toBeNull();
    expect(workoutIdeasSpec(20).check?.(JSON.parse(set(['Same', 'same ', 'Other'])))).toBe('workouts are not distinct');
    expect(workoutIdeasSpec(10).check?.(JSON.parse(set(undefined, 600, 2)))).toBe('Leg burner runs too long'); // 20 timed minutes for 10
  });
});

describe('Workout ideas (Edge Function)', () => {
  it('builds three workouts for the time, place and focus, in one AI action', async () => {
    const { call, claude, usage } = harness([{ text: set() }]);
    const res = await call({ ...ask, note: 'Only a pair of dumbbells' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.workouts).toHaveLength(3);
    expect(res.body.workouts[0]).toMatchObject({ name: 'Leg burner', activity: 'hiit', rounds: 3 });
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('Time: 20 minutes.');
    expect(prompt).toContain('Place: home.');
    expect(prompt).toContain('Focus: strength.');
    expect(prompt).toContain('Their plan: losing weight.');
    expect(prompt).toContain('Only a pair of dumbbells');
    expect(prompt).not.toContain('pregnant');
    expect(usage.used('u1', 'user_daily', '2026-12-02')).toBe(1);
  });

  it('asks for gentle moves only for someone pregnant or breastfeeding', async () => {
    const { call, claude } = harness([{ text: set() }], undefined, { ...profile, pregnantOrBreastfeeding: true });
    await call(ask);
    expect(JSON.stringify(claude.requests[0].messages)).toContain('only gentle, low-impact moves');
  });

  it('retries workouts that run too long, then falls back without using the action', async () => {
    const { call, usage } = harness([{ text: set(undefined, 1000, 2) }, { text: set(undefined, 1000, 2) }]);
    expect((await call(ask)).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-12-02')).toBe(0);
  });

  it('counts toward the guest limit, checks what it is asked, and refuses callers who are not signed in', async () => {
    const guest = harness(Array.from({ length: 3 }, () => ({ text: set() })), { userId: 'g1', isGuest: true });
    for (let i = 0; i < 3; i++) expect((await guest.call(ask)).body.status).toBe('ok');
    expect((await guest.call(ask)).body).toEqual({ status: 'limit', scope: 'guest_lifetime' });

    const { call } = harness([]);
    expect((await call({ ...ask, place: 'moon' })).status).toBe(400);
    expect((await call({ ...ask, minutes: 2 })).status).toBe(400);
    expect((await call({ ...ask, focus: 'naps' })).status).toBe(400);
    expect((await call(ask, false)).status).toBe(401);
  });
});

describe('what the app learned (Stage 21)', () => {
  it('builds on how they usually move', async () => {
    const { call, claude } = harness([{ text: set() }]);
    await call({ ...ask, taste: { move: 'run', moveMinutes: 30, proteins: [] } });
    expect(JSON.stringify(claude.requests[0].messages)).toContain('They usually do: run, about 30 minutes.');
  });
});
