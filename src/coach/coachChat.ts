// Ask Coach on the phone (Stage 32). Today's chat is kept on this phone, per
// user and app day (a new day starts a fresh chat). Each message asks the
// coach-chat Edge Function (Claude) with what the phone knows about the day; if
// that can't answer (offline, no AI, the day's AI limit, a guest saving their
// three AI actions for photo scans), the built-in coach answers from the same
// day with the app's own recipes and craving flips. The person always gets an
// answer.
//
// Stage 33, the coach leads: it opens with a read of the day in the vibe they
// pick (hype, chill or science) and offers moves to tap instead of questions
// to think up. Each move answers with a card that does something: a protein
// path for the rest of the day, a fridge raid, a surprise dish, a protein quiz,
// patterns in the logs, and a rating of the last plate with one-tap boosts.
// Moves run on the phone, so they work with or without AI.
//
// Stage 39, the coach remembers: what someone tells it (foods they love, what
// to leave out, their routine, what they're working toward) is kept on this
// phone, shown under the answer with an Undo, and used in every pick and every
// question to Claude. "How's my week?" answers with Sunday notes.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

import {
  type CoachActionKind,
  COACH_ACTIONS,
  COACH_HISTORY_SENT,
  COACH_VIBES,
  type CoachContext,
  type CoachDish,
  coachTopic,
  inCrisis,
  type CoachTopic,
  type CoachVibe,
  mealForDayPart,
} from '@core/coachChat.ts';
import {
  boostByKey,
  type CoachMove,
  coachMoveFor,
  type FixedStop,
  type FridgeMatch,
  fridgeItemsIn,
  fridgeItemsUsed,
  fridgeMatches,
  type Insight,
  isCoachMove,
  type PathSlot,
  type PathStop,
  plateBoosts,
  type ProteinPath,
  proteinPath,
  quizAnswer,
  type QuizRound,
  quizRounds,
  surpriseDish,
} from '@core/coachMoves.ts';
import { type AiLimitScope, isAiLimitScope } from '@core/aiLimits.ts';
import { MEMORY_KINDS, memoryFromMessage, memoryKey, type MemoryFact, type MemoryItem } from '@core/coachMemory.ts';
import { baseReroll } from '@core/coachNudges.ts';
import { type ExperimentKey, EXPERIMENTS, notesWeek, type NotesFrame, weekNotes } from '@core/coachWeek.ts';
import { cleanPlace, placeIn } from '@core/eatingOut.ts';
import { matchCraving, CRAVINGS, type LibraryCraving, suitableFlips } from '@core/flips.ts';
import { DOSE_ASK, GLP1_NAMES, tummyKindIn } from '@core/glp1.ts';
import { symptomIn } from '@core/cycle.ts';
import { callSignIn, FEEL_GOOD_DIMS, type FeelGoodDim, HELP_TOPICS, type HelpTopic, helpTopicIn, worthACall } from '@core/feelGood.ts';
import { weekStart } from '@core/days.ts';
import { type PriceOverrides, proteinShelf } from '@core/proteinValue.ts';
import { findLink, isOpenableLink } from '@core/recipeLink.ts';
import { HOUSE_DISHES, type Recipe, type RecipePrefs, recipesFor, startIndex } from '@core/recipes.ts';
import { alreadyHad, asksIfSafe, type EatingFor, eatingForIn, riskyDish, safeFoodNamed } from '@core/safeFoods.ts';
import type { LocalDate } from '@core/types.ts';
import { asksAboutVisit } from '@core/visit.ts';
import { asksDinner, besidesPicky } from '@core/dinner.ts';
import { asksWhy } from '@core/why.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId, sessionStore } from '@/auth/session.ts';
import { addToShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { currentVoice, onVoiceChange } from '@/copy/voiceState.ts';
import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { plusOnNow } from '@/plus/plus.ts';
import { createStore, useStore } from '@/state/store.ts';

import { cheerExperiment, coachMemoryStore, forgetMemory, markNotesSeen, memoryForCoach, memoryPicks, remember, startExperiment } from './coachMemory.ts';
import type { CoachDay } from './myCoachContext.ts';
import { currentLanguage } from '@/copy/languageState.ts';

const KEY = 'net-ai/coach/v1';
/** The most messages kept for a day. */
export const COACH_KEEP = 60;

export interface CoachAction {
  kind: CoachActionKind | 'cook' | 'help' | 'safe' | 'support' | 'visit' | 'why' | 'dinner';
  /** For "cook": the built-in recipe. */
  recipeKey?: string;
  /** For "out" (Stage 36): the place named, when there was one. */
  place?: string;
  /** For "grab" (Stage 38): the recipe link they pasted. */
  url?: string;
  /** For "help" (Women part 6): the page of help that fits what they said. */
  help?: HelpTopic;
  /** For "why": what feels off, when they said. */
  feel?: FeelGoodDim;
}

/** A dish the AI made up, kept whole so it can be cooked later. */
export type InlineRecipe = CoachDish;

/** Stage 33: what a move answers with. Interactive state lives here, so it survives a reopen. */
export type CoachCard =
  | { kind: 'path'; path: ProteinPath; reroll: number }
  | { kind: 'fridge'; selected: string[]; done: boolean }
  | { kind: 'dish'; from: 'fridge' | 'surprise' | 'ai'; options: FridgeMatch[]; index: number; recipe: InlineRecipe | null; listed: boolean; spin: number }
  | { kind: 'quiz'; rounds: QuizRound[]; picks: (0 | 1)[]; bestBefore: number }
  | { kind: 'noticed'; insights: Insight[] }
  | { kind: 'plate'; meal: string; proteinG: number; boosts: string[]; added: string[] }
  /** Stage 39: Sunday notes for a week (worked out from the logs when shown), and the one thing to try. */
  | { kind: 'notes'; frame: NotesFrame; next: ExperimentKey | null; started: boolean };

/** What an answer saved to the coach's memory. */
export interface Remembered {
  id: string;
  text: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  actions: CoachAction[];
  at: string;
  card?: CoachCard;
  /** Stage 39: saved to memory with this answer, and whether Undo forgot it. */
  remembered?: Remembered[];
  forgotten?: boolean;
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
  /** Stage 33: how the coach talks, and the best protein quiz score (both kept across days). */
  vibe: CoachVibe;
  /** They chose it. Until then the coach talks the way the app does (startVibe). */
  vibePicked: boolean;
  quizBest: number;
  /** Stage 35: today's Plan my day reroll, so the coach's nudges name the same dishes (a new day starts from its own). */
  pathReroll: number;
}

const EMPTY: CoachState = { userId: null, date: null, messages: [], typing: false, suggestions: [], limited: false, vibe: 'hype', vibePicked: false, quizBest: 0, pathReroll: 0 };
export const coachStore = createStore<CoachState>(EMPTY);

export function useCoach(): CoachState {
  return useStore(coachStore);
}

/** Everything the built-in coach needs beyond the day's numbers. */
export interface CoachExtras {
  name: string | null;
  gentle: boolean;
  /** Better help 3: who "Can I eat this?" is answered for, when they're pregnant or breastfeeding. */
  eatingFor?: EatingFor | null;
  /** Better help 3: pregnant, or in the first year after a birth, when some signs need a call today. */
  watchSigns?: boolean;
  /** Better help 4: the page for a doctor's visit is for them. */
  visitPage?: boolean;
  /** The feel-good check-in is on, so "Why do I feel like this?" has days to look at. */
  whyPage?: boolean;
  /** Dinner is handled is theirs to open, so "What's for dinner?" and a picky kid get it. */
  dinnerPage?: boolean;
  prefs: RecipePrefs;
  /** Stage 35: today's dishes from Plan your week, which the path keeps in their place. */
  fixed?: readonly FixedStop[];
  /** Stage 49: the pack prices they set on the protein shelf. */
  prices?: PriceOverrides;
}

let typingMs = 650;
/** Tests answer at once. */
export function setCoachTypingForTests(ms: number): void {
  typingMs = ms;
}

export function recipeByKey(key: string | undefined | null): Recipe | null {
  return key ? (HOUSE_DISHES.find((r) => r.key === key) ?? null) : null;
}

// ---------- Saving ----------

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function parseRemembered(v: unknown): Remembered[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x): Remembered[] => {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    return typeof r.id === 'string' && typeof r.text === 'string' ? [{ id: r.id, text: r.text.slice(0, 80) }] : [];
  }).slice(0, 4);
}

