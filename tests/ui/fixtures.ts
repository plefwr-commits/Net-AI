// A fake backend for screen tests: a home_snapshot response built from meals,
// and an outbox whose server can be switched off.

import type { MealRecord } from '@core/meals.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { createOutbox, type OutboxApi, type OutboxOp } from '@/offline/outbox.ts';
import type { Profile } from '@/profile/profile.ts';

export const profile: Profile = {
  goal: 'lose',
  sex: 'female',
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
  unitPreference: 'imperial',
  reminderEnabled: true,
  targetWeightKg: null,
  pace: 'steady',
  paceCardDismissed: false,
  activityLevel: 'light',
  burnShare: 50,
  homeStyle: 'rings',
  calorieView: 'classic',
  theme: 'lime',
  displayName: null,
  focus: null,
  diet: 'any',
  avoid: [],
  practices: [],
  kitchens: [],
  createdAt: '2026-11-01T15:00:00.000Z',
}; // max 1,590, protein 112g

let n = 0;
export function meal(over: Partial<MealRecord> = {}): MealRecord {
  n += 1;
  return {
    id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    foodName: `Meal ${n}`,
    portion: '1 plate',
    servings: 1,
    caloriesPerServing: 500,
    proteinGPerServing: 30,
    proteinGAtLog: 30,
    isEstimate: true,
    source: 'photo',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: '2026-11-30T15:00:00.000Z',
    timezone: 'America/Chicago',
    ...over,
  };
}

export function snapshotJson(over: {
  meals?: MealRecord[];
  milestones?: string[];
  momentsSeen?: { kind: string; period_key: string }[];
  profile?: Profile;
  coachShown?: { date: string; template_key: string }[];
  workouts?: WorkoutRecord[];
} = {}) {
  const p = over.profile ?? profile;
  return {
    server_time: '2026-11-30T18:00:00.000Z',
    time_zone: 'America/Chicago',
    today: '2026-11-30',
    recent_from: '2026-10-26T18:00:00.000Z',
    profile: {
      id: 'user-1',
      goal: p.goal,
      sex: p.sex,
      birth_date: p.birthDate,
      height_cm: p.heightCm,
      weight_kg: p.weightKg,
      unit_preference: p.unitPreference,
      pregnant_or_breastfeeding: p.pregnantOrBreastfeeding,
      reminder_enabled: p.reminderEnabled,
      target_weight_kg: p.targetWeightKg,
      pace: p.pace,
      pace_card_dismissed: p.paceCardDismissed,
      activity_level: p.activityLevel,
      burn_share: p.burnShare,
      home_style: p.homeStyle,
      calorie_view: p.calorieView,
      theme: p.theme,
      display_name: p.displayName,
      focus: p.focus,
      diet: p.diet,
      avoid: p.avoid,
      created_at: p.createdAt,
    },
    days: [],
    recent_meals: (over.meals ?? []).map((m) => ({
      id: m.id,
      food_name: m.foodName,
      portion: m.portion,
      servings: m.servings,
      calories_per_serving: m.caloriesPerServing,
      protein_g_per_serving: m.proteinGPerServing,
      protein_g_at_log: m.proteinGAtLog,
      is_estimate: m.isEstimate,
      source: m.source,
      swap_id: m.swapId,
      swap_option: m.swapOption,
      counts_as_swap: m.countsAsSwap,
      logged_at: m.loggedAt,
      timezone: m.timezone,
      plants: m.plants ?? null,
      fiber_g_per_serving: m.fiberGPerServing ?? null,
    })),
    swap_count_before: 0,
    milestones: over.milestones ?? [],
    moments_seen: over.momentsSeen ?? [],
    freezes: [],
    coach_shown: over.coachShown ?? [],
    recent_workouts: (over.workouts ?? []).map((w) => ({
      id: w.id,
      date: w.date,
      activity: w.activity,
      intensity: w.intensity,
      duration_min: w.minutes,
      burn_low: w.burnLow,
      burn_high: w.burnHigh,
      burn_logged: w.burnLogged,
      logged_at: w.loggedAt,
    })),
  };
}

let w = 0;
export function workout(over: Partial<WorkoutRecord> = {}): WorkoutRecord {
  w += 1;
  return {
    id: `30000000-0000-4000-8000-${String(w).padStart(12, '0')}`,
    date: '2026-11-30',
    activity: 'run',
    intensity: 'moderate',
    minutes: 30,
    burnLow: 250,
    burnHigh: 370,
    burnLogged: 310,
    loggedAt: '2026-11-30T16:00:00.000Z',
    ...over,
  };
}

export class SwitchableServer implements OutboxApi {
  online = true;
  /** Requests hang (like a slow or dropped connection) until released. */
  hang = false;
  received: OutboxOp[] = [];
  private hanging: { op: OutboxOp; resolve: () => void; reject: (e: Error) => void }[] = [];

  async apply(op: OutboxOp) {
    if (this.hang) {
      return new Promise<void>((resolve, reject) => this.hanging.push({ op, resolve, reject }));
    }
    if (!this.online) throw new Error('Network request failed');
    this.received.push(op);
  }

  /** Every hanging request times out. */
  failHanging() {
    for (const h of this.hanging) h.reject(new Error('timeout'));
    this.hanging = [];
  }
}

export function testOutbox(server: SwitchableServer) {
  const data = new Map<string, string>();
  let id = 0;
  return createOutbox({
    api: server,
    storage: { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v) },
    storageKey: 'outbox/ui',
    newId: () => `op-${++id}`,
    schedule: (fn, ms) => {
      const timer = setTimeout(fn, ms) as unknown as { unref?: () => void };
      timer.unref?.();
      return timer;
    },
  });
}
