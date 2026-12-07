// Ask Coach on the phone (Stage 32). Today's chat is kept on this phone, per
// user and app day (a new day starts a fresh chat). Each message asks the
// coach-chat Edge Function (Claude) with what the phone knows about the day; if
// that can't answer (offline, no AI, the day's AI limit, a guest saving their
// three AI actions for photo scans), the built-in coach answers from the same
// day with the app's own recipes and craving flips. The person always gets an
// answer.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

import { type CoachActionKind, COACH_ACTIONS, COACH_HISTORY_SENT, type CoachContext, coachTopic, type CoachTopic, mealForDayPart } from '@core/coachChat.ts';
import { matchCraving, CRAVINGS, type LibraryCraving, suitableFlips } from '@core/flips.ts';
import { type Recipe, type RecipePrefs, RECIPES, recipesFor, startIndex } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId, sessionStore } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/coach/v1';
/** The most messages kept for a day. */
export const COACH_KEEP = 60;

export interface CoachAction {
  kind: CoachActionKind | 'cook';
  /** For "cook": the built-in recipe. */
  recipeKey?: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  actions: CoachAction[];
  at: string;
}

export interface CoachState {
  userId: string | null;
  date: LocalDate | null;
  messages: CoachMessage[];
  typing: boolean;
  /** Follow-up questions to tap, from the last answer. */
  suggestions: string[];
  /** The day's AI answers ran out; the built-in coach is answering. */
  limited: boolean;
}

const EMPTY: CoachState = { userId: null, date: null, messages: [], typing: false, suggestions: [], limited: false };
export const coachStore = createStore<CoachState>(EMPTY);

export function useCoach(): CoachState {
  return useStore(coachStore);
}

/** Everything the built-in coach needs beyond the day's numbers. */
export interface CoachExtras {
  name: string | null;
  gentle: boolean;
  prefs: RecipePrefs;
}

let typingMs = 650;
/** Tests answer at once. */
export function setCoachTypingForTests(ms: number): void {
  typingMs = ms;
}

export function recipeByKey(key: string | undefined): Recipe | null {
  return key ? (RECIPES.find((r) => r.key === key) ?? null) : null;
}

function parseMessages(raw: unknown): CoachMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((m): CoachMessage[] => {
      const x = m && typeof m === 'object' ? (m as Record<string, unknown>) : {};
      if ((x.role !== 'user' && x.role !== 'coach') || typeof x.text !== 'string' || typeof x.id !== 'string') return [];
      const actions = (Array.isArray(x.actions) ? x.actions : []).flatMap((a): CoachAction[] => {
        const y = a && typeof a === 'object' ? (a as Record<string, unknown>) : {};
        if (y.kind === 'cook' && recipeByKey(y.recipeKey as string)) return [{ kind: 'cook', recipeKey: y.recipeKey as string }];
        return (COACH_ACTIONS as readonly unknown[]).includes(y.kind) ? [{ kind: y.kind as CoachActionKind }] : [];
      });
      return [{ id: x.id, role: x.role, text: x.text, actions, at: typeof x.at === 'string' ? x.at : '' }];
    })
    .slice(-COACH_KEEP);
}

/** Loads today's chat for the signed-in user (a new app day starts fresh). */
export async function loadCoach(today: LocalDate): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  const s = coachStore.get();
  if (s.userId === userId && s.date === today) return;
  let messages: CoachMessage[] = [];
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const v = raw ? (JSON.parse(raw) as { date?: unknown; messages?: unknown }) : null;
    if (v?.date === today) messages = parseMessages(v.messages);
  } catch {
    // start fresh
  }
  coachStore.set({ ...EMPTY, userId, date: today, messages });
}

function save(): void {
  const s = coachStore.get();
  if (s.userId && s.date) void AsyncStorage.setItem(`${KEY}/${s.userId}`, JSON.stringify({ date: s.date, messages: s.messages.slice(-COACH_KEEP) })).catch(() => {});
}

// ---------- The built-in coach ----------

/** The recipe for this meal that fits the eating style, turning with each ask. */
function pickRecipe(meal: ReturnType<typeof mealForDayPart>, today: LocalDate, prefs: RecipePrefs, turn: number): Recipe | null {
  const list = recipesFor(meal, prefs);
  if (list.length === 0) return null;
  return list[(startIndex(meal, today, prefs) + turn) % list.length];
}

/** The fitting recipe that closes the protein gap with the least to spare (or the most protein). */
function proteinRecipe(ctx: CoachContext, prefs: RecipePrefs, toGo: number): Recipe | null {
  const meal = mealForDayPart(ctx.dayPart);
  const pool = [...recipesFor(meal, prefs), ...(meal === 'snack' ? [] : recipesFor('snack', prefs))];
  if (pool.length === 0) return null;
  const enough = pool.filter((r) => r.proteinG >= toGo).sort((a, b) => a.proteinG - b.proteinG);
  return enough[0] ?? [...pool].sort((a, b) => b.proteinG - a.proteinG)[0];
}

