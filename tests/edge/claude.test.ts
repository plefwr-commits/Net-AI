import { photoScanSpec, swapSpec, whatFitsSpec } from '@core/aiSchemas.ts';
import {
  buildRequest,
  callStructured,
  DEFAULT_MODELS,
  MAX_ATTEMPTS,
  resolveModel,
  SERVER_FALLBACK_BETA,
  type StructuredCall,
} from '../../supabase/functions/_shared/claude.ts';
import { type FakeReply, ScriptedClaude } from './fakes.ts';

const EM_DASH = String.fromCodePoint(0x2014);
const CHOCOLATE = String.fromCodePoint(0x1f36b);

const HOW = { ingredients: ['1 cup Greek yogurt'], steps: ['Spoon it into a bowl.'] };
const goodWhatFits = JSON.stringify({ name: 'Greek yogurt bowl', portion: '1 cup', kind: 'snack', calories: 220, protein_g: 30, ...HOW });

function call(replies: FakeReply[], over: Partial<StructuredCall<unknown>> = {}) {
  const api = new ScriptedClaude(replies);
  const params: StructuredCall<unknown> = {
    api,
    model: 'claude-haiku-5-5',
    spec: whatFitsSpec as StructuredCall<unknown>['spec'],
    system: 'test',
    content: [{ type: 'text', text: 'hi' }],
    maxTokens: 1024,
    timeoutMs: 5000,
    ...over,
  };
  return { api, run: () => callStructured(params) };
}

describe('invalid Claude JSON: one retry, then the fallback', () => {
  it('returns the first valid response without retrying', async () => {
    const { api, run } = call([{ text: goodWhatFits }]);
    await expect(run()).resolves.toMatchObject({ ok: true, attempts: 1 });
    expect(api.requests).toHaveLength(1);
  });

  it('retries once after invalid JSON and succeeds', async () => {
    const { api, run } = call([{ text: '{"name": "Greek yog' }, { text: goodWhatFits }]);
    const result = await run();
    expect(result).toMatchObject({ ok: true, attempts: 2, value: { protein_g: 30 } });
    expect(api.requests).toHaveLength(2);
  });

  it('gives up after the retry so the screen shows its fallback', async () => {
    const { api, run } = call([{ text: 'not json' }, { text: '{"also": "wrong"}' }, { text: goodWhatFits }]);
    const result = await run();
    expect(result).toEqual({ ok: false, attempts: 2, failures: ['invalid_json', 'schema'] });
    expect(api.requests).toHaveLength(MAX_ATTEMPTS);
  });

  it('treats schema problems, rule breaks, banned phrases, refusals and API errors as failed attempts', async () => {
    const badRange = JSON.stringify({ name: 'Bar', portion: '1', kind: 'snack', calories: 5, protein_g: 10 });
    const banned = JSON.stringify({ name: 'Guilt-free bar', portion: '1 bar', kind: 'snack', calories: 200, protein_g: 20, ...HOW });
    const sameSwaps = JSON.stringify({
      original: { name: 'Blizzard', portion: '1 medium', calories: 950, protein_g: 18, fiber_g: 1 },
      options: [0, 1, 2].map(() => ({ name: 'Shake', gain_line: '+20g protein', portion: '1', calories: 300, protein_g: 40, fiber_g: 3 })),
    });
    const apiError = Object.assign(new Error('overloaded'), { status: 529 });
    expect((await call([{ text: badRange }, { text: banned }]).run()).ok).toBe(false);
    expect((await call([{ text: sameSwaps }, { text: sameSwaps }], { spec: swapSpec as never }).run())).toMatchObject({
      ok: false,
      failures: ['rules', 'rules'],
    });
    expect((await call([{ error: apiError }, { text: '', stop_reason: 'refusal' }]).run())).toMatchObject({
      ok: false,
      failures: ['api_error', 'refusal'],
    });
    expect((await call([{ text: goodWhatFits.slice(0, 20), stop_reason: 'max_tokens' }, { text: goodWhatFits }]).run()).ok).toBe(true);
    // The API gave up on the schema: even readable text is thrown away and asked for again.
    const gaveUp = 'schema_enforcement_failed' as unknown as 'end_turn';
    expect(await call([{ text: goodWhatFits, stop_reason: gaveUp }, { text: goodWhatFits, stop_reason: gaveUp }]).run()).toMatchObject({
      ok: false,
      failures: ['schema', 'schema'],
    });
  });

  it('cleans em dashes and emoji without a retry', async () => {
    const text = JSON.stringify({
      name: `Protein shake ${CHOCOLATE}`,
      portion: '1 bottle',
      kind: 'snack',
      calories: 200,
      protein_g: 30,
      ...HOW,
    }).replace('shake', `shake${EM_DASH}chocolate`);
    const { api, run } = call([{ text }]);
    const result = await run();
    expect(result).toMatchObject({ ok: true, attempts: 1, value: { name: 'Protein shake, chocolate' } });
    expect(api.requests).toHaveLength(1);
  });

  it('allows words banned only in app copy (left, remaining, budget, goal)', async () => {
    const text = JSON.stringify({ name: 'Leftover chili', portion: 'Remaining half bowl', kind: 'meal', calories: 400, protein_g: 28, ...HOW });
    expect((await call([{ text }]).run()).ok).toBe(true);
  });

  it('accepts unsure photo scans with up to 3 guesses', async () => {
    const unsure = JSON.stringify({
      confident: false,
      guesses: [
        { food_name: 'Chicken curry', portion: '1 bowl', calories: 520, protein_g: 32, fiber_g: 4, plants: ['onion', 'tomato'] },
        { food_name: 'Lentil dal', portion: '1 bowl', calories: 380, protein_g: 18, fiber_g: 11, plants: ['lentil', 'onion'] },
        { food_name: 'Butter chicken', portion: '1 bowl', calories: 610, protein_g: 35, fiber_g: 2, plants: ['tomato'] },
      ],
    });
    const result = await call([{ text: unsure }], { spec: photoScanSpec as never, model: 'claude-sonnet-5-5' }).run();
    expect(result).toMatchObject({ ok: true, value: { confident: false } });
  });
});

