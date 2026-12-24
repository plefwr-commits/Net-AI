import { type EatingOutDeps, handleEatingOut } from '../../supabase/functions/eating-out/handler.ts';
import type { EatingStyle } from '../../supabase/functions/_shared/core/personal.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const JPEG = `/9j/${'A'.repeat(400)}`;
const bowl = {
  name: 'Chicken burrito bowl',
  portion: '1 bowl',
  calories: 640,
  protein_g: 46,
  why: 'Chicken and beans stack up fast',
  power_ups: [{ name: 'Double chicken', adds: 'double chicken', calories: 180, protein_g: 32 }],
};
const tacos = { name: 'Steak tacos', portion: '3 tacos', calories: 570, protein_g: 36, why: 'Grilled steak in every bite', power_ups: [] };
const answer = (place: string, picks: unknown[]) => JSON.stringify({ place, picks });

function harness(replies: FakeReply[], options: { caller?: { userId: string; isGuest: boolean }; eating?: EatingStyle | null } = {}) {
  const caller = options.caller ?? { userId: 'u1', isGuest: false };
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const deps: EatingOutDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') ? caller : null),
    loadEating: async () => options.eating ?? null,
    usage,
    claude,
    textModel: 'text-model',
    visionModel: 'vision-model',
    track: () => async () => undefined,
    nowMs: () => Date.parse('2026-12-07T15:00:00Z'),
  };
  const call = (body: Record<string, unknown>, auth = true) =>
    handleEatingOut(
      new Request('https://x/eating-out', {
        method: 'POST',
        headers: auth ? { Authorization: 'Bearer t', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, claude, usage };
}

describe('Eating out (Edge Function)', () => {
  it('asks for orders that are safe in pregnancy, from the plan and nothing else (Better help 3)', async () => {
    const { call, claude } = harness([{ text: answer('Chipotle', [bowl]) }, { text: answer('Chipotle', [bowl]) }], { eating: { diet: 'any', avoid: [], expecting: true } });
    await call({ tz: 'America/Chicago', place: 'chipotle' });
    const content = JSON.stringify(claude.requests[0].messages);
    expect(content).toContain('They are pregnant or breastfeeding. Only suggest food that is safe in pregnancy');
    expect(content).not.toMatch(/due date|trimester|weeks pregnant/i);
  });

  it('turns a place into its protein orders, following how they eat, in one AI action', async () => {
    const { call, claude, usage } = harness([{ text: answer('Chipotle', [bowl, tacos]) }], { eating: { diet: 'any', avoid: ['dairy'], practices: ['halal'] } });
    const res = await call({ tz: 'America/Chicago', place: '  chipotle\n on 5th ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', place: 'Chipotle', picks: [bowl, tacos] });
    const request = claude.requests[0];
    expect(request.model).toBe('text-model');
    const content = JSON.stringify(request.messages);
    expect(content).toContain('Where they are eating: \\"chipotle on 5th\\"');
    expect(content).toContain('Never include: dairy.');
    expect(content).toContain('They eat halal');
    const system = JSON.stringify(request.system);
    expect(system).toContain('protein first');
    expect(system).toContain('Never suggest skipping sides');
    expect(usage.used('u1', 'user_daily', '2026-12-07')).toBe(1);
  });

  it('reads a menu photo with the vision model, only from the menu', async () => {
    const { call, claude } = harness([{ text: answer('Menu', [tacos]) }]);
    const res = await call({ tz: 'UTC', image_base64: JPEG });
    expect(res.body).toEqual({ status: 'ok', place: 'Menu', picks: [tacos] });
    expect(claude.requests[0].model).toBe('vision-model');
    const content = JSON.stringify(claude.requests[0].messages);
    expect(content).toContain('"type":"image"');
    expect(content).toContain('Pick only items on this menu');
    expect(content).not.toContain('Where they are eating');
  });

  it('retries a pick or power-up whose protein is more than its calories can hold, and power-ups that add none', async () => {
    const tooMuch = answer('Chipotle', [{ ...bowl, protein_g: 200, calories: 300 }]);
    const upTooMuch = answer('Chipotle', [{ ...bowl, power_ups: [{ name: 'Double chicken', adds: 'double chicken', calories: 20, protein_g: 32 }] }]);
    const noProtein = answer('Chipotle', [{ ...bowl, power_ups: [{ name: 'Add guac', adds: 'guac', calories: 230, protein_g: 0 }] }]);
    for (const bad of [tooMuch, upTooMuch, noProtein]) {
      const { call } = harness([{ text: bad }, { text: answer('Chipotle', [bowl]) }]);
      expect((await call({ tz: 'UTC', place: 'Chipotle' })).body).toEqual({ status: 'ok', place: 'Chipotle', picks: [bowl] });
    }
    const { call, usage } = harness([{ text: tooMuch }, { text: tooMuch }]);
    expect((await call({ tz: 'UTC', place: 'Chipotle' })).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-12-07')).toBe(0);
  });

  it('retries banned words anywhere in the answer', async () => {
    const { call } = harness([{ text: answer('Chipotle', [{ ...bowl, why: 'A guilt-free classic' }]) }, { text: answer('Chipotle', [bowl]) }]);
    expect((await call({ tz: 'UTC', place: 'Chipotle' })).body.picks).toEqual([bowl]);
  });

  it('counts toward the guest limit, needs a place or a real photo, and refuses callers who are not signed in', async () => {
    const guest = harness(Array.from({ length: 3 }, () => ({ text: answer('Chipotle', [bowl]) })), { caller: { userId: 'g1', isGuest: true } });
    for (let i = 0; i < 3; i++) expect((await guest.call({ tz: 'UTC', place: 'Chipotle' })).body.status).toBe('ok');
    expect((await guest.call({ tz: 'UTC', place: 'Chipotle' })).body).toEqual({ status: 'limit', scope: 'guest_lifetime' });

    const { call, claude } = harness([]);
    expect((await call({ tz: 'UTC', place: '' })).status).toBe(400);
    expect((await call({ tz: 'UTC', place: '1234' })).status).toBe(400);
    expect((await call({ tz: 'UTC' })).status).toBe(400);
    expect((await call({ tz: 'UTC', image_base64: 'not a jpeg' })).status).toBe(400);
    expect((await call({ tz: 'UTC', place: 'Chipotle' }, false)).status).toBe(401);
    expect(claude.requests).toHaveLength(0);
  });
});