function parseRecipe(v: unknown): InlineRecipe | null {
  const r = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!r || typeof r.name !== 'string') return null;
  return { name: r.name, proteinG: num(r.proteinG), calories: num(r.calories), minutes: num(r.minutes), ingredients: strings(r.ingredients), steps: strings(r.steps) };
}

const PATH_SLOTS: readonly PathSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'late'];

/** A path stop: a built-in recipe, or a dish from Plan your week (Stage 35). */
function parseStop(v: unknown): PathStop | null {
  const s = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!s || !PATH_SLOTS.includes(s.slot as PathSlot)) return null;
  const base = { slot: s.slot as PathSlot, now: s.now === true, proteinG: num(s.proteinG) };
  const planned = s.planned && typeof s.planned === 'object' ? (s.planned as Record<string, unknown>) : null;
  if (planned && typeof planned.id === 'string' && typeof planned.name === 'string') return { ...base, recipeKey: '', planned: { id: planned.id, name: planned.name } };
  return recipeByKey(s.recipeKey as string) ? { ...base, recipeKey: s.recipeKey as string } : null;
}

/** Cards come back from this phone's own storage; anything off is dropped, not trusted. */
function parseCard(v: unknown): CoachCard | undefined {
  const c = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!c) return undefined;
  switch (c.kind) {
    case 'path': {
      const p = c.path as Record<string, unknown> | undefined;
      if (!p || !Array.isArray(p.stops)) return undefined;
      const stops = (p.stops as unknown[]).flatMap((x) => {
        const stop = parseStop(x);
        return stop ? [stop] : [];
      });
      return { kind: 'path', reroll: num(c.reroll), path: { fromG: num(p.fromG), targetG: num(p.targetG), landsAtG: num(p.landsAtG), stops } };
    }
    case 'fridge':
      return { kind: 'fridge', selected: strings(c.selected), done: c.done === true };
    case 'dish': {
      const options = (Array.isArray(c.options) ? c.options : [])
        .map((o) => (o && typeof o === 'object' ? (o as Record<string, unknown>) : {}))
        .filter((o) => recipeByKey(o.recipeKey as string))
        .map((o) => ({ recipeKey: o.recipeKey as string, have: strings(o.have), need: strings(o.need) }));
      const recipe = parseRecipe(c.recipe);
      if (options.length === 0 && !recipe) return undefined;
      const from = c.from === 'surprise' || c.from === 'ai' ? c.from : 'fridge';
      return { kind: 'dish', from, options, index: Math.min(Math.max(num(c.index), 0), Math.max(options.length - 1, 0)), recipe, listed: c.listed === true, spin: num(c.spin) };
    }
    case 'quiz': {
      const rounds = (Array.isArray(c.rounds) ? c.rounds : []).filter((r): r is QuizRound => !!r && typeof r === 'object' && typeof (r as QuizRound).a === 'string' && typeof (r as QuizRound).b === 'string');
      const picks = (Array.isArray(c.picks) ? c.picks : []).filter((x): x is 0 | 1 => x === 0 || x === 1).slice(0, rounds.length);
      return rounds.length > 0 ? { kind: 'quiz', rounds, picks, bestBefore: num(c.bestBefore) } : undefined;
    }
    case 'noticed':
      return Array.isArray(c.insights) ? { kind: 'noticed', insights: c.insights as Insight[] } : undefined;
    case 'plate':
      return typeof c.meal === 'string' ? { kind: 'plate', meal: c.meal, proteinG: num(c.proteinG), boosts: strings(c.boosts).filter((k) => boostByKey(k)), added: strings(c.added) } : undefined;
    case 'notes': {
      const f = c.frame && typeof c.frame === 'object' ? (c.frame as Record<string, unknown>) : {};
      if (!isDate(f.weekStart) || !isDate(f.through) || !isDate(f.nextWeek)) return undefined;
      const next = (EXPERIMENTS as readonly unknown[]).includes(c.next) ? (c.next as ExperimentKey) : null;
      return { kind: 'notes', frame: { weekStart: f.weekStart, through: f.through, soFar: f.soFar === true, nextWeek: f.nextWeek }, next, started: c.started === true };
    }
    default:
      return undefined;
  }
}

const whyAction = (feel: FeelGoodDim | null): CoachAction => (feel ? { kind: 'why', feel } : { kind: 'why' });

function parseMessages(raw: unknown): CoachMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((m): CoachMessage[] => {
      const x = m && typeof m === 'object' ? (m as Record<string, unknown>) : {};
      if ((x.role !== 'user' && x.role !== 'coach') || typeof x.text !== 'string' || typeof x.id !== 'string') return [];
      const actions = (Array.isArray(x.actions) ? x.actions : []).flatMap((a): CoachAction[] => {
        const y = a && typeof a === 'object' ? (a as Record<string, unknown>) : {};
        if (y.kind === 'cook' && recipeByKey(y.recipeKey as string)) return [{ kind: 'cook', recipeKey: y.recipeKey as string }];
        if (y.kind === 'out') {
          const place = cleanPlace(y.place);
          return [place ? { kind: 'out', place } : { kind: 'out' }];
        }
        if (y.kind === 'grab') return [isOpenableLink(y.url) ? { kind: 'grab', url: y.url } : { kind: 'grab' }];
        if (y.kind === 'help') return HELP_TOPICS.some((t) => t === y.help) ? [{ kind: 'help', help: y.help as HelpTopic }] : [];
        if (y.kind === 'safe' || y.kind === 'support' || y.kind === 'visit' || y.kind === 'dinner') return [{ kind: y.kind }];
        if (y.kind === 'why') return [whyAction(FEEL_GOOD_DIMS.find((d) => d === y.feel) ?? null)];
        return (COACH_ACTIONS as readonly unknown[]).includes(y.kind) ? [{ kind: y.kind as CoachActionKind }] : [];
      });
      const card = parseCard(x.card);
      const remembered = parseRemembered(x.remembered);
      return [
        {
          id: x.id,
          role: x.role,
          text: x.text,
          actions,
          at: typeof x.at === 'string' ? x.at : '',
          ...(card ? { card } : {}),
          ...(remembered.length > 0 ? { remembered, ...(x.forgotten === true ? { forgotten: true } : {}) } : {}),
        },
      ];
    })
    .slice(-COACH_KEEP);
}

