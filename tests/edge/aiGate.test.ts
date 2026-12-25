import {
  AI_LIMIT_SCOPES,
  aiActionsUsed,
  aiLimitPolicy,
  type AiPlan,
  canUseAiAction,
  countingScope,
  COUNTED_AI_ACTIONS,
  FREE_AI_ACTIONS_PER_DAY,
  GUEST_AI_ACTIONS_TOTAL,
  isAiLimitScope,
  limitMessageKey,
  USER_AI_ACTIONS_PER_DAY,
} from '@core/aiLimits.ts';
import { runCountedAiAction, rpcUsageStore, type AiCaller } from '../../supabase/functions/_shared/aiGate.ts';
import type { StructuredResult } from '../../supabase/functions/_shared/claude.ts';
import { copy } from '@/copy/en-US.ts';
import { MemoryUsageStore } from './fakes.ts';

const ok: StructuredResult<string> = { ok: true, value: 'suggestion', attempts: 1, model: 'm' };
const failed: StructuredResult<string> = { ok: false, failures: ['invalid_json', 'invalid_json'], attempts: 2 };

function harness() {
  const store = new MemoryUsageStore();
  const events: [string, Record<string, unknown>][] = [];
  const run = (caller: AiCaller, result: StructuredResult<string> | Error = ok) =>
    runCountedAiAction({
      store,
      caller,
      action: 'photo_scan',
      call: async () => {
        if (result instanceof Error) throw result;
        return result;
      },
      track: async (event, props) => {
        events.push([event, props]);
      },
    });
  return { store, events, run };
}

const guest = (localDate = '2026-11-30'): AiCaller => ({ userId: 'guest-1', isGuest: true, localDate });
const user = (localDate = '2026-11-30'): AiCaller => ({ userId: 'user-1', isGuest: false, localDate });

describe('AI limits', () => {
  it('guests get 3 AI actions per install, across days', async () => {
    const { run, events } = harness();
    expect((await run(guest('2026-11-28'))).status).toBe('ok');
    expect((await run(guest('2026-11-29'))).status).toBe('ok');
    expect((await run(guest('2026-11-30'))).status).toBe('ok');
    expect(await run(guest('2026-12-05'))).toEqual({ status: 'limit', scope: 'guest_lifetime' });
    expect(GUEST_AI_ACTIONS_TOTAL).toBe(3);
    expect(events.filter(([e]) => e === 'guest_scan_used')).toHaveLength(3);
    expect(events.at(-1)?.[0]).toBe('ai_limit_hit');
  });

  it('signed-in users get 40 per day, and a new day resets it', async () => {
    const { run, events } = harness();
    for (let i = 0; i < USER_AI_ACTIONS_PER_DAY; i++) expect((await run(user())).status).toBe('ok');
    expect(await run(user())).toEqual({ status: 'limit', scope: 'user_daily' });
    expect((await run(user('2026-12-01'))).status).toBe('ok');
    expect(events.some(([e]) => e === 'guest_scan_used')).toBe(false);
  });

  it('failed calls do not count', async () => {
    const { run, store } = harness();
    expect(await run(guest(), failed)).toEqual({ status: 'fallback' });
    expect(await run(guest(), new Error('network'))).toEqual({ status: 'fallback' });
    expect(store.used('guest-1', 'guest_lifetime', '2026-11-30')).toBe(0);
    for (let i = 0; i < 3; i++) expect((await run(guest())).status).toBe('ok');
    expect((await run(guest())).status).toBe('limit');
  });

  it('a limit hit does not call Claude', async () => {
    const { store } = harness();
    let calls = 0;
    for (let i = 0; i < 3; i++) await store.reserve('guest-1', '2026-11-30', 'guest_lifetime', 3);
    const outcome = await runCountedAiAction({
      store,
      caller: guest(),
      action: 'swap',
      call: async () => {
        calls += 1;
        return ok;
      },
      track: async () => {},
    });
    expect(outcome.status).toBe('limit');
    expect(calls).toBe(0);
  });

  it('counts photo scans, swaps, What fits next, meal idea decks and workout ideas together; recipes are not counted', () => {
    expect([...COUNTED_AI_ACTIONS]).toEqual(['photo_scan', 'swap', 'what_fits', 'meal_ideas', 'workout_ideas', 'coach_chat', 'voice_log', 'eating_out', 'recipe_link', 'menu_scan']);
  });

  it('pure limit helpers agree with the gate', () => {
    const rows = [
      { usageDate: '2026-11-29', count: 2 },
      { usageDate: '2026-11-30', count: 1 },
    ];
    expect(aiActionsUsed(rows, aiLimitPolicy(true), '2026-11-30')).toBe(3);
    expect(canUseAiAction(rows, true, '2026-11-30')).toBe(false);
    expect(aiActionsUsed(rows, aiLimitPolicy(false), '2026-11-30')).toBe(1);
    expect(canUseAiAction(rows, false, '2026-11-30')).toBe(true);
  });

  it('maps each limit to its exact message', () => {
    expect(copy.ai[limitMessageKey('guest_lifetime')]).toBe('Sign up free to keep scanning.');
    expect(copy.ai[limitMessageKey('user_daily')]).toBe("You've hit today's AI limit. Search and barcode still work.");
  });
});

