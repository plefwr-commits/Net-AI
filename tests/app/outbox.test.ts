import type { MealRecord } from '@core/meals.ts';

import {
  createOutbox,
  type Outbox,
  type OutboxApi,
  type OutboxOp,
  OutboxRejectedError,
  STILL_SAVING_AFTER_MS,
} from '@/offline/outbox.ts';
import { isMissingColumn, isRetryable, mealToRow, supabaseOutboxApi } from '@/offline/supabaseOutboxApi.ts';

class MemoryStorage {
  data = new Map<string, string>();
  async getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

/** A server that can be switched off, and records what it received. */
class FakeServer implements OutboxApi {
  online = true;
  rejectNext = false;
  received: OutboxOp[] = [];
  async apply(op: OutboxOp) {
    if (this.rejectNext) {
      this.rejectNext = false;
      throw new OutboxRejectedError('check violation');
    }
    if (!this.online) throw new Error('Network request failed');
    this.received.push(op);
  }
}

let ids = 0;
function meal(id = `meal-${++ids}`): MealRecord {
  return {
    id,
    foodName: 'Eggs',
    portion: '2 eggs',
    servings: 1,
    caloriesPerServing: 150,
    proteinGPerServing: 12,
    proteinGAtLog: 12,
    isEstimate: false,
    source: 'search',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: '2026-11-30T15:00:00.000Z',
    timezone: 'America/Chicago',
  };
}

function setup(storage = new MemoryStorage(), server = new FakeServer()) {
  let clock = 1_000_000;
  let opId = 0;
  const outbox = createOutbox({
    api: server,
    storage,
    storageKey: 'outbox/test',
    newId: () => `op-${++opId}`,
    now: () => clock,
    schedule: () => undefined,
  });
  return { outbox, server, storage, advance: (ms: number) => (clock += ms) };
}

async function settle(outbox: Outbox) {
  for (let i = 0; i < 5; i++) await outbox.flush();
}

describe('outbox', () => {
  it('saves a logged meal in the background', async () => {
    const { outbox, server } = setup();
    const m = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    await settle(outbox);
    expect(server.received.map((o) => o.kind)).toEqual(['meal_insert']);
    expect(outbox.mealStatus(m.id)).toBe('saved');
  });

  it('keeps unsaved meals through an app restart, then syncs them', async () => {
    const storage = new MemoryStorage();
    const offline = new FakeServer();
    offline.online = false;
    const first = setup(storage, offline);
    const m = meal();
    first.outbox.enqueue({ kind: 'meal_insert', meal: m });
    await settle(first.outbox);
    expect(offline.received).toHaveLength(0);
    expect(first.outbox.mealStatus(m.id)).toBe('failed');

    // The app is closed. On the next open, a new outbox loads what was saved.
    const server = new FakeServer();
    const second = setup(storage, server);
    await second.outbox.restore();
    expect(second.outbox.ops()).toEqual([expect.objectContaining({ kind: 'meal_insert', meal: m })]);
    await settle(second.outbox);
    expect(server.received).toEqual([expect.objectContaining({ kind: 'meal_insert', meal: m })]);
    expect(second.outbox.pending()).toHaveLength(0);
  });

  it('shows "Still saving" after 3 seconds, and keeps the meal through failures', async () => {
    const { outbox, server, advance } = setup();
    server.online = false;
    const m = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    expect(outbox.mealStatus(m.id)).toBe('saving');
    advance(STILL_SAVING_AFTER_MS);
    // Not failed yet in this check: flush has not run.
    expect(['still_saving', 'failed']).toContain(outbox.mealStatus(m.id));
    await settle(outbox);
    expect(outbox.mealStatus(m.id)).toBe('failed');
    expect(outbox.ops().map((o) => o.kind)).toEqual(['meal_insert']);
  });

  it('retries a failed save when asked, and on its own after a backoff', async () => {
    const { outbox, server, advance } = setup();
    server.online = false;
    outbox.enqueue({ kind: 'meal_insert', meal: meal() });
    await settle(outbox);
    server.online = true;
    await settle(outbox); // still backing off
    expect(server.received).toHaveLength(0);
    advance(1000);
    await settle(outbox);
    expect(server.received).toHaveLength(1);

    server.online = false;
    const second = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: second });
    await settle(outbox);
    server.online = true;
    await outbox.retry();
    expect(server.received.at(-1)).toEqual(expect.objectContaining({ meal: second }));
  });

  it('saves edits and deletes after the meal they change', async () => {
    const { outbox, server, advance } = setup();
    server.online = false;
    const m = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    await settle(outbox);
    outbox.enqueue({ kind: 'meal_update', mealId: m.id, servings: 2 });
    outbox.enqueue({ kind: 'milestone_shown', key: 'first_meal' });
    server.online = true;
    await settle(outbox);
    // The ack is free to go; the edit waits for the insert's backoff.
    expect(server.received.map((o) => o.kind)).toEqual(['milestone_shown']);
    advance(1000);
    await settle(outbox);
    expect(server.received.map((o) => o.kind)).toEqual(['milestone_shown', 'meal_insert', 'meal_update']);
  });