function cravingFor(text: string): LibraryCraving | null {
  const t = text.toLowerCase();
  return matchCraving(t) ?? (/\bsweet\b/.test(t) ? CRAVINGS.find((c) => c.key === 'chocolate') ?? null : /\b(salty|crunchy)\b/.test(t) ? CRAVINGS.find((c) => c.key === 'chips') ?? null : null);
}

export interface CoachReply {
  text: string;
  actions: CoachAction[];
  topic: CoachTopic;
}

const cook = (r: Recipe | null): CoachAction[] => (r ? [{ kind: 'cook', recipeKey: r.key }] : []);

/** The built-in coach's answer: true to the day, from the app's own recipes and flips. */
export function builtInCoachReply(text: string, ctx: CoachContext, extras: CoachExtras, turn = 0): CoachReply {
  const r = copy.coachChat.reply;
  const topic = coachTopic(text, (t) => cravingFor(t) !== null);
  const toGo = Math.max(ctx.proteinTargetG - ctx.proteinG, 0);
  const hit = ctx.proteinTargetG > 0 && ctx.proteinG >= ctx.proteinTargetG;
  const proteinAnswer = (): { text: string; actions: CoachAction[] } => {
    if (hit) return { text: r.proteinHit(ctx.proteinG, ctx.proteinTargetG), actions: [{ kind: 'progress' }] };
    const dish = proteinRecipe(ctx, extras.prefs, toGo);
    if (!dish) return { text: r.mealNone(r.mealNames[mealForDayPart(ctx.dayPart)]), actions: [{ kind: 'ideas' }] };
    if (ctx.meals === 0) return { text: r.proteinStart(ctx.proteinTargetG, dish.name, dish.proteinG), actions: [...cook(dish), { kind: 'log' }] };
    const line = dish.proteinG >= toGo ? r.proteinThere : r.proteinPart;
    return { text: line(ctx.proteinG, ctx.proteinTargetG, toGo, dish.name, dish.proteinG), actions: [...cook(dish), { kind: 'log' }] };
  };
  const out = (t: string, actions: CoachAction[] = []): CoachReply => ({ text: t, actions, topic });

  switch (topic) {
    case 'care':
      return out(r.care);
    case 'medical':
      return out(r.medical, [{ kind: 'ideas' }]);
    case 'style':
      return out(r.style, [{ kind: 'personal' }]);
    case 'craving': {
      const craving = cravingFor(text);
      const flips = craving ? suitableFlips(craving, extras.prefs.diet, extras.prefs.avoid, extras.prefs.practices ?? []) : [];
      if (!craving || flips.length === 0) return out(r.cravingAny, [{ kind: 'flip' }]);
      const flip = craving.flips[flips[turn % flips.length]];
      return out(r.craving(craving.label.toLowerCase(), flip.name, Math.round(flip.protein_g)), [{ kind: 'flip' }]);
    }
    case 'protein': {
      const a = proteinAnswer();
      return out(a.text, a.actions);
    }
    case 'calories': {
      const a = proteinAnswer();
      const first = ctx.calories ? (ctx.calories.mode === 'max' ? r.calories : r.caloriesTarget)(ctx.calories.eaten, ctx.calories.max) : r.caloriesQuiet;
      return out(`${first} ${a.text}`, a.actions);
    }
    case 'snack': {
      const dish = pickRecipe('snack', ctx.today, extras.prefs, turn);
      return dish ? out(r.snack(dish.name, dish.proteinG, dish.minutes), [...cook(dish), { kind: 'log' }]) : out(r.mealNone(r.mealNames.snack), [{ kind: 'ideas' }]);
    }
    case 'meal': {
      const t = text.toLowerCase();
      const meal = /\bbreakfast\b/.test(t) ? 'breakfast' : /\blunch\b/.test(t) ? 'lunch' : /\b(dinner|tonight|supper)\b/.test(t) ? 'dinner' : mealForDayPart(ctx.dayPart);
      const dish = pickRecipe(meal, ctx.today, extras.prefs, turn);
      return dish
        ? out(r.meal(r.mealNames[meal], dish.name, dish.proteinG, dish.minutes, dish.hook), [...cook(dish), { kind: 'ideas' }])
        : out(r.mealNone(r.mealNames[meal]), [{ kind: 'ideas' }]);
    }
    case 'workout': {
      const dish = proteinRecipe({ ...ctx, dayPart: 'night' }, extras.prefs, 25);
      return out(dish ? r.workout(dish.name, dish.proteinG) : r.workoutPlain, [{ kind: 'workout' }]);
    }
    case 'week': {
      const strong = ctx.loggedDaysWeek >= 4 || ctx.proteinDaysWeek >= 3;
      return out(`${r.week(ctx.loggedDaysWeek, ctx.proteinDaysWeek, ctx.powerUpsWeek)} ${strong ? r.weekStrong : r.weekBuilding}`, [{ kind: 'progress' }]);
    }
    case 'streak':
      return out(ctx.streak === 0 ? r.streakNone : ctx.loggedToday ? r.streak(ctx.streak) : r.streakToday(ctx.streak), ctx.loggedToday ? [] : [{ kind: 'log' }]);
    case 'water':
      return out(r.water(ctx.waterGlasses), [{ kind: 'health' }]);
    case 'sleep':
      return out(r.sleep, [{ kind: 'checkin' }]);
    case 'weight':
      return out(extras.gentle ? r.weightGentle : r.weight, [{ kind: 'progress' }]);
    case 'hello':
      return out(r.hello(extras.name));
    case 'thanks':
      return out(r.thanks);
    default:
      return out(r.other);
  }
}