describe('AI limits with Net AI Plus (Stage 50)', () => {
  function planned(plan: AiPlan | Error) {
    const h = harness();
    h.store.plan = async () => {
      if (plan instanceof Error) throw plan;
      return plan;
    };
    return h;
  }

  it('gives the free plan 5 a day once Plus is live, and a new day brings them back', async () => {
    const { run } = planned('free');
    for (let i = 0; i < FREE_AI_ACTIONS_PER_DAY; i++) expect((await run(user())).status).toBe('ok');
    expect(await run(user())).toEqual({ status: 'limit', scope: 'free_daily' });
    expect((await run(user('2026-12-01'))).status).toBe('ok');
    expect(FREE_AI_ACTIONS_PER_DAY).toBe(5);
  });

  it('keeps 40 a day on Plus, guests included', async () => {
    const { run, events } = planned('plus');
    for (let i = 0; i < USER_AI_ACTIONS_PER_DAY; i++) expect((await run(guest())).status).toBe('ok');
    expect(await run(guest())).toEqual({ status: 'limit', scope: 'user_daily' });
    expect(events.filter(([e]) => e === 'guest_scan_used')).toHaveLength(USER_AI_ACTIONS_PER_DAY);
  });

  it('never takes AI away when the plan cannot be read', async () => {
    const { run } = planned(new Error('db down'));
    for (let i = 0; i < FREE_AI_ACTIONS_PER_DAY + 1; i++) expect((await run(user())).status).toBe('ok');
  });

  it('keeps everyone signed in at 40 until Plus is live', async () => {
    const { run } = planned('open');
    for (let i = 0; i < FREE_AI_ACTIONS_PER_DAY + 1; i++) expect((await run(user())).status).toBe('ok');
    expect(aiLimitPolicy(false, 'open')).toEqual({ scope: 'user_daily', limit: USER_AI_ACTIONS_PER_DAY });
    expect(aiLimitPolicy(true, 'open')).toEqual({ scope: 'guest_lifetime', limit: GUEST_AI_ACTIONS_TOTAL });
    expect(aiLimitPolicy(true, 'free')).toEqual({ scope: 'guest_lifetime', limit: GUEST_AI_ACTIONS_TOTAL });
  });

  it('counts the free plan in the same daily row the database already knows', async () => {
    const calls: Record<string, unknown>[] = [];
    const store = rpcUsageStore(
      async (fn, args) => {
        calls.push({ fn, ...args });
        return { data: true, error: null };
      },
      async () => 'free',
    );
    expect(await store.plan?.('user-1')).toBe('free');
    await store.reserve('user-1', '2026-11-30', 'free_daily', FREE_AI_ACTIONS_PER_DAY);
    expect(calls).toEqual([{ fn: 'reserve_ai_action', p_user: 'user-1', p_date: '2026-11-30', p_scope: 'user_daily', p_limit: 5 }]);
    expect(rpcUsageStore(async () => ({ data: true, error: null })).plan).toBeUndefined();
    expect(countingScope('guest_lifetime')).toBe('guest_lifetime');
    expect(countingScope('user_daily')).toBe('user_daily');
  });

  it('knows its scopes and the free plan message', () => {
    expect(AI_LIMIT_SCOPES.every(isAiLimitScope)).toBe(true);
    expect(isAiLimitScope('free_daily')).toBe(true);
    expect(isAiLimitScope('monthly')).toBe(false);
    expect(isAiLimitScope(null)).toBe(false);
    expect(copy.ai[limitMessageKey('free_daily')]).toContain(String(FREE_AI_ACTIONS_PER_DAY));
    const rows = [{ usageDate: '2026-11-30', count: 5 }];
    expect(canUseAiAction(rows, false, '2026-11-30', 'free')).toBe(false);
    expect(canUseAiAction(rows, false, '2026-11-30', 'plus')).toBe(true);
  });
});