/** How the coach talks until someone picks: calm in the warm voice, hype in the sporty one. */
export function startVibe(): CoachVibe {
  return currentVoice() === 'warm' ? 'chill' : 'hype';
}
onVoiceChange(() => coachStore.set((s) => (s.vibePicked || s.vibe === startVibe() ? s : { ...s, vibe: startVibe() })));

/** Loads today's chat for the signed-in user (a new app day starts fresh; the vibe and quiz best stay). */
export async function loadCoach(today: LocalDate): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  const s = coachStore.get();
  if (s.userId === userId && s.date === today) return;
  let messages: CoachMessage[] = [];
  let vibe = startVibe();
  let vibePicked = false;
  let quizBest = 0;
  let pathReroll = baseReroll(today);
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const v = raw ? (JSON.parse(raw) as { date?: unknown; messages?: unknown; vibe?: unknown; vibePicked?: unknown; quizBest?: unknown; pathReroll?: unknown }) : null;
    if (v?.date === today) {
      messages = parseMessages(v.messages);
      if (typeof v.pathReroll === 'number' && Number.isInteger(v.pathReroll) && v.pathReroll >= 0) pathReroll = v.pathReroll;
    }
    // Before picks were marked, anything but hype was one.
    if (COACH_VIBES.includes(v?.vibe as CoachVibe) && (v?.vibePicked === true || (v?.vibePicked === undefined && v?.vibe !== 'hype'))) {
      vibe = v?.vibe as CoachVibe;
      vibePicked = true;
    }
    quizBest = Math.min(Math.max(Math.round(num(v?.quizBest)), 0), 5);
  } catch {
    // start fresh
  }
  coachStore.set({ ...EMPTY, userId, date: today, messages, vibe, vibePicked, quizBest, pathReroll });
}

function save(): void {
  const s = coachStore.get();
  if (s.userId && s.date) {
    void AsyncStorage.setItem(`${KEY}/${s.userId}`, JSON.stringify({ date: s.date, messages: s.messages.slice(-COACH_KEEP), vibe: s.vibe, vibePicked: s.vibePicked, quizBest: s.quizBest, pathReroll: s.pathReroll })).catch(() => {});
  }
}

/** Changes how the coach talks. */
export function setCoachVibe(vibe: CoachVibe): void {
  if (coachStore.get().vibe === vibe) return;
  coachStore.set((s) => ({ ...s, vibe, vibePicked: true }));
  save();
  track('coach_vibe_set', { vibe });
}

// ---------- The coach's read of the day (the opener) ----------

/** Stage 39: one thing the coach remembers, worked into the opener (this week's experiment first). */
export function memoryLine(day: CoachDay, memory: readonly MemoryItem[]): string | null {
  const m = copy.coachMemory;
  const e = day.experiment;
  if (e) return e.hit ? m.experimentDone(m.experiments[e.key].title) : m.experimentLine(m.experiments[e.key].title, e.done, e.target);
  const win = memory.find((i) => i.kind === 'win' && i.dish);
  const lines = [
    ...(win?.dish ? [m.winBack(win.dish.name, win.dish.proteinG)] : []),
    ...memory.filter((i) => i.kind === 'love').slice(0, 1).map((i) => m.loveLine(i.text)),
    ...memory.filter((i) => i.kind === 'aim').slice(0, 1).map((i) => m.aimLine(i.text)),
  ];
  if (lines.length === 0) return null;
  return lines[day.ctx.today.split('-').reduce((n, x) => n + Number(x), 0) % lines.length];
}

/** The opener: a hello in the coach's vibe, where the day stands, and what's worth doing. */
export function coachRead(day: CoachDay, vibe: CoachVibe, name: string | null, memory: readonly MemoryItem[] = []): string {
  const c = copy.coachChat;
  const ctx = day.ctx;
  const toGo = Math.max(ctx.proteinTargetG - ctx.proteinG, 0);
  const hit = ctx.proteinTargetG > 0 && toGo === 0;
  const parts = [c.greet[vibe][ctx.dayPart](name)];
  // Stage 45: with numbers off, the read is about meals and feeling, never grams.
  if (ctx.calm?.numbersOff) parts.push(copy.calm.coachRead(ctx.meals));
  else if (ctx.meals === 0 && !hit) parts.push(c.read.nothing(Math.round((30 / Math.max(ctx.proteinTargetG, 1)) * 100), ctx.proteinTargetG));
  else if (hit) parts.push(c.read.hit(ctx.proteinG, ctx.proteinTargetG));
  else parts.push(c.read.going(ctx.proteinG, toGo), toGo <= 25 ? c.read.close : c.read.plan);
  const remembered = memoryLine(day, memory);
  if (vibe === 'science') parts.push(c.read.facts[Math.abs(ctx.today.split('-').reduce((n, x) => n + Number(x), 0)) % c.read.facts.length]);
  if (remembered) parts.push(remembered);
  else if (vibe !== 'science' && day.insights.some((i) => i.kind === 'firstMeal' || i.kind === 'mvp')) parts.push(c.read.noticed);
  return parts.join(' ');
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
  /**
   * Women part 6: bleeding or pain a doctor should hear about, so these exact words
   * go out, never the AI's. Better help 3: so do the ones on what's safe to eat.
   */
  urgent?: true;
}

const cook = (r: Recipe | null): CoachAction[] => (r ? [{ kind: 'cook', recipeKey: r.key }] : []);

/** What these are already about gets a better answer from Coach than a page would. */
const OWN_ANSWER: Record<'body' | 'day', readonly CoachTopic[]> = {
  body: ['care', 'medical', 'craving', 'out', 'style', 'money'],
  day: ['care', 'medical', 'craving', 'out', 'style', 'money', 'protein', 'calories', 'snack', 'workout', 'meal', 'week', 'streak', 'water', 'weight'],
};

/** Topics with their own answer, even when the question starts with "why". */
const WHY_ELSEWHERE: readonly CoachTopic[] = [...OWN_ANSWER.body, 'workout', 'weight'];

/**
 * Women part 6: the page of help a message is about (their cycle, a new baby,
 * perimenopause, feeling tired, stress). Pregnant or breastfeeding, cramps
 * belong to the baby page, which says when to call.
 */
export function coachHelp(text: string, topic: CoachTopic, gentle: boolean): HelpTopic | null {
  const found = helpTopicIn(text);
  if (!found) return null;
  const help = found === 'cycle' && gentle ? 'baby' : found;
  const own = help === 'baby' ? OWN_ANSWER.body.slice(0, 2) : help === 'energy' || help === 'calm' ? OWN_ANSWER.day : OWN_ANSWER.body;
  return own.includes(topic) ? null : help;
}