  it('drops a meal deleted before it ever reached the server', async () => {
    const { outbox, server } = setup();
    server.online = false;
    const m = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    outbox.enqueue({ kind: 'meal_update', mealId: m.id, servings: 2 });
    await settle(outbox);
    outbox.enqueue({ kind: 'meal_delete', mealId: m.id });
    expect(outbox.pending()).toHaveLength(0);
    server.online = true;
    await settle(outbox);
    expect(server.received).toHaveLength(0);
  });

  it('saves workouts the same way, and drops one deleted before it reached the server', async () => {
    const { outbox, server } = setup();
    const w = {
      id: 'workout-1',
      date: '2026-11-30',
      activity: 'run' as const,
      intensity: 'moderate' as const,
      minutes: 30,
      burnLow: 250,
      burnHigh: 370,
      burnLogged: 310,
      loggedAt: '2026-11-30T15:00:00.000Z',
    };
    server.online = false;
    outbox.enqueue({ kind: 'workout_insert', workout: w });
    await settle(outbox);
    expect(outbox.mealStatus(w.id)).toBe('failed');
    outbox.enqueue({ kind: 'workout_delete', workoutId: w.id });
    expect(outbox.pending()).toHaveLength(0);

    server.online = true;
    outbox.enqueue({ kind: 'workout_insert', workout: { ...w, id: 'workout-2' } });
    await settle(outbox);
    outbox.enqueue({ kind: 'workout_delete', workoutId: 'workout-2' });
    await settle(outbox);
    expect(server.received.map((o) => o.kind)).toEqual(['workout_insert', 'workout_delete']);
  });

  it('saves a built-in flip before the meal logged from it, and holds the meal while the flip waits', async () => {
    const { outbox, server, advance } = setup();
    const swap = {
      id: 'swap-1',
      craving: 'pizza',
      original: { name: 'Pepperoni pizza', portion: '2 slices', calories: 600, protein_g: 24, fiber_g: 4 },
      options: [0, 1, 2].map((i) => ({ name: `Flip ${i}`, gain_line: '+18g protein', portion: '1', calories: 480, protein_g: 42, fiber_g: 6 })),
      recipes: {},
    };
    const m = { ...meal(), source: 'swap' as const, swapId: 'swap-1', swapOption: 0, countsAsSwap: true };
    const other = meal();
    server.online = false;
    outbox.enqueue({ kind: 'swap_insert', swap });
    await settle(outbox);
    expect(outbox.pending()[0].failure).toBe('retryable');

    // Back online before the flip's retry is due: the meal logged from it waits; an unrelated meal doesn't.
    server.online = true;
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    outbox.enqueue({ kind: 'meal_insert', meal: other });
    await settle(outbox);
    expect(server.received.map((o) => (o.kind === 'meal_insert' ? o.meal.id : o.kind))).toEqual([other.id]);

    advance(60_000);
    await settle(outbox);
    expect(server.received.map((o) => (o.kind === 'meal_insert' ? o.meal.id : o.kind))).toEqual([other.id, 'swap_insert', m.id]);
    expect(outbox.pending()).toHaveLength(0);
  });

  it('keeps only the latest waiting portion edit', async () => {
    const { outbox, server } = setup();
    server.online = false;
    const m = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    await settle(outbox); // the insert is now backing off, so edits wait behind it
    outbox.enqueue({ kind: 'meal_update', mealId: m.id, servings: 2 });
    outbox.enqueue({ kind: 'meal_update', mealId: m.id, servings: 3 });
    const updates = outbox.pending().filter((e) => e.op.kind === 'meal_update');
    expect(updates).toHaveLength(1);
    expect(updates[0].op).toEqual(expect.objectContaining({ servings: 3 }));
  });

  it('never drops an edit that may already be on its way', async () => {
    const { outbox } = setup();
    const m = meal();
    outbox.enqueue({ kind: 'meal_update', mealId: m.id, servings: 2 }); // sent at once
    outbox.enqueue({ kind: 'meal_update', mealId: m.id, servings: 3 });
    await settle(outbox);
    expect(outbox.ops().filter((o) => o.kind === 'meal_update')).toHaveLength(2);
  });

  it('stops retrying a save the server refused, until Retry, without losing it', async () => {
    const { outbox, server, advance } = setup();
    server.rejectNext = true;
    const m = meal();
    outbox.enqueue({ kind: 'meal_insert', meal: m });
    await settle(outbox);
    advance(600_000);
    await settle(outbox);
    expect(server.received).toHaveLength(0);
    expect(outbox.mealStatus(m.id)).toBe('failed');
    await outbox.retry();
    expect(server.received).toHaveLength(1);
  });

  it('keeps confirmed ops layered on Home until a newer snapshot includes them', async () => {
    const { outbox, advance } = setup();
    const marker = outbox.fetchStarted();
    advance(10);
    outbox.enqueue({ kind: 'meal_insert', meal: meal() });
    await settle(outbox);
    outbox.fetchSucceeded(marker); // started before the save: keep it
    expect(outbox.ops()).toHaveLength(1);
    advance(10);
    outbox.fetchSucceeded(outbox.fetchStarted()); // started after: drop it
    expect(outbox.ops()).toHaveLength(0);
  });
});