describe('request shape', () => {
  it('asks for structured JSON at low effort, with server-side fallback and no SDK retries', async () => {
    const { api, run } = call([{ text: goodWhatFits }]);
    await run();
    const req = api.requests[0];
    expect(req.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } });
    expect(req.betas).toEqual([SERVER_FALLBACK_BETA]);
    expect(req.fallbacks).toBe('default');
    expect(api.options[0]).toEqual({ timeout: 5000, maxRetries: 0 });
  });

  it('sends a JSON schema with no unsupported constraints', () => {
    const req = buildRequest({
      api: new ScriptedClaude([]),
      model: 'm',
      spec: swapSpec,
      system: '',
      content: [],
      maxTokens: 1,
      timeoutMs: 1,
    });
    const json = JSON.stringify(req.output_config?.format);
    expect(json).toContain('"additionalProperties":false');
    expect(json).not.toMatch(/minimum|maximum|minLength|maxLength|minItems|maxItems/);
  });
});

describe('models', () => {
  it('uses two env vars with defaults', () => {
    const none = () => undefined;
    expect(resolveModel('vision', none)).toBe('claude-sonnet-5-5');
    expect(resolveModel('text', none)).toBe('claude-haiku-5-5');
    expect(DEFAULT_MODELS).toEqual({ vision: 'claude-sonnet-5-5', text: 'claude-haiku-5-5' });
    const env: Record<string, string> = { CLAUDE_MODEL_VISION: 'claude-opus-5-5', CLAUDE_MODEL_TEXT: ' ' };
    expect(resolveModel('vision', (k) => env[k])).toBe('claude-opus-5-5');
    expect(resolveModel('text', (k) => env[k])).toBe('claude-haiku-5-5');
  });
});