/** Better help 3: what the food check says about the food in a question, or null when that isn't what they asked. */
function safeAnswer(text: string, eatingFor: EatingFor | null): string | null {
  const who = eatingForIn(text) ?? eatingFor;
  const food = who && asksIfSafe(text) ? safeFoodNamed(text, who) : null;
  if (!who || !food) return null;
  const t = copy.safeFood;
  const answer = t.coach(t.foods[food.key].name, t.coachWho[who], t.verdicts[food[who]].toLowerCase(), t.foods[food.key][who]);
  return who === 'pregnant' && food.had && alreadyHad(text) ? `${answer} ${t.had[food.had]}` : answer;
}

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
    if (ctx.meals === 0) return { text: r.proteinStart(ctx.proteinTargetG, dish.name, dish.proteinG), actions: [...cook(dish), { kind: 'plan' }] };
    const line = dish.proteinG >= toGo ? r.proteinThere : r.proteinPart;
    return { text: line(ctx.proteinG, ctx.proteinTargetG, toGo, dish.name, dish.proteinG), actions: [...cook(dish), { kind: 'plan' }] };
  };
  const out = (t: string, actions: CoachAction[] = []): CoachReply => ({ text: t, actions, topic });
  // Stage 45: numbers off, so a filling dish without the grams.
  const calmProtein = (): CoachReply => {
    const dish = proteinRecipe(ctx, extras.prefs, toGo);
    return dish ? out(copy.calm.coachProtein(dish.name), [...cook(dish), { kind: 'log' }]) : out(copy.calm.coachProteinAny, [{ kind: 'ideas' }]);
  };

  // Nothing comes before this one.
  if (inCrisis(text)) return { ...out(r.crisis, [{ kind: 'support' }]), urgent: true };

  // Better help 3: "Can I eat sushi?" while pregnant or breastfeeding has one checked answer, the same as on its page.
  const safe = topic === 'care' || topic === 'medical' ? null : safeAnswer(text, extras.eatingFor ?? (extras.gentle ? 'pregnant' : null));
  // Bleeding, a fever, a bad headache or a baby who moves less comes before any food, in these exact words.
  const watch = extras.watchSigns === true || extras.gentle || eatingForIn(text) !== null;
  const felt = watch ? (callSignIn(text) ?? (safe && worthACall('baby', text) ? 'body' : null)) : null;
  // Throwing up while pregnant isn't a hard time with food; anything else that sounds like one is.
  const sign = topic === 'care' && felt !== 'sick' ? null : felt;
  if (sign) {
    const call = { body: copy.feelGood.coachCall, moves: copy.baby.doctorMoves, head: copy.baby.callLine, sick: copy.baby.callSick }[sign];
    // A headache is most often just that, so what they asked about food is answered too.
    const both = sign === 'head' && safe !== null;
    return { ...out(both ? `${call} ${safe}` : call, [{ kind: 'help', help: 'baby' }, ...(both ? [{ kind: 'safe' as const }] : [])]), urgent: true };
  }
  if (safe) return { ...out(safe, [{ kind: 'safe' }]), urgent: true };

  // Better help 4: "I'm seeing my doctor Friday" gets the page to take along. A dose is still the prescriber's.
  if (extras.visitPage && topic !== 'care' && !DOSE_ASK.test(text) && asksAboutVisit(text)) return out(copy.visit.coach, [{ kind: 'visit' }]);

  // "What's for dinner?" gets it decided. A kid who won't eat gets what helps, and when to call, in these exact words.
  // It's the child who isn't eating there, so only the rest of the message can say it's about her.
  const besides = extras.dinnerPage ? besidesPicky(text) : null;
  const about = besides === null ? topic : coachTopic(besides);
  const dinner = extras.dinnerPage && about !== 'care' && about !== 'medical' ? asksDinner(text) : null;
  if (dinner === 'picky') return { ...out(copy.dinner.coachPicky, [{ kind: 'dinner' }]), urgent: true };

  // "Why am I so tired?" gets the page that looks at her own days, next to whatever tip fits.
  const asked = extras.whyPage && !WHY_ELSEWHERE.includes(topic) ? asksWhy(text) : null;
  const why = asked ? [whyAction(asked.dim)] : [];

  // Stage 46: with the GLP-1 companion on, a tummy question gets a food tip (never medicine advice).
  const tummy = ctx.glp1 && topic !== 'care' && topic !== 'medical' ? tummyKindIn(text) : null;
  if (tummy) return out(copy.glp1.coachTummy(copy.glp1.tips[tummy]), [...why, { kind: 'ideas' }]);
  // Stage 47: with cycle-aware mode on, a period symptom gets a food and comfort tip (never a diagnosis).
  const symptom = ctx.cycle && topic !== 'care' && topic !== 'medical' ? symptomIn(text) : null;
  if (symptom) return out(copy.cycle.coachSymptom(copy.cycle.tips[symptom]), [...why, { kind: 'ideas' }]);

  // Women part 6: something the app has a page for gets that page.
  const help = coachHelp(text, topic, extras.gentle === true);
  if (help && (asked || !(help === 'energy' && ctx.recovery))) {
    const page: CoachAction[] = [{ kind: 'help', help }];
    if (worthACall(help, text)) return { ...out(help === 'baby' ? copy.feelGood.coachCall : copy.cycle.coachHeavy, page), urgent: true };
    // A symptom gets the tip for it first, even before cycle mode is on.
    const cramp = help === 'cycle' ? symptomIn(text) : null;
    if (asked && !cramp) return out(help === 'energy' || help === 'calm' ? copy.why.coach : copy.feelGood.coachHelp[help], [...why, ...page]);
    return out(cramp ? copy.cycle.coachSymptom(copy.cycle.tips[cramp]) : copy.feelGood.coachHelp[help], page);
  }

  if (asked) return out(copy.why.coach, why);
  if (dinner) return out(copy.dinner.coachDinner, [{ kind: 'dinner' }]);

  switch (topic) {
    case 'care':
      return out(r.care, [{ kind: 'support' }]);
    case 'medical':
      // Stage 46: a dose question is always for the prescriber; a GLP-1 medicine gets the food side.
      if (DOSE_ASK.test(text)) return out(copy.glp1.coachDose, [{ kind: 'ideas' }]);
      if (GLP1_NAMES.test(text)) return out(copy.glp1.coachGlp1, [{ kind: 'ideas' }]);
      return out(r.medical, [{ kind: 'ideas' }]);
    case 'out': {
      const place = placeIn(text);
      return place ? out(r.out(place), [{ kind: 'out', place }]) : out(r.outAny, [{ kind: 'out' }]);
    }
    case 'style':
      return out(r.style, [{ kind: 'personal' }]);
    case 'craving': {
      const craving = cravingFor(text);
      const flips = craving ? suitableFlips(craving, extras.prefs.diet, extras.prefs.avoid, extras.prefs.practices ?? [], extras.prefs.expecting === true) : [];
      // Stage 47: before a period, cravings are normal, and Coach says so first.
      // Stage 48: the same on a recovery day.
      const normal = ctx.recovery ? copy.recovery.coachCravings : ctx.cycle?.phase === 'luteal' ? copy.cycle.coachCravingPhase : null;
      const withNormal = (t: string) => (normal ? `${normal} ${t}` : t);
      if (!craving || flips.length === 0) return out(withNormal(r.cravingAny), [{ kind: 'flip' }]);
      const flip = craving.flips[flips[turn % flips.length]];
      return out(withNormal(r.craving(craving.label.toLowerCase(), flip.name, Math.round(flip.protein_g))), [{ kind: 'flip' }]);
    }
    case 'money': {
      // Stage 49: the cheapest protein that suits them, off the shelf.
      const v = copy.value;
      const shelf = proteinShelf(extras.prefs, extras.prices ?? {});
      const name = (i: number) => v.foods[shelf[i].key] ?? shelf[i].key;
      if (shelf.length === 0) return out(v.coachMoneyNone, [{ kind: 'value' }]);
      if (ctx.calm?.numbersOff && shelf.length >= 3) return out(v.coachMoneyCalm(name(0), name(1), name(2)), [{ kind: 'value' }]);
      if (ctx.calm?.numbersOff) return out(v.coachMoneyNone, [{ kind: 'value' }]);
      if (shelf.length < 3) return out(v.coachMoneyOne(name(0), shelf[0].per20g), [{ kind: 'value' }]);
      return out(v.coachMoney(name(0), shelf[0].per20g, name(1), name(2)), [{ kind: 'value' }, { kind: 'shopping' }]);
    }
    case 'protein': {
      if (ctx.calm?.numbersOff) return calmProtein();
      const a = proteinAnswer();
      return out(a.text, a.actions);
    }
    case 'calories': {
      if (ctx.calm?.numbersOff) return calmProtein();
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
      // Stage 53: the Spanish meal words too ("desayuno", "almuerzo", "cena", "esta noche").
      const meal = /\bbreakfast\b|desayun/.test(t)
        ? 'breakfast'
        : /\blunch\b|almuerz|almorzar/.test(t)
          ? 'lunch'
          : /\b(dinner|tonight|supper)\b|cena|cenar|esta noche/.test(t)
            ? 'dinner'
            : mealForDayPart(ctx.dayPart);
      const dish = pickRecipe(meal, ctx.today, extras.prefs, turn);
      return dish
        ? out(r.meal(r.mealNames[meal], dish.name, dish.proteinG, dish.minutes, dish.hook), [...cook(dish), { kind: 'fridge' }])
        : out(r.mealNone(r.mealNames[meal]), [{ kind: 'ideas' }]);
    }
    case 'workout': {
      const dish = proteinRecipe({ ...ctx, dayPart: 'night' }, extras.prefs, 25);
      const answer = dish ? r.workout(dish.name, dish.proteinG) : r.workoutPlain;
      // Stage 48: lifted today but protein isn't in yet, so it's half a muscle day.
      return out(ctx.muscle?.liftedToday && !ctx.muscle.muscleToday ? `${copy.muscle.coachLifted} ${answer}` : answer, [{ kind: 'workout' }]);
    }
    case 'week': {
      const strong = ctx.loggedDaysWeek >= 4 || ctx.proteinDaysWeek >= 3;
      return out(`${r.week(ctx.loggedDaysWeek, ctx.proteinDaysWeek, ctx.powerUpsWeek)} ${strong ? r.weekStrong : r.weekBuilding}`, [{ kind: 'noticed' }, { kind: 'progress' }]);
    }
    case 'streak':
      return out(ctx.streak === 0 ? r.streakNone : ctx.loggedToday ? r.streak(ctx.streak) : r.streakToday(ctx.streak), ctx.loggedToday ? [] : [{ kind: 'log' }]);
    case 'water':
      return out(r.water(ctx.waterGlasses), [{ kind: 'health' }]);
    case 'sleep':
      // Stage 48: after a short or rough night, hunger runs higher and that's normal.
      if (ctx.recovery?.reasons.some((k) => k !== 'hard_workout')) return out(copy.recovery.coachSleep, [{ kind: 'ideas' }]);
      return out(r.sleep, [{ kind: 'checkin' }]);
    case 'weight':
      return out(extras.gentle ? r.weightGentle : r.weight, [{ kind: 'progress' }]);
    case 'hello':
      return out(r.hello(extras.name), [{ kind: 'plan' }, { kind: 'quiz' }]);
    case 'thanks':
      return out(r.thanks);
    default:
      return out(r.other, [{ kind: 'plan' }, { kind: 'fridge' }]);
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

// ---------- Messages ----------

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const msg = (role: CoachMessage['role'], text: string, actions: CoachAction[] = [], card?: CoachCard): CoachMessage => ({
  id: randomUUID(),
  role,
  text,
  actions,
  at: new Date().toISOString(),
  ...(card ? { card } : {}),
});

function push(...messages: CoachMessage[]): void {
  coachStore.set((s) => ({ ...s, messages: [...s.messages, ...messages].slice(-COACH_KEEP) }));
  save();
}

/** Shows the person's message, types for a moment, then adds the coach's answer (if still the same chat). */
async function exchange(mine: CoachMessage | null, answer: () => Promise<CoachMessage[]> | CoachMessage[]): Promise<boolean> {
  const start = coachStore.get();
  if (start.typing || !start.userId) return false;
  coachStore.set((s) => ({ ...s, messages: mine ? [...s.messages, mine].slice(-COACH_KEEP) : s.messages, typing: true, suggestions: [] }));
  save();
  const [replies] = await Promise.all([answer(), wait(typingMs)]);
  if (coachStore.get().userId !== start.userId) return false;
  coachStore.set((s) => ({ ...s, typing: false }));
  push(...replies);
  return true;
}

function updateCard(id: string, change: (card: CoachCard) => CoachCard): void {
  coachStore.set((s) => ({ ...s, messages: s.messages.map((m) => (m.id === id && m.card ? { ...m, card: change(m.card) } : m)) }));
  save();
}

// ---------- Asking the AI ----------

type AiAnswer =
  | { status: 'ok'; reply: string; actions: CoachActionKind[]; suggestions: string[]; dish: InlineRecipe | null; remember: MemoryFact[] }
  | { status: 'limit'; scope: AiLimitScope | null }
  | { status: 'fallback' };

/** Stage 50: which limit stopped the AI coach today (the free plan's shows a link to Plus). */
export const coachLimitScopeStore = createStore<AiLimitScope | null>(null);

function parseFacts(v: unknown): MemoryFact[] {
  if (!Array.isArray(v)) return [];
  return v
    .flatMap((x): MemoryFact[] => {
      const f = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
      return (MEMORY_KINDS as readonly unknown[]).includes(f.kind) && typeof f.text === 'string' ? [{ kind: f.kind as MemoryFact['kind'], text: f.text }] : [];
    })
    .slice(0, 2);
}

function aiAllowed(): boolean {
  // Guests get the built-in coach, unless they're on Plus (Stage 50).
  return (!sessionStore.get().isGuest || plusOnNow()) && !coachStore.get().limited;
}

async function askAi(turns: { role: 'user' | 'coach'; text: string }[], ctx: CoachContext): Promise<AiAnswer> {
  try {
    const { data, error } = await getSupabase().functions.invoke('coach-chat', {
      timeout: AI_WAIT_MS['coach-chat'],
      body: { tz: deviceTimeZone(), lang: currentLanguage(), context: ctx, messages: turns.slice(-COACH_HISTORY_SENT), memory: memoryForCoach() },
    });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && typeof data.reply === 'string' && data.reply.trim()) {
      const actions = (Array.isArray(data.actions) ? data.actions : []).filter((a: unknown): a is CoachActionKind => (COACH_ACTIONS as readonly unknown[]).includes(a));
      const suggestions = (Array.isArray(data.suggestions) ? data.suggestions : []).filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 3);
      const dish = parseRecipe(data.dish);
      return {
        status: 'ok',
        reply: data.reply.trim(),
        actions: actions.slice(0, 2),
        suggestions,
        dish: dish && dish.ingredients.length > 0 && dish.steps.length > 0 ? dish : null,
        remember: parseFacts(data.remember),
      };
    }
    return data.status === 'limit' ? { status: 'limit', scope: isAiLimitScope(data.scope) ? data.scope : null } : { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}

const history = () => coachStore.get().messages.map((m) => ({ role: m.role, text: m.text }));

// ---------- Memory (Stage 39) ----------

/** The prefs with what the coach remembers right now (just after something new was told). */
function freshExtras(extras: CoachExtras): CoachExtras {
  const picks = memoryPicks();
  return { ...extras, prefs: { ...extras.prefs, avoid: [...new Set([...extras.prefs.avoid, ...picks.avoid])], leaveOut: picks.leaveOut, loves: picks.loves } };
}

/** Facts Claude noticed that aren't kept yet (told twice, a fact stays where it is). */
function newFacts(facts: readonly MemoryFact[]): MemoryFact[] {
  const known = new Set(coachMemoryStore.get().items.map(memoryKey));
  return facts.filter((f) => !known.has(memoryKey(f)));
}

/** What's still kept of what an answer saved (a later fact about the same food replaces an earlier one). */
function stillKept(items: readonly MemoryItem[]): Remembered[] {
  const kept = coachMemoryStore.get().items;
  return items.filter((i) => kept.some((k) => k.id === i.id)).map(({ id, text }) => ({ id, text }));
}

function withRemembered(message: CoachMessage, items: readonly MemoryItem[]): CoachMessage {
  const remembered = stillKept(items);
  return remembered.length > 0 ? { ...message, remembered } : message;
}

/** The built-in coach, just told something worth keeping: says it's noted, then answers with the new picks. */
function notedReply(text: string, ctx: CoachContext, extras: CoachExtras, turn: number, kept: readonly MemoryItem[]): { text: string; actions: CoachAction[] } {
  const m = copy.coachMemory;
  const local = builtInCoachReply(text, ctx, extras, turn);
  if (local.topic !== 'other' && local.topic !== 'hello' && local.topic !== 'thanks') return { text: `${m.ackShort} ${local.text}`, actions: local.actions };
  const kind = kept[0].kind;
  if (kind === 'love' || kind === 'nope') {
    const dish = recipesFor(mealForDayPart(ctx.dayPart), extras.prefs)[0] ?? null;
    return { text: m.ack[kind], actions: [...cook(dish), { kind: 'plan' }] };
  }
  return { text: m.ack[kind], actions: [{ kind: 'plan' }] };
}

/** Undo on "Saved to memory": forgets what that answer saved. */
export function undoRemembered(messageId: string): void {
  const message = coachStore.get().messages.find((m) => m.id === messageId);
  if (!message?.remembered || message.forgotten) return;
  forgetMemory(message.remembered.map((r) => r.id));
  coachStore.set((s) => ({ ...s, messages: s.messages.map((m) => (m.id === messageId ? { ...m, forgotten: true } : m)) }));
  save();
}

// ---------- Sunday notes (Stage 39) ----------

/** Sunday notes as an answer: the person's question (if they asked), then the notes card. */
export async function showNotes(day: CoachDay, options: { text?: string; auto?: boolean } = {}): Promise<boolean> {
  const m = copy.coachMemory;
  const w = notesWeek(day.ctx.today, day.appMinutes);
  const frame: NotesFrame = { weekStart: w.weekStart, through: w.through, soFar: w.soFar, nextWeek: w.nextWeek };
  const { next } = notesFor(frame, day);
  if (!w.soFar) markNotesSeen(w.weekStart);
  const intro = w.soFar ? m.introSoFar : w.weekStart === weekStart(day.ctx.today) ? m.introDue : m.introLast;
  const ok = await exchange(options.text ? msg('user', options.text) : null, () => [msg('coach', intro, [], { kind: 'notes', frame, next, started: false })]);
  if (!ok) return false;
  coachStore.set((s) => ({ ...s, suggestions: coachSuggestions(day.ctx, 'week') }));
  track('coach_notes_viewed', { auto: options.auto === true, so_far: w.soFar });
  return true;
}

/** A notes card's numbers, worked out from the logs now (so a meal fixed later counts). */
export function notesFor(frame: NotesFrame, day: CoachDay) {
  return weekNotes(frame, day.week, coachMemoryStore.get().experiments, day.wins);
}

/** "I'm in": starts the experiment on a notes card. */
export function startNotesExperiment(messageId: string): void {
  const card = coachStore.get().messages.find((m) => m.id === messageId)?.card;
  if (!card || card.kind !== 'notes' || !card.next || card.started) return;
  startExperiment(card.next, card.frame.nextWeek);
  updateCard(messageId, (c) => (c.kind === 'notes' ? { ...c, started: true } : c));
}

/** This week's experiment, done: the coach says so, once. Returns whether it did. */
export function cheerIfDone(day: CoachDay): boolean {
  const e = day.experiment;
  const s = coachStore.get();
  if (!e || !e.hit || !s.userId || s.date !== day.ctx.today || s.typing) return false;
  if (!cheerExperiment(e)) return false;
  push(msg('coach', copy.coachMemory.experimentDone(copy.coachMemory.experiments[e.key].title), [{ kind: 'progress' }]));
  return true;
}

/** After a hard moment, the way to someone to talk to stays on every answer for the rest of the day. */
function withSupport(actions: CoachAction[]): CoachAction[] {
  const hard = coachStore.get().messages.some((m) => m.role === 'user' && inCrisis(m.text));
  return hard && !actions.some((a) => a.kind === 'support') ? [{ kind: 'support' }, ...actions] : actions;
}

/** Sends a message and adds the coach's answer. A move asked in words runs the move. */
export async function askCoach(raw: string, day: CoachDay, extras: CoachExtras): Promise<void> {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, 400);
  const start = coachStore.get();
  if (!text || start.typing || !start.userId) return;
  const ctx = day.ctx;
  const turn = start.messages.filter((m) => m.role === 'coach').length;
  const local = builtInCoachReply(text, ctx, extras, turn);
  // Hard moments and medical questions never turn into a game.
  // Stage 38: a recipe link pasted in is grabbed, no AI needed to see that.
  const link = local.topic === 'care' ? null : findLink(raw);
  if (link && isOpenableLink(link)) {
    const ok = await exchange(msg('user', text), () => [msg('coach', copy.grab.coachLink, [{ kind: 'grab', url: link }])]);
    if (ok) track('coach_asked', { topic: 'link', source: 'built_in' });
    return;
  }
  const sensitive = local.topic === 'care' || local.topic === 'medical';
  // Stage 39: what they tell the coach about themselves is kept (never in a hard moment or a medical question).
  const told = sensitive ? [] : memoryFromMessage(text);
  const move = sensitive || local.urgent ? null : coachMoveFor(text);
  if (move) {
    await runMove(move, day, extras, { text, told });
    return;
  }
  if (local.topic === 'week') {
    if (await showNotes(day, { text })) track('coach_asked', { topic: 'week', source: 'built_in' });
    return;
  }

  let ai: AiAnswer = { status: 'fallback' };
  const mine = msg('user', text);
  const ok = await exchange(mine, async () => {
    const keptNow = told.length > 0 ? remember(told, 'built_in') : [];
    // Guests keep their few AI actions for photo scans; the built-in coach answers them.
    if (aiAllowed() && local.topic !== 'care' && !local.urgent) ai = await askAi(history(), ctx);
    if (ai.status === 'ok') {
      const kept = [...keptNow, ...(sensitive ? [] : remember(newFacts(ai.remember), 'ai'))];
      // An eating-out button opens the power order at the place they named.
      const place = placeIn(text);
      const actions: CoachAction[] = ai.actions.map((kind) => (kind === 'out' && place ? { kind, place } : { kind }));
      const page = local.actions.find((a) => a.kind === 'help' || a.kind === 'visit' || a.kind === 'why' || a.kind === 'dinner');
      if (page) actions.push(page);
      const card: CoachCard | undefined = ai.dish && !(extras.prefs.expecting && riskyDish(ai.dish)) ? { kind: 'dish', from: 'ai', options: [], index: 0, recipe: ai.dish, listed: false, spin: 0 } : undefined;
      return [withRemembered(msg('coach', ai.reply, withSupport(actions), card), kept)];
    }
    const answer = keptNow.length > 0 ? notedReply(text, ctx, freshExtras(extras), turn, keptNow) : local;
    return [withRemembered(msg('coach', ai.status === 'limit' ? `${copy.coachChat.limit} ${answer.text}` : answer.text, withSupport(answer.actions)), keptNow)];
  });
  if (!ok) return;
  const answered = ai as AiAnswer;
  coachStore.set((s) => ({
    ...s,
    suggestions: answered.status === 'ok' && answered.suggestions.length > 0 ? answered.suggestions : coachSuggestions(ctx, local.topic),
    limited: s.limited || answered.status === 'limit',
  }));
  if (answered.status === 'limit') coachLimitScopeStore.set(answered.scope);
  track('coach_asked', { topic: local.topic, source: answered.status === 'ok' ? 'ai' : 'built_in' });
}

