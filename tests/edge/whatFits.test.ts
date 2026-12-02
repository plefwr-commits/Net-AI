import type { BodyProfile } from '@core/types.ts';

import { handleWhatFits, type WhatFitsDeps } from '../../supabase/functions/what-fits/handler.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const profile: BodyProfile = {
  goal: 'lose',
  sex: 'female',
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
}; // max 1,590, protein 112g

const suggestion = (calories: number, protein = 30) =>
  JSON.stringify({
    name: 'Greek yogurt bowl',
    portion: '1 cup',
    kind: 'snack',
    calories,
    protein_g: protein,
    ingredients: ['1 cup Greek yogurt', '1/2 cup berries'],
    steps: ['Spoon the yogurt into a bowl.', 'Top with the berries.'],
  });

function harness(replies: FakeReply[], caller = { userId: 'u1', isGuest: false }, who: BodyProfile = profile) {
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const events: string[] = [];
  const deps: WhatFitsDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') ? caller : null),
    loadProfile: async () => who,
    usage,
    claude,
    model: 'claude-haiku-5-5',
    track: () => async (event) => void events.push(event),
    nowMs: () => Date.parse('2026-11-30T21:00:00Z'), // 3pm in Chicago
  };
  const call = (body: Record<string, unknown>, auth = true) =>
    handleWhatFits(
      new Request('https://x/what-fits', {
        method: 'POST',
        headers: auth ? { Authorization: 'Bearer t', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, claude, usage, events };
}

describe('What fits next? (Edge Function)', () => {
  it('returns one suggestion that fits, leading with protein', async () => {
    const { call, claude } = harness([{ text: suggestion(220) }]);
    const res = await call({ tz: 'America/Chicago', eaten_kcal: 1000, eaten_protein_g: 60 });
    expect(res).toEqual({ status: 200, body: { status: 'ok', suggestion: expect.objectContaining({ protein_g: 30 }), at_max: false } });
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('Protein still to go today: 52 g.');
    expect(prompt).toContain('about 590 calories');
  });

  it("counts today's workout bonus as room, as Home shows it, within a ceiling", async () => {
    const { call, claude } = harness([{ text: suggestion(220) }]);
    const res = await call({ tz: 'America/Chicago', eaten_kcal: 1700, eaten_protein_g: 60, workout_bonus_kcal: 160 });
    expect(res.body.at_max).toBe(false); // 1,590 + 160 = 1,750
    expect(JSON.stringify(claude.requests[0].messages)).toContain('about 50 calories');

    const silly = harness([{ text: suggestion(220) }]);
    await silly.call({ tz: 'America/Chicago', eaten_kcal: 0, eaten_protein_g: 0, workout_bonus_kcal: 99_999 });
    expect(JSON.stringify(silly.claude.requests[0].messages)).toContain('about 4590 calories'); // capped at +3,000
  });

  it('retries a suggestion that does not fit the max, then falls back', async () => {
    const { call, usage } = harness([{ text: suggestion(900) }, { text: suggestion(800) }]);
    const res = await call({ tz: 'America/Chicago', eaten_kcal: 1000, eaten_protein_g: 60 });
    expect(res.body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-11-30')).toBe(0);
  });

  it('at or over the max still suggests something, flagged for the "At your max" line', async () => {
    const { call, claude } = harness([{ text: suggestion(120, 20) }]);
    const res = await call({ tz: 'America/Chicago', eaten_kcal: 1700, eaten_protein_g: 60 });
    expect(res.body).toMatchObject({ status: 'ok', at_max: true });
    expect(JSON.stringify(claude.requests[0].messages)).toContain('most protein-dense light option');
  });

  it('helps Gain users reach their target, never flagged as at max', async () => {
    // Gain: target 2,290.
    const { call, claude } = harness([{ text: suggestion(600, 35) }], undefined, { ...profile, goal: 'gain' });
    const res = await call({ tz: 'America/Chicago', eaten_kcal: 1500, eaten_protein_g: 60 });
    expect(res.body).toMatchObject({ status: 'ok', at_max: false });
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('reach a calorie target: about 790 calories to go');
    const over = harness([{ text: suggestion(600, 35) }], undefined, { ...profile, goal: 'gain' });
    expect((await over.call({ tz: 'America/Chicago', eaten_kcal: 3000 })).body).toMatchObject({ at_max: false });
  });

  it('uses an AI action, and the guest limit after 3', async () => {
    const replies = Array.from({ length: 4 }, () => ({ text: suggestion(200) }));
    const { call, events } = harness(replies, { userId: 'g1', isGuest: true });
    for (let i = 0; i < 3; i++) expect((await call({ tz: 'America/Chicago' })).body.status).toBe('ok');
    expect((await call({ tz: 'America/Chicago' })).body).toEqual({ status: 'limit', scope: 'guest_lifetime' });
    expect(events).toEqual(['guest_scan_used', 'guest_scan_used', 'guest_scan_used', 'ai_limit_hit']);
  });

  it('refuses callers who are not signed in', async () => {
    const { call } = harness([]);
    expect((await call({}, false)).status).toBe(401);
  });

  it('Stage 11: follows their eating style and focus, and never sees their name', async () => {
    const claude = new ScriptedClaude([{ text: suggestion(220) }]);
    const deps: WhatFitsDeps = {
      authenticate: async () => ({ userId: 'u1', isGuest: false }),
      loadProfile: async () => ({ ...profile, eating: { diet: 'vegetarian', avoid: ['nuts', 'dairy'], focus: 'strength' } }),
      usage: new MemoryUsageStore(),
      claude,
      model: 'claude-haiku-5-5',
      track: () => async () => {},
      nowMs: () => Date.parse('2026-11-30T21:00:00Z'),
    };
    await handleWhatFits(new Request('https://x/what-fits', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify({ tz: 'America/Chicago' }) }), deps);
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('They eat vegetarian: every suggestion must be vegetarian.');
    expect(prompt).toContain('Never include: nuts, dairy.');
    expect(prompt).toContain('What matters most to them: strength.');
  });
});

describe('what the app learned (Stage 21)', () => {
  it('leans the suggestion toward proteins they love', async () => {
    const { call, claude } = harness([{ text: suggestion(220) }]);
    await call({ tz: 'America/Chicago', eaten_kcal: 1000, eaten_protein_g: 60, taste: { proteins: ['greek_yogurt'], styles: [] } });
    expect(JSON.stringify(claude.requests[0].messages)).toContain('Proteins they log most and enjoy: Greek yogurt.');
  });
});
