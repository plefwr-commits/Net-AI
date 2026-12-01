import type { RecipeResult, SwapResult } from '@core/aiSchemas.ts';

import { cleanCraving, handleSwap, type SwapDeps } from '../../supabase/functions/swap/handler.ts';
import { handleSwapRecipe, type RecipeDeps, type StoredSwap } from '../../supabase/functions/swap-recipe/handler.ts';
import { MemoryUsageStore, ScriptedClaude, type FakeReply } from './fakes.ts';

const SWAP_ID = '7b0a1c2e-1111-4a5b-9c3d-123456789abc';

const swapReply: SwapResult = {
  original: { name: 'Oreo Blizzard, medium', portion: '1 medium', calories: 950, protein_g: 18, fiber_g: 1 },
  options: [
    { name: 'Cookies and cream protein shake', gain_line: '+25g protein, same cookies and cream hit', portion: '16 oz', calories: 380, protein_g: 43, fiber_g: 3 },
    { name: 'Greek yogurt cookie crumble bowl', gain_line: '+20g protein, same crunchy sweet hit', portion: '1 bowl', calories: 420, protein_g: 38, fiber_g: 4 },
    { name: 'Chocolate protein soft serve', gain_line: '+15g protein, same creamy chocolate hit', portion: '1 cup', calories: 350, protein_g: 33, fiber_g: 5 },
  ],
};

function swapHarness(replies: FakeReply[], insertFails = false, eating: SwapDeps['loadEating'] = undefined) {
  const claude = new ScriptedClaude(replies);
  const usage = new MemoryUsageStore();
  const saved: { craving: string; result: SwapResult }[] = [];
  const deps: SwapDeps = {
    authenticate: async () => ({ userId: 'u1', isGuest: false }),
    usage,
    swaps: {
      insertSwap: async (_u, craving, result) => {
        if (insertFails) throw new Error('db down');
        saved.push({ craving, result });
        return SWAP_ID;
      },
    },
    claude,
    model: 'claude-haiku-5-5',
    track: () => async () => {},
    nowMs: () => Date.parse('2026-11-30T18:00:00Z'),
    loadEating: eating,
  };
  const call = (body: Record<string, unknown>) =>
    handleSwap(new Request('https://x/swap', { method: 'POST', body: JSON.stringify(body) }), deps).then(async (r) => ({
      status: r.status,
      body: await r.json(),
    }));
  return { call, claude, usage, saved };
}

describe('Swap It (Edge Function)', () => {
  it('Stage 11: keeps the flips to their eating style', async () => {
    const { call, claude } = swapHarness([{ text: JSON.stringify(swapReply) }], false, async () => ({ diet: 'vegan', avoid: ['gluten'], focus: null }));
    await call({ tz: 'America/Chicago', craving: 'pepperoni pizza' });
    const prompt = JSON.stringify(claude.requests[0].messages);
    expect(prompt).toContain('Craving: pepperoni pizza');
    expect(prompt).toContain('They eat vegan: every suggestion must be vegan.');
    expect(prompt).toContain('Never include: gluten.');
  });

  it('returns three distinct better cards plus an estimate for the craving, and saves them', async () => {
    const { call, saved, usage } = swapHarness([{ text: JSON.stringify(swapReply) }]);
    const res = await call({ tz: 'America/Chicago', craving: '  Oreo   Blizzard ' });
    expect(res.body).toMatchObject({ status: 'ok', swap_id: SWAP_ID, original: { calories: 950 } });
    expect(res.body.options).toHaveLength(3);
    expect(saved[0].craving).toBe('Oreo Blizzard');
    expect(usage.used('u1', 'user_daily', '2026-11-30')).toBe(1);
  });

  it('rejects token snacks and "guilt-free" wording, then falls back to "Try another craving"', async () => {
    const tiny = { ...swapReply, options: swapReply.options.map((o, i) => (i === 0 ? { ...o, calories: 60 } : o)) };
    const guilty = { ...swapReply, options: swapReply.options.map((o, i) => (i === 1 ? { ...o, gain_line: 'Guilt-free and tasty' } : o)) };
    const { call, usage } = swapHarness([{ text: JSON.stringify(tiny) }, { text: JSON.stringify(guilty) }]);
    expect((await call({ craving: 'Oreo Blizzard' })).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-11-30')).toBe(0);
  });

  it('does not use an AI action when the swap cannot be saved', async () => {
    const { call, usage } = swapHarness([{ text: JSON.stringify(swapReply) }], true);
    expect((await call({ craving: 'Oreo Blizzard' })).body).toEqual({ status: 'fallback' });
    expect(usage.used('u1', 'user_daily', '2026-11-30')).toBe(0);
  });

  it('needs a real craving', async () => {
    const { call, claude } = swapHarness([]);
    expect((await call({ craving: ' ' })).status).toBe(400);
    expect((await call({ craving: 'x'.repeat(121) })).status).toBe(400);
    expect(claude.requests).toHaveLength(0);
    expect(cleanCraving('Oreo Blizzard')).toBe('Oreo Blizzard');
  });
});

const recipe: RecipeResult = {
  ingredients: ['1 scoop cookies and cream protein powder', '1 cup milk', '2 crushed chocolate sandwich cookies'],
  steps: ['Blend the protein powder, milk and ice.', 'Stir in the crushed cookies and serve.'],
};

function recipeHarness(replies: FakeReply[], stored: StoredSwap) {
  const claude = new ScriptedClaude(replies);
  const saved: [string, number, RecipeResult][] = [];
  const deps: RecipeDeps = {
    authenticate: async () => ({ userId: 'u1', isGuest: false }),
    store: {
      loadSwap: async (id) => (id === SWAP_ID ? stored : null),
      saveRecipe: async (id, option, r) => {
        saved.push([id, option, r]);
        stored.recipes[String(option)] = r;
      },
    },
    claude,
    model: 'claude-haiku-5-5',
  };
  const call = (body: Record<string, unknown>) =>
    handleSwapRecipe(new Request('https://x/swap-recipe', { method: 'POST', body: JSON.stringify(body) }), deps).then(async (r) => ({
      status: r.status,
      body: await r.json(),
    }));
  return { call, claude, saved };
}

describe('Swap recipe (Edge Function)', () => {
  it('generates a recipe on first tap, then serves it from the cache', async () => {
    const stored: StoredSwap = { userId: 'u1', options: swapReply.options, recipes: {} };
    const { call, claude, saved } = recipeHarness([{ text: JSON.stringify(recipe) }], stored);
    expect((await call({ swap_id: SWAP_ID, option: 0 })).body).toEqual({ status: 'ok', recipe, cached: false });
    expect(saved).toHaveLength(1);
    expect((await call({ swap_id: SWAP_ID, option: 0 })).body).toEqual({ status: 'ok', recipe, cached: true });
    expect(claude.requests).toHaveLength(1);
  });

  it("refuses someone else's swap and bad options", async () => {
    const { call } = recipeHarness([], { userId: 'someone-else', options: swapReply.options, recipes: {} });
    expect((await call({ swap_id: SWAP_ID, option: 0 })).status).toBe(404);
    expect((await call({ swap_id: SWAP_ID, option: 3 })).status).toBe(400);
    expect((await call({ swap_id: 'nope', option: 0 })).status).toBe(400);
  });

  it('falls back when the recipe cannot be generated', async () => {
    const { call } = recipeHarness([{ text: 'oops' }, { text: '{}' }], { userId: 'u1', options: swapReply.options, recipes: {} });
    expect((await call({ swap_id: SWAP_ID, option: 1 })).body).toEqual({ status: 'fallback' });
  });
});
