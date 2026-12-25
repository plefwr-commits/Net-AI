// Stage 53: Claude answers in the language the person reads. The phone sends
// `lang` with every AI request; the Spanish rules ride on the system prompt,
// the Spanish versions of the banned phrases are caught like the English ones,
// and Spanish answers get a little more room in each text limit.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { BodyProfile } from '@core/types.ts';
import { aiLanguage, SPANISH_RULES, withLanguage } from '@core/aiLanguage.ts';
import { findBannedAiPhrase } from '@core/aiText.ts';
import { roomier, s, validate } from '@core/schema.ts';

import { buildRequest, parseStructured, SPANISH_TEXT_ROOM } from '../../supabase/functions/_shared/claude.ts';
import { handleWhatFits, type WhatFitsDeps } from '../../supabase/functions/what-fits/handler.ts';
import { MemoryUsageStore, ScriptedClaude } from './fakes.ts';

describe('the answer language', () => {
  it('is Spanish only when asked for, English otherwise', () => {
    expect(aiLanguage('es')).toBe('es');
    for (const raw of ['en', 'ES', 'fr', undefined, null, 3, { es: true }]) expect(aiLanguage(raw)).toBe('en');
  });

  it('adds the Spanish rules to the system prompt, and leaves English alone', () => {
    expect(withLanguage('House rules.', 'en')).toBe('House rules.');
    expect(withLanguage('House rules.', undefined)).toBe('House rules.');
    expect(withLanguage('House rules.', 'es')).toBe(`House rules.\n\n${SPANISH_RULES}`);
    expect(SPANISH_RULES).toMatch(/tú/);
    expect(SPANISH_RULES).toMatch(/JSON key/);
    expect(SPANISH_RULES).not.toMatch(/—/);
  });

  it('catches the Spanish banned phrases like the English ones', () => {
    expect(findBannedAiPhrase('Un postre sin culpa')).toBe('sin culpa');
    expect(findBannedAiPhrase('Tu día de trampa')).toBe('trampa');
    expect(findBannedAiPhrase('No hay comidas malas')).toBe('comida mala');
    expect(findBannedAiPhrase('Pollo con arroz y frijoles')).toBeNull();
  });

  it('gives Spanish answers a quarter more room, and only text limits', () => {
    const shape = s.object({ name: s.string({ minLength: 1, maxLength: 40 }), kcal: s.integer({ min: 0, max: 900 }), list: s.array(s.string({ maxLength: 10 }), { maxItems: 2 }) });
    const roomy = roomier(shape, SPANISH_TEXT_ROOM);
    const long = { name: 'x'.repeat(48), kcal: 900, list: ['y'.repeat(12)] };
    expect(validate(shape, long)).toHaveLength(2);
    expect(validate(roomy, long)).toEqual([]);
    expect(validate(roomy, { ...long, kcal: 901 })).toHaveLength(1);
    expect(validate(roomy, { ...long, list: ['a', 'b', 'c'] })).toHaveLength(1);
  });

  it('parses a long Spanish answer that English limits would refuse', () => {
    const spec = { name: 'demo', schema: s.object({ hook: s.string({ minLength: 1, maxLength: 20 }) }) };
    const text = JSON.stringify({ hook: 'Proteína en diez minutos' });
    expect(parseStructured(spec, text)).toEqual({ ok: false, failure: 'schema', detail: expect.stringContaining('too long') });
    expect(parseStructured(spec, text, 'es')).toEqual({ ok: true, value: { hook: 'Proteína en diez minutos' }, model: '' });
  });

  it('sends the Spanish rules in the request only for Spanish', () => {
    const base = { api: { create: async () => ({}) as never }, model: 'm', spec: { name: 'demo', schema: s.object({}) }, system: 'Rules.', content: [], maxTokens: 10, timeoutMs: 10 };
    expect(buildRequest(base).system).toBe('Rules.');
    expect(buildRequest({ ...base, lang: 'es' }).system).toContain(SPANISH_RULES);
  });
});

describe('What fits next in Spanish (end to end)', () => {
  const profile: BodyProfile = { goal: 'lose', sex: 'female', birthDate: '1996-06-15', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false };
  const reply = JSON.stringify({
    name: 'Tazón de yogur griego con frutos rojos y almendras',
    portion: '1 taza',
    kind: 'snack',
    calories: 240,
    protein_g: 28,
    ingredients: ['1 taza de yogur griego natural', '1/2 taza de frutos rojos'],
    steps: ['Sirve el yogur en un tazón.', 'Agrega los frutos rojos encima.'],
  });

  function run(lang: unknown) {
    const claude = new ScriptedClaude([{ text: reply }]);
    const deps: WhatFitsDeps = {
      authenticate: async () => ({ userId: 'u1', isGuest: false }),
      loadProfile: async () => profile,
      usage: new MemoryUsageStore(),
      claude,
      model: 'claude-haiku-5-5',
      track: () => async () => {},
      nowMs: () => Date.parse('2026-11-30T21:00:00Z'),
    };
    const req = new Request('https://x/what-fits', {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tz: 'America/Chicago', eaten_kcal: 1000, eaten_protein_g: 60, lang }),
    });
    return handleWhatFits(req, deps).then(async (r) => ({ body: await r.json(), system: String(claude.requests[0]?.system) }));
  }

  it('asks in Spanish and returns the Spanish suggestion', async () => {
    const { body, system } = await run('es');
    expect(system).toContain(SPANISH_RULES);
    expect(body).toEqual({ status: 'ok', suggestion: expect.objectContaining({ name: 'Tazón de yogur griego con frutos rojos y almendras', kind: 'snack' }), at_max: false });
  });

  it('stays English without a language', async () => {
    const { system } = await run(undefined);
    expect(system).not.toContain(SPANISH_RULES);
  });
});

describe('every AI request carries the language', () => {
  const root = join(__dirname, '..', '..');
  const read = (path: string) => readFileSync(join(root, path), 'utf8');

  it('in every Edge Function that calls Claude', () => {
    const dirs = readdirSync(join(root, 'supabase/functions')).filter((d) => !d.startsWith('_') && !d.includes('.'));
    const calling = dirs.filter((d) => read(`supabase/functions/${d}/handler.ts`).includes('callStructured('));
    expect(calling.length).toBeGreaterThanOrEqual(10);
    for (const d of calling) expect([d, read(`supabase/functions/${d}/handler.ts`).includes('lang: aiLanguage(body.lang)')]).toEqual([d, true]);
  });

  it('from every place on the phone that asks Claude', () => {
    const AI = ['scan-photo', 'coach-chat', 'voice-log', 'workout-ideas', 'eating-out', 'menu-scan', 'what-fits', 'recipe-link', 'meal-ideas', 'swap', 'swap-recipe'];
    const files = ['src/log/api.ts', 'src/coach/coachChat.ts', 'src/voice/voiceRead.ts', 'src/workouts/workoutIdeasApi.ts', 'src/eatingOut/eatingOutRead.ts', 'src/menu/menuScan.ts', 'src/home/whatFitsApi.ts', 'src/cook/recipeLink.ts', 'src/ideas/ideasApi.ts', 'src/swap/api.ts'];
    const all = files.map(read).join('\n');
    for (const name of AI) expect([name, all.includes(`invoke('${name}'`)]).toEqual([name, true]);
    for (const f of files) expect([f, (read(f).match(/lang: currentLanguage\(\)/g) ?? []).length]).toEqual([f, f === 'src/swap/api.ts' ? 2 : 1]);
  });
});
