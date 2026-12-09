import { handleScanPhoto, isUsableJpeg, type ScanPhotoDeps } from '../../supabase/functions/scan-photo/handler.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const JPEG = `/9j/${'A'.repeat(400)}`;

function harness(replies: FakeReply[], caller = { userId: 'u1', isGuest: false }) {
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const deps: ScanPhotoDeps = {
    authenticate: async () => caller,
    usage,
    claude,
    model: 'claude-sonnet-5-5',
    track: () => async () => {},
    nowMs: () => Date.parse('2026-11-30T18:00:00Z'),
  };
  const call = (body: Record<string, unknown>) =>
    handleScanPhoto(
      new Request('https://x/scan-photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, claude, usage };
}

const confident = JSON.stringify({
  confident: true,
  guesses: [{ food_name: 'Chicken burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42, fiber_g: 12, plants: ['black bean', 'brown rice', 'corn'] }],
});
const unsure = JSON.stringify({
  confident: false,
  guesses: [
    { food_name: 'Chicken curry', portion: '1 bowl', calories: 520, protein_g: 32, fiber_g: 4, plants: ['onion', 'tomato'] },
    { food_name: 'Lentil dal', portion: '1 bowl', calories: 380, protein_g: 18, fiber_g: 11, plants: ['lentil', 'onion'] },
    { food_name: 'Butter chicken', portion: '1 bowl', calories: 610, protein_g: 35, fiber_g: 2, plants: ['tomato'] },
  ],
});

describe('Photo scan (Edge Function)', () => {
  it('sends the image to the vision model and returns the guesses', async () => {
    const { call, claude } = harness([{ text: confident }]);
    const res = await call({ tz: 'America/Chicago', image_base64: JPEG });
    expect(res.body).toEqual({ status: 'ok', confident: true, guesses: [expect.objectContaining({ food_name: 'Chicken burrito bowl' })] });
    expect(claude.requests[0].model).toBe('claude-sonnet-5-5');
    expect(JSON.stringify(claude.requests[0].messages)).toContain('"type":"image"');
  });

  it('passes on low confidence with the top 3 guesses (the app shows them with a search box)', async () => {
    const { call } = harness([{ text: unsure }]);
    const res = await call({ tz: 'America/Chicago', image_base64: JPEG });
    expect(res.body.confident).toBe(false);
    expect(res.body.guesses).toHaveLength(3);
  });

  it('falls back after invalid output twice, without using an AI action', async () => {
    const { call, usage } = harness([{ text: 'not json' }, { text: '{"confident": true}' }]);
    expect((await call({ tz: 'America/Chicago', image_base64: JPEG })).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-11-30')).toBe(0);
  });

  it('counts toward the guest limit', async () => {
    const { call } = harness(Array.from({ length: 4 }, () => ({ text: confident })), { userId: 'g1', isGuest: true });
    for (let i = 0; i < 3; i++) expect((await call({ image_base64: JPEG })).body.status).toBe('ok');
    expect((await call({ image_base64: JPEG })).body).toEqual({ status: 'limit', scope: 'guest_lifetime' });
  });

  it('rejects anything that is not a resized JPEG, before any AI call', async () => {
    const { call, claude } = harness([]);
    expect((await call({ image_base64: 'iVBORw0KGgo' + 'A'.repeat(400) })).status).toBe(400);
    expect((await call({ image_base64: `/9j/${'A'.repeat(3_000_001)}` })).status).toBe(400);
    expect((await call({})).status).toBe(400);
    expect(claude.requests).toHaveLength(0);
    expect(isUsableJpeg(JPEG)).toBe(true);
  });
});