// ---------- Moves ----------

const seedNow = () => Date.now() % 1_000_000_007;

/** Runs a move: the person's tap (or words) as their message, then the coach's card. */
export async function runMove(move: CoachMove, day: CoachDay, given: CoachExtras, options: { text?: string; told?: readonly MemoryFact[] } = {}): Promise<void> {
  const c = copy.coachChat;
  const ctx = day.ctx;
  const mine = msg('user', options.text ?? c.moves[move].ask);
  const ok = await exchange(mine, async (): Promise<CoachMessage[]> => {
    // Stage 39: something told along with a move is kept, and the move's picks use it.
    const kept = options.told && options.told.length > 0 ? remember(options.told, 'built_in') : [];
    const extras = kept.length > 0 ? freshExtras(given) : given;
    const answer = await moveAnswer(move, day, extras, options.text);
    return answer.length > 0 && kept.length > 0 ? [withRemembered(answer[0], kept), ...answer.slice(1)] : answer;
  });
  if (!ok) return;
  coachStore.set((s) => ({ ...s, suggestions: coachSuggestions(ctx) }));
  track('coach_move_used', { move, typed: options.text !== undefined });
}

async function moveAnswer(move: CoachMove, day: CoachDay, extras: CoachExtras, typed: string | undefined): Promise<CoachMessage[]> {
  const c = copy.coachChat;
  const ctx = day.ctx;
  switch (move) {
    case 'plan': {
      const reroll = coachStore.get().pathReroll;
      const path = proteinPath({ appMinutes: day.appMinutes, mealMinutes: day.mealsToday.map((m) => m.minutes), proteinG: ctx.proteinG, targetG: ctx.proteinTargetG, prefs: extras.prefs, reroll, fixed: extras.fixed });
      const text = path.stops.length > 0 ? c.path.intro(path.landsAtG, path.targetG) : path.fromG >= path.targetG ? c.path.done(path.fromG) : c.path.none;
      return [msg('coach', text, path.stops.length > 0 ? [] : [{ kind: path.fromG >= path.targetG ? 'quiz' : 'ideas' }], { kind: 'path', path, reroll })];
    }
    case 'fridge': {
      const named = typed ? fridgeItemsIn(typed, extras.prefs.diet, extras.prefs.avoid) : [];
      if (named.length === 0) return [msg('coach', c.fridge.ask, [], { kind: 'fridge', selected: [], done: false })];
      // Their own words go to Claude when the cookbook can't use enough of it.
      return [msg('coach', c.fridge.ask, [], { kind: 'fridge', selected: named, done: true }), await fridgeDish(named, day, extras, history())];
    }
    case 'surprise': {
      const dish = surpriseDish(extras.prefs, seedNow());
      if (!dish) return [msg('coach', c.surprise.none, [{ kind: 'ideas' }])];
      return [msg('coach', c.surprise.intro, [], { kind: 'dish', from: 'surprise', options: [{ recipeKey: dish.key, have: [], need: [] }], index: 0, recipe: null, listed: false, spin: 0 })];
    }
    case 'quiz':
      return [msg('coach', c.quiz.intro, [], { kind: 'quiz', rounds: quizRounds(seedNow(), extras.prefs.diet, extras.prefs.avoid), picks: [], bestBefore: coachStore.get().quizBest })];
    case 'noticed': {
      const early = day.insights.find((i) => i.kind === 'early');
      return [msg('coach', early && early.kind === 'early' ? c.noticed.early(early.days) : c.noticed.intro, early ? [{ kind: 'log' }] : [], early ? undefined : { kind: 'noticed', insights: day.insights })];
    }
    case 'plate': {
      const last = day.mealsToday[0];
      if (!last) return [msg('coach', c.plate.none, [{ kind: 'log' }])];
      return [
        msg('coach', c.plate.text(last.name, last.proteinG), [], {
          kind: 'plate',
          meal: last.name,
          proteinG: last.proteinG,
          boosts: plateBoosts(last.proteinG, extras.prefs.diet, extras.prefs.avoid),
          added: [],
        }),
      ];
    }
  }
}