describe('which server errors are worth retrying', () => {
  it('retries network, auth and server errors; not data or constraint errors', () => {
    expect(isRetryable({ error: { message: 'Network request failed' }, status: 0 })).toBe(true);
    expect(isRetryable({ error: { message: 'expired' }, status: 401 })).toBe(true);
    expect(isRetryable({ error: { message: 'busy' }, status: 503 })).toBe(true);
    expect(isRetryable({ error: { message: 'bad', code: '23514' }, status: 400 })).toBe(false);
    expect(isRetryable({ error: { message: 'rls', code: '42501' }, status: 403 })).toBe(false);
  });
});

describe('plants and fiber on an older server (Stage 43)', () => {
  const withPlants = (): MealRecord => ({ ...meal(), foodName: 'Burrito bowl', plants: ['black beans', 'corn'], fiberGPerServing: 12.5 });

  /** A Supabase client that records each upsert and answers from a script. */
  function fakeClient(answers: { error: { message: string; code?: string } | null; status: number }[]) {
    const rows: Record<string, unknown>[] = [];
    const client = {
      from: () => ({
        upsert: async (row: Record<string, unknown>) => {
          rows.push(row);
          return answers.shift() ?? { error: null, status: 201 };
        },
      }),
    };
    return { rows, client: client as unknown as Parameters<typeof supabaseOutboxApi>[0] extends () => infer C ? C : never };
  }

  it('sends plants and fiber only when the meal has them', () => {
    expect(mealToRow(withPlants(), 'u1')).toMatchObject({ plants: ['black beans', 'corn'], fiber_g_per_serving: 12.5 });
    const plain = mealToRow(meal(), 'u1');
    expect(plain).not.toHaveProperty('plants');
    expect(plain).not.toHaveProperty('fiber_g_per_serving');
  });

  it('knows the server is missing a column', () => {
    expect(isMissingColumn({ error: { message: 'x', code: 'PGRST204' }, status: 400 })).toBe(true);
    expect(isMissingColumn({ error: { message: "Could not find the 'plants' column of 'meals' in the schema cache" }, status: 400 })).toBe(true);
    expect(isMissingColumn({ error: { message: 'bad', code: '23514' }, status: 400 })).toBe(false);
    expect(isMissingColumn({ error: null, status: 201 })).toBe(false);
  });

  it('saves the meal without them when the server is older', async () => {
    const { rows, client } = fakeClient([{ error: { message: "Could not find the 'fiber_g_per_serving' column", code: 'PGRST204' }, status: 400 }]);
    const api = supabaseOutboxApi(() => client, () => 'u1');
    await expect(api.apply({ kind: 'meal_insert', meal: withPlants(), opId: 'op-1', createdAt: 0 })).resolves.toBeUndefined();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveProperty('plants');
    expect(rows[1]).not.toHaveProperty('plants');
    expect(rows[1]).not.toHaveProperty('fiber_g_per_serving');
    expect(rows[1]).toMatchObject({ food_name: 'Burrito bowl', protein_g_per_serving: 12 });
  });

  it('hands the phone the plants and fiber the server had no place for', async () => {
    const burrito = withPlants();
    const kept: [string, string, readonly string[] | null | undefined][] = [];
    const { client } = fakeClient([{ error: { message: 'x', code: 'PGRST204' }, status: 400 }]);
    const api = supabaseOutboxApi(() => client, () => 'u1', async (uid, m) => {
      kept.push([uid, m.id, m.plants]);
    });
    await api.apply({ kind: 'meal_insert', meal: burrito, opId: 'op-1', createdAt: 0 });
    expect(kept).toEqual([['u1', burrito.id, ['black beans', 'corn']]]);
    const newer = fakeClient([]);
    await supabaseOutboxApi(() => newer.client, () => 'u1', async () => {
      kept.push(['u1', 'never', null]);
    }).apply({ kind: 'meal_insert', meal: withPlants(), opId: 'op-2', createdAt: 0 });
    expect(kept).toHaveLength(1);
  });

  it('does not retry a plain meal or a different error', async () => {
    const plain = fakeClient([{ error: { message: 'x', code: 'PGRST204' }, status: 400 }]);
    await expect(supabaseOutboxApi(() => plain.client, () => 'u1').apply({ kind: 'meal_insert', meal: meal(), opId: 'op-1', createdAt: 0 })).rejects.toThrow();
    expect(plain.rows).toHaveLength(1);
    const check = fakeClient([{ error: { message: 'meals_plant_keys_short', code: '23514' }, status: 400 }]);
    await expect(supabaseOutboxApi(() => check.client, () => 'u1').apply({ kind: 'meal_insert', meal: withPlants(), opId: 'op-1', createdAt: 0 })).rejects.toBeInstanceOf(OutboxRejectedError);
    expect(check.rows).toHaveLength(1);
  });
});