/** Questions worth tapping right now (leaving out what was just asked). */
export function coachSuggestions(ctx: CoachContext, last: CoachTopic | null = null): string[] {
  const q = copy.coachChat.suggestions;
  const meal = mealForDayPart(ctx.dayPart);
  const list: [CoachTopic, string][] = [
    ...(ctx.proteinG < ctx.proteinTargetG ? ([['protein', q.protein]] as [CoachTopic, string][]) : []),
    [meal === 'snack' ? 'snack' : 'meal', q[meal]],
    ['craving', q.craving],
    ['week', q.week],
    ['workout', q.workout],
    ['streak', q.streak],
    ['snack', q.snack],
    ['water', q.water],
  ];
  return list.filter(([t]) => t !== last).slice(0, 4).map(([, s]) => s);
}

// ---------- Asking ----------

type AiAnswer = { status: 'ok'; reply: string; actions: CoachActionKind[]; suggestions: string[] } | { status: 'limit' } | { status: 'fallback' };

async function askAi(messages: CoachMessage[], ctx: CoachContext): Promise<AiAnswer> {
  try {
    const { data, error } = await getSupabase().functions.invoke('coach-chat', {
      body: { tz: deviceTimeZone(), context: ctx, messages: messages.slice(-COACH_HISTORY_SENT).map((m) => ({ role: m.role, text: m.text })) },
    });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && typeof data.reply === 'string' && data.reply.trim()) {
      const actions = (Array.isArray(data.actions) ? data.actions : []).filter((a: unknown): a is CoachActionKind => (COACH_ACTIONS as readonly unknown[]).includes(a));
      const suggestions = (Array.isArray(data.suggestions) ? data.suggestions : []).filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 3);
      return { status: 'ok', reply: data.reply.trim(), actions: actions.slice(0, 2), suggestions };
    }
    return data.status === 'limit' ? { status: 'limit' } : { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Sends a message and adds the coach's answer. */
export async function askCoach(raw: string, ctx: CoachContext, extras: CoachExtras): Promise<void> {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, 400);
  const start = coachStore.get();
  if (!text || start.typing || !start.userId) return;
  const mine: CoachMessage = { id: randomUUID(), role: 'user', text, actions: [], at: new Date().toISOString() };
  coachStore.set((s) => ({ ...s, messages: [...s.messages, mine].slice(-COACH_KEEP), typing: true, suggestions: [] }));
  save();

  const turn = start.messages.filter((m) => m.role === 'coach').length;
  const local = builtInCoachReply(text, ctx, extras, turn);
  // Guests keep their few AI actions for photo scans; the built-in coach answers them.
  const useAi = !sessionStore.get().isGuest && !start.limited && local.topic !== 'care';
  const [ai] = await Promise.all([useAi ? askAi(coachStore.get().messages, ctx) : Promise.resolve<AiAnswer>({ status: 'fallback' }), wait(typingMs)]);

  const fromAi = ai.status === 'ok';
  const reply: CoachMessage = {
    id: randomUUID(),
    role: 'coach',
    text: fromAi ? ai.reply : ai.status === 'limit' ? `${copy.coachChat.limit} ${local.text}` : local.text,
    actions: fromAi ? ai.actions.map((kind) => ({ kind })) : local.actions,
    at: new Date().toISOString(),
  };
  const suggestions = fromAi && ai.suggestions.length > 0 ? ai.suggestions : coachSuggestions(ctx, local.topic);
  // Still the same person's chat (they could have signed out while it typed).
  if (coachStore.get().userId !== start.userId) return;
  coachStore.set((s) => ({ ...s, messages: [...s.messages, reply].slice(-COACH_KEEP), typing: false, suggestions, limited: s.limited || ai.status === 'limit' }));
  save();
  track('coach_asked', { topic: local.topic, source: fromAi ? 'ai' : 'built_in' });
}

export async function clearCoach(userId: string | null, options: { erase: boolean }): Promise<void> {
  coachStore.set(EMPTY);
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
