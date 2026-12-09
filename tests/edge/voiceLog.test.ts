import { handleVoiceLog, type VoiceLogDeps } from '../../supabase/functions/voice-log/handler.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const eggs = { food_name: 'Scrambled eggs', portion: '2 large', calories: 182, protein_g: 12.2, fiber_g: 0, plants: [] };
const toast = { food_name: 'Whole wheat toast', portion: '1 slice', calories: 80, protein_g: 4, fiber_g: 2, plants: ['whole wheat'] };
const latte = { food_name: 'Oat milk latte', portion: '12 fl oz', calories: 190, protein_g: 4, fiber_g: 1, plants: ['oat'] };
const answer = (items: unknown[]) => JSON.stringify({ items });

function harness(replies: FakeReply[], caller = { userId: 'u1', isGuest: false }) {
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const deps: VoiceLogDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') ? caller : null),
    usage,
    claude,
    model: 'claude-haiku-5-5',
    track: () => async () => undefined,
    nowMs: () => Date.parse('2026-12-07T15:00:00Z'),
  };
  const call = (body: Record<string, unknown>, auth = true) =>
    handleVoiceLog(
      new Request('https://x/voice-log', {
        method: 'POST',
        headers: auth ? { Authorization: 'Bearer t', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, claude, usage };
}

describe('Talk to log (Edge Function)', () => {
  it('turns what was said into foods, in one AI action', async () => {
    const { call, claude, usage } = harness([{ text: answer([eggs, toast, latte]) }]);
    const res = await call({ tz: 'America/Chicago', text: '  Two eggs,\n toast and an oat latte ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', items: [eggs, toast, latte] });
    expect(JSON.stringify(claude.requests[0].messages)).toContain('What they said: \\"Two eggs, toast and an oat latte\\"');
    const system = JSON.stringify(claude.requests[0].system);
    expect(system).toContain('speech recognition');
    expect(system).toContain('Never suggest skipping a meal');
    expect(usage.used('u1', 'user_daily', '2026-12-07')).toBe(1);
  });

  it('returns no items when nothing said was food', async () => {
    const { call } = harness([{ text: answer([]) }]);
    expect((await call({ tz: 'UTC', text: 'what a day honestly' })).body).toEqual({ status: 'ok', items: [] });
  });

  it("retries an item whose protein doesn't fit its calories, then falls back without using the action", async () => {
    const bad = answer([{ ...eggs, protein_g: 80, calories: 100 }]);
    const retried = harness([{ text: bad }, { text: answer([eggs]) }]);
    expect((await retried.call({ tz: 'UTC', text: 'two eggs' })).body).toEqual({ status: 'ok', items: [eggs] });

    const { call, usage } = harness([{ text: bad }, { text: bad }]);
    expect((await call({ tz: 'UTC', text: 'two eggs' })).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-12-07')).toBe(0);
  });

  it('retries banned words anywhere in the answer', async () => {
    const { call } = harness([{ text: answer([{ ...eggs, food_name: 'Guilt-free eggs' }]) }, { text: answer([eggs]) }]);
    expect((await call({ tz: 'UTC', text: 'two eggs' })).body).toEqual({ status: 'ok', items: [eggs] });
  });

  it('counts toward the guest limit, needs words, and refuses callers who are not signed in', async () => {
    const guest = harness(Array.from({ length: 3 }, () => ({ text: answer([eggs]) })), { userId: 'g1', isGuest: true });
    for (let i = 0; i < 3; i++) expect((await guest.call({ tz: 'UTC', text: 'two eggs' })).body.status).toBe('ok');
    expect((await guest.call({ tz: 'UTC', text: 'two eggs' })).body).toEqual({ status: 'limit', scope: 'guest_lifetime' });

    const { call, claude } = harness([]);
    expect((await call({ tz: 'UTC', text: '' })).status).toBe(400);
    expect((await call({ tz: 'UTC', text: '123' })).status).toBe(400);
    expect((await call({ tz: 'UTC' })).status).toBe(400);
    expect((await call({ tz: 'UTC', text: 'two eggs' }, false)).status).toBe(401);
    expect(claude.requests).toHaveLength(0);
  });
});