/** A coach action chip that is a move runs it; anything else is a place in the app (the screen handles those). */
export function isMoveAction(kind: CoachAction['kind']): kind is CoachMove {
  return isCoachMove(kind);
}

/**
 * Fridge raid's answer: the cookbook's best match when it uses two or more of
 * what they picked (or the one thing, when that's all); otherwise Claude (when
 * it can) makes a dish up from it.
 */
async function fridgeDish(selected: readonly string[], day: CoachDay, extras: CoachExtras, turns: { role: 'user' | 'coach'; text: string }[]): Promise<CoachMessage> {
  const best = fridgeMatches(selected, extras.prefs)[0];
  const weak = !best || fridgeItemsUsed(best, selected).length < Math.min(selected.length, 2);
  if (weak && aiAllowed()) {
    const ai = await askAi(turns, day.ctx);
    if (ai.status === 'ok' && ai.dish) return msg('coach', copy.coachChat.fridge.madeUp, [], { kind: 'dish', from: 'ai', options: [], index: 0, recipe: ai.dish, listed: false, spin: 0 });
    if (ai.status === 'limit') {
      coachStore.set((s) => ({ ...s, limited: true }));
      coachLimitScopeStore.set(ai.scope);
    }
  }
  return fridgeAnswer(selected, extras);
}

