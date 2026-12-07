import type { BodyProfile } from '@core/types.ts';

import { type CoachChatDeps, handleCoachChat } from '../../supabase/functions/coach-chat/handler.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const profile: BodyProfile = {
  goal: 'lose',
  sex: 'female',
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
};

const answer = (reply = "You're at 60g of 112g. A tuna melt has 38g, so that nearly gets you there!", actions = ['log'], suggestions = ['Something faster?']) =>
  JSON.stringify({ reply, actions, suggestions });

function harness(replies: FakeReply[], caller = { userId: 'u1', isGuest: false }, who: (BodyProfile & { eating?: unknown }) | null = profile) {
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const deps: CoachChatDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') ? caller : null),
    loadProfile: async () => who as never,
    usage,
    claude,
    model: 'claude-haiku-5-5',
    track: () => async () => undefined,
    nowMs: () => Date.parse('2026-12-07T18:00:00Z'),
  };
  const call = (body: Record<string, unknown>, auth = true) =>
    handleCoachChat(
      new Request('https://x/coach-chat', {
        method: 'POST',
        headers: auth ? { Authorization: 'Bearer t', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, claude, usage };
}

const context = {
  dayPart: 'midday',
  proteinG: 60,
  proteinTargetG: 112,
  meals: 2,
  foodsToday: ['Greek yogurt bowl', 'Eggs on toast'],
  calories: { eaten: 900, max: 1590, mode: 'max' },
  streak: 6,
  loggedToday: true,
  level: 4,
  loggedDaysWeek: 1,
  proteinDaysWeek: 0,
  powerUpsWeek: 1,
  waterGlasses: 3,
};
const ask = (text = 'What should I have for lunch?', extra: Record<string, unknown> = {}) => ({
  tz: 'America/Chicago',
  context,
  messages: [
    { role: 'user', text: 'hey' },
    { role: 'coach', text: 'Hey! Ask me anything.' },
    { role: 'user', text },
  ],
  ...extra,
});

describe('Ask Coach (Edge Function)', () => {
  it('answers the last message from their day, in one AI action', async () => {
    const { call, claude, usage } = harness([{ text: answer() }]);
    const res = await call(ask());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      reply: "You're at 60g of 112g. A tuna melt has 38g, so that nearly gets you there!",
      actions: ['log'],
      suggestions: ['Something faster?'],
    });
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('It is the middle of the day (lunch time).');
    expect(prompt).toContain('Protein: 60g of their 112g target (52g to go).');
    expect(prompt).toContain('Meals logged today: 2 (Greek yogurt bowl; Eggs on toast).');
    expect(prompt).toContain('Calories: 900 eaten today, their max is 1590.');
    expect(prompt).toContain('Streak: 6 days, today already counts. Level 4.');
    expect(prompt).toContain('Them: What should I have for lunch?');
    expect(prompt).toContain('Coach: Hey! Ask me anything.');
    expect(prompt).not.toContain('pregnant');
    expect(JSON.stringify(claude.requests[0].system)).toContain('Never estimate calories burned');
    expect(usage.used('u1', 'user_daily', '2026-12-07')).toBe(1);
  });

  it('leaves calories out when Home is protein only', async () => {
    const { call, claude } = harness([{ text: answer() }]);
    await call(ask(undefined, { context: { ...context, calories: null } }));
    expect(JSON.stringify(claude.requests[0].messages)).not.toContain('Calories:');
  });

  it('follows how they eat, and is gentle for someone pregnant or breastfeeding', async () => {
    const { call, claude } = harness([{ text: answer() }], undefined, {
      ...profile,
      pregnantOrBreastfeeding: true,
      eating: { diet: 'vegetarian', avoid: ['peanuts'], focus: null, practices: [] },
    });
    await call(ask());
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('never talk about losing weight');
    expect(prompt).toContain('They eat vegetarian');
    expect(prompt).toContain('Never include: peanuts.');
  });

  it('retries an answer about burning food off, then falls back without using the action', async () => {
    const bad = answer('Have the cake, then burn it off on a run. You can burn off anything!');
    const { call, usage } = harness([{ text: bad }, { text: bad }]);
    expect((await call(ask('Can I have cake?'))).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-12-07')).toBe(0);
  });

  it('counts toward the guest limit, needs a message from them, and refuses callers who are not signed in', async () => {
    const guest = harness(Array.from({ length: 3 }, () => ({ text: answer() })), { userId: 'g1', isGuest: true });
    for (let i = 0; i < 3; i++) expect((await guest.call(ask())).body.status).toBe('ok');
    expect((await guest.call(ask())).body).toEqual({ status: 'limit', scope: 'guest_lifetime' });

    const { call, claude } = harness([]);
    expect((await call({ ...ask(), messages: [] })).status).toBe(400);
    expect((await call({ ...ask(), messages: [{ role: 'user', text: 'hi' }, { role: 'coach', text: 'hey' }] })).status).toBe(400);
    expect((await call(ask(), false)).status).toBe(401);
    expect(claude.requests).toHaveLength(0);

    const noProfile = harness([], undefined, null);
    expect((await noProfile.call(ask())).status).toBe(409);
  });
});