function fridgeAnswer(selected: readonly string[], extras: CoachExtras): CoachMessage {
  const c = copy.coachChat.fridge;
  const matches = fridgeMatches(selected, extras.prefs).slice(0, 5);
  const best = matches[0];
  if (!best) return msg('coach', c.none, [{ kind: 'ideas' }]);
  return msg('coach', c.found(best.have.length, best.have.length + best.need.length), [], { kind: 'dish', from: 'fridge', options: matches, index: 0, recipe: null, listed: false, spin: 0 });
}

/** Fridge raid: toggles a kitchen item on the picker. */
export function toggleFridgeItem(messageId: string, key: string): void {
  updateCard(messageId, (card) =>
    card.kind === 'fridge' && !card.done ? { ...card, selected: card.selected.includes(key) ? card.selected.filter((k) => k !== key) : [...card.selected, key] } : card,
  );
}

/** Fridge raid: builds the dish from what was tapped. */
export async function buildFridgeDish(messageId: string, day: CoachDay, extras: CoachExtras): Promise<void> {
  const card = coachStore.get().messages.find((m) => m.id === messageId)?.card;
  if (!card || card.kind !== 'fridge' || card.done || card.selected.length === 0) return;
  updateCard(messageId, (c) => (c.kind === 'fridge' ? { ...c, done: true } : c));
  const names = card.selected.map((k) => copy.coachChat.fridge.items[k] ?? k).join(', ');
  await exchange(null, async () => [await fridgeDish(card.selected, day, extras, [...history(), { role: 'user', text: `I have: ${names}. Make me one high-protein dish mostly from these.` }])]);
}

/** The next fridge match, or (for a surprise) a new spin. */
export function nextDish(messageId: string, extras: CoachExtras): void {
  updateCard(messageId, (card) => {
    if (card.kind !== 'dish') return card;
    if (card.from === 'surprise') {
      const current = card.options[card.index]?.recipeKey ?? null;
      const dish = surpriseDish(extras.prefs, seedNow() + card.spin + 1, current);
      return dish ? { ...card, options: [...card.options, { recipeKey: dish.key, have: [], need: [] }].slice(-10), index: Math.min(card.options.length, 9), spin: card.spin + 1 } : card;
    }
    return card.options.length > 1 ? { ...card, index: (card.index + 1) % card.options.length, listed: false } : card;
  });
}

/** Puts what the dish still needs on the shopping list. */
export async function listDishNeeds(messageId: string): Promise<void> {
  const card = coachStore.get().messages.find((m) => m.id === messageId)?.card;
  if (!card || card.kind !== 'dish' || card.listed) return;
  const option = card.options[card.index];
  const name = card.recipe?.name ?? recipeByKey(option?.recipeKey)?.name ?? null;
  const need = option?.need ?? [];
  if (need.length === 0) return;
  updateCard(messageId, (c) => (c.kind === 'dish' ? { ...c, listed: true } : c));
  await addToShoppingList(need, name, 'coach');
}

/** Plan my day's path for today at a reroll. */
function pathAt(day: CoachDay, extras: CoachExtras, reroll: number): ProteinPath {
  return proteinPath({ appMinutes: day.appMinutes, mealMinutes: day.mealsToday.map((m) => m.minutes), proteinG: day.ctx.proteinG, targetG: day.ctx.proteinTargetG, prefs: extras.prefs, reroll, fixed: extras.fixed });
}

/** Sets today's reroll, and the path card (if any) with it: the line above it says where the path lands, so it changes too. */
function applyReroll(messageId: string | null, reroll: number, day: CoachDay, extras: CoachExtras): void {
  const path = pathAt(day, extras, reroll);
  if (path.stops.length === 0) return;
  coachStore.set((s) => ({
    ...s,
    pathReroll: reroll,
    messages: s.messages.map((m) => (m.id === messageId ? { ...m, text: copy.coachChat.path.intro(path.landsAtG, path.targetG), card: { kind: 'path', path, reroll } } : m)),
  }));
  save();
}

/** Plan my day: a different set of dishes for the same path. The nudges follow the new dishes. */
export function rerollPath(messageId: string, day: CoachDay, extras: CoachExtras): void {
  const card = coachStore.get().messages.find((m) => m.id === messageId)?.card;
  if (!card || card.kind !== 'path') return;
  applyReroll(messageId, card.reroll + 1, day, extras);
}

/** Stage 35, "Swap dish" on the next stop: today's next reroll, with the latest Plan my day card (if any) following it. */
export function rerollToday(day: CoachDay, extras: CoachExtras): void {
  const s = coachStore.get();
  const last = [...s.messages].reverse().find((m) => m.card?.kind === 'path');
  applyReroll(last?.id ?? null, s.pathReroll + 1, day, extras);
}

/** Protein quiz: answers the current round. Resolves to whether it was right. */
export function answerQuiz(messageId: string, pick: 0 | 1): boolean | null {
  const card = coachStore.get().messages.find((m) => m.id === messageId)?.card;
  if (!card || card.kind !== 'quiz' || card.picks.length >= card.rounds.length) return null;
  const round = card.rounds[card.picks.length];
  const right = quizAnswer(round) === pick;
  const picks = [...card.picks, pick];
  updateCard(messageId, (c) => (c.kind === 'quiz' ? { ...c, picks } : c));
  if (picks.length === card.rounds.length) {
    const score = quizScore({ ...card, picks });
    const best = coachStore.get().quizBest;
    if (score > best) coachStore.set((s) => ({ ...s, quizBest: score }));
    save();
    track('coach_quiz_done', { score, rounds: card.rounds.length, new_best: score > best });
  }
  return right;
}

export function quizScore(card: { rounds: QuizRound[]; picks: (0 | 1)[] }): number {
  return card.picks.filter((p, i) => card.rounds[i] && quizAnswer(card.rounds[i]) === p).length;
}

/** Right answers in a row, counting back from the latest. */
export function quizCombo(card: { rounds: QuizRound[]; picks: (0 | 1)[] }): number {
  let n = 0;
  for (let i = card.picks.length - 1; i >= 0 && quizAnswer(card.rounds[i]) === card.picks[i]; i--) n++;
  return n;
}

/** Rate my plate: logs an easy boost as its own meal. */
export function addPlateBoost(messageId: string, key: string): void {
  const card = coachStore.get().messages.find((m) => m.id === messageId)?.card;
  const boost = boostByKey(key);
  if (!card || card.kind !== 'plate' || !boost || card.added.includes(key)) return;
  // A boost is a plain food with typical numbers, not a cooked idea, so it
  // doesn't count toward cooking quests, seasons or Wrapped.
  const meal = logMeal({ foodName: boost.name, portion: copy.cook.portion, servings: 1, caloriesPerServing: boost.calories, proteinGPerServing: boost.proteinG, isEstimate: true, source: 'search' });
  if (!meal) return;
  updateCard(messageId, (c) => (c.kind === 'plate' ? { ...c, added: [...c.added, key] } : c));
  track('coach_action_tapped', { kind: 'boost' });
}

export async function clearCoach(userId: string | null, options: { erase: boolean }): Promise<void> {
  coachStore.set(EMPTY);
  coachLimitScopeStore.set(null);
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
