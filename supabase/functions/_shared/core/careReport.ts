// Stage 51: the report for a dietitian, doctor or trainer. The last 2 or 4 full
// weeks, made on the phone from what's already there: meals (the last 35 days
// are on the phone), workouts, the good morning check-in's sleep, feel checks,
// hunger and fullness ratings, and the GLP-1 tummy check. Nothing is uploaded.
//
// Every average is over the days with food logged, so a day with no logs never
// reads as a day of not eating. The report never praises eating less, and
// calories are only in it when the person adds them.

import { addDays, daysBetween, toAppDay, wallClockMinutes } from './days.ts';
import { FEEL_DIMS, type FeelCheck, type FeelDim, type FeelPattern } from './feel.ts';
import { FULLNESS_MAX, FULLNESS_SATISFIED, type FullnessEntry } from './fullness.ts';
import { type Glp1Form, TUMMY_KINDS, type TummyKind, type TummyLog } from './glp1.ts';
import { mealCalories, mealProtein, type MealRecord } from './meals.ts';
import { REMINDER_ID_PREFIX } from './reminders.ts';
import { mealFiber, mealPlants, PLANT_GROUPS, type PlantGroup, plantByKey } from './plants.ts';
import type { LocalDate } from './types.ts';
import type { WorkoutActivity, WorkoutRecord } from './workouts.ts';

/** How far back a report looks, in days (whole weeks). */
export const REPORT_RANGES = [14, 28] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];

/** Who it's for: it sets the title and the order of the sections. */
export const REPORT_AUDIENCES = ['dietitian', 'doctor', 'trainer', 'me'] as const;
export type ReportAudience = (typeof REPORT_AUDIENCES)[number];

/** The parts someone can put in or take out. */
export const REPORT_PARTS = ['grams', 'calories', 'plants', 'rhythm', 'sleep', 'feel', 'fullness', 'moves', 'foods', 'glp1', 'days'] as const;
export type ReportPart = (typeof REPORT_PARTS)[number];

/** Each audience's order: what they look at first leads. The day-by-day table is always last. */
export const PART_ORDER: Record<ReportAudience, readonly ReportPart[]> = {
  dietitian: ['grams', 'calories', 'plants', 'rhythm', 'foods', 'fullness', 'feel', 'sleep', 'moves', 'glp1', 'days'],
  doctor: ['glp1', 'sleep', 'feel', 'grams', 'calories', 'plants', 'rhythm', 'fullness', 'moves', 'foods', 'days'],
  trainer: ['grams', 'calories', 'moves', 'sleep', 'feel', 'rhythm', 'plants', 'foods', 'fullness', 'glp1', 'days'],
  me: ['grams', 'calories', 'plants', 'rhythm', 'foods', 'fullness', 'feel', 'sleep', 'moves', 'glp1', 'days'],
};

/** The longest the "Questions for my visit" note can be. */
export const NOTE_MAX_CHARS = 600;
/** The longest the name on the report can be. */
export const NAME_MAX_CHARS = 60;
/** A report reads best with this many days of food logged; fewer still works, with a note. */
export const REPORT_FEW_DAYS = 5;
/** Foods listed in "Most logged". */
export const TOP_FOODS = 8;
/** Plants named in "Most eaten". */
export const TOP_PLANTS = 8;

export function isReportRange(value: unknown): value is ReportRange {
  return value === 14 || value === 28;
}

export function isReportAudience(value: unknown): value is ReportAudience {
  return typeof value === 'string' && (REPORT_AUDIENCES as readonly string[]).includes(value);
}

export function isReportPart(value: unknown): value is ReportPart {
  return typeof value === 'string' && (REPORT_PARTS as readonly string[]).includes(value);
}

/** What the phone has, for the parts that only show when there's something to show. */
export interface PartsContext {
  numbersOff: boolean;
  glp1On: boolean;
  hasFullness: boolean;
}

/** The parts that can be picked: calories never with numbers off, GLP-1 only when it's on, fullness only with ratings. */
export function availableParts(ctx: PartsContext): ReportPart[] {
  return REPORT_PARTS.filter((part) => {
    if (part === 'calories') return !ctx.numbersOff;
    if (part === 'glp1') return ctx.glp1On;
    if (part === 'fullness') return ctx.hasFullness;
    return true;
  });
}

/** What a first report holds: everything but calories, and grams only with numbers on. */
export function defaultParts(ctx: PartsContext): ReportPart[] {
  return availableParts(ctx).filter((part) => part !== 'calories' && !(part === 'grams' && ctx.numbersOff));
}

/** The picked parts that can show now, in the audience's order. */
export function orderedParts(picked: readonly ReportPart[], audience: ReportAudience, ctx: PartsContext): ReportPart[] {
  const can = new Set(availableParts(ctx));
  const want = new Set(picked);
  return PART_ORDER[audience].filter((part) => can.has(part) && want.has(part));
}

/** The report's days: the last `range` full app days, ending yesterday. */
export function reportSpan(today: LocalDate, range: ReportRange): { from: LocalDate; to: LocalDate } {
  const to = addDays(today, -1);
  return { from: addDays(to, -(range - 1)), to };
}

export interface ReportDay {
  date: LocalDate;
  meals: number;
  proteinG: number;
  fiberG: number;
  plants: number;
  calories: number;
  /** Wall-clock minutes of the first and last meal, or null with no meals. */
  firstMeal: number | null;
  lastMeal: number | null;
  /** From the good morning check-in. */
  sleepHours: number | null;
  sleepQuality: number | null;
  /** The day's feel checks, averaged (1 to 5, one decimal). */
  energy: number | null;
  mood: number | null;
  gut: number | null;
  moveMinutes: number;
  /** The GLP-1 tummy check: null when there wasn't one, [] when all good. */
  tummy: TummyKind[] | null;
}

export interface ReportFood {
  name: string;
  times: number;
  /** Per time logged, on average. */
  proteinG: number;
  calories: number;
}

export interface CareReport {
  from: LocalDate;
  to: LocalDate;
  dayCount: number;
  /** Days with at least one meal logged. */
  loggedDays: number;
  days: ReportDay[];
  protein: { avgG: number | null; targetG: number; hitDays: number; bestG: number | null };
  fiber: { avgG: number | null; targetG: number; hitDays: number };
  calories: { avg: number | null };
  plants: {
    distinct: number;
    /** Each 7-day block of the report, oldest first. */
    weeks: { from: LocalDate; count: number }[];
    groups: { group: PlantGroup; count: number }[];
    /** Most days eaten first. */
    top: { name: string; days: number }[];
  };
  rhythm: {
    mealsPerDay: number | null;
    /** Median wall-clock minutes, rounded to 5. */
    firstMeal: number | null;
    lastMeal: number | null;
    firstMealProteinG: number | null;
  };
  sleep: { nights: number; avgHours: number | null; avgQuality: number | null };
  feel: { days: number; avg: Record<FeelDim, number | null> };
  fullness: {
    /** Counts of each level, 1 to 5. */
    before: number[];
    after: number[];
    rated: number;
    comfy: number;
  };
  moves: { days: number; minutes: number; activities: { activity: WorkoutActivity; times: number; minutes: number }[] };
  foods: ReportFood[];
  patterns: FeelPattern[];
  glp1: { form: Glp1Form | null; shotDay: number | null; checks: number; goodDays: number; kinds: { kind: TummyKind; days: number }[] } | null;
}

export interface ReportInput {
  from: LocalDate;
  to: LocalDate;
  timeZone: string;
  meals: Iterable<MealRecord>;
  workouts: Iterable<WorkoutRecord>;
  sleep: readonly { date: LocalDate; hours: number; quality: number }[];
  feel: readonly FeelCheck[];
  fullness: readonly FullnessEntry[];
  /** Null when the GLP-1 companion is off. */
  glp1: { form: Glp1Form | null; shotDay: number | null; tummy: readonly TummyLog[] } | null;
  /** Food and feel's patterns over these days (worked out on the phone). */
  patterns: readonly FeelPattern[];
  proteinTargetG: number;
  fiberTargetG: number;
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

function average(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const roundTo5 = (minutes: number) => Math.round(minutes / 5) * 5;

function foodKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildCareReport(input: ReportInput): CareReport {
  const { from, to } = input;
  const inRange = (date: LocalDate) => date >= from && date <= to;
  const meals = [...input.meals]
    .map((meal) => ({ meal, at: toAppDay(meal.loggedAt, input.timeZone) }))
    .filter((x) => inRange(x.at.date))
    .sort((a, b) => a.at.date.localeCompare(b.at.date) || a.at.minutes - b.at.minutes);
  const workouts = [...input.workouts].filter((w) => inRange(w.date));
  const sleep = new Map(input.sleep.filter((s) => inRange(s.date)).map((s) => [s.date, s]));
  const tummy = new Map((input.glp1?.tummy ?? []).filter((t) => inRange(t.date)).map((t) => [t.date, t.kinds]));

  const days: ReportDay[] = [];
  const plantDays = new Map<string, Set<LocalDate>>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const today = meals.filter((x) => x.at.date === date);
    const plants = new Set(today.flatMap((x) => mealPlants({ plants: x.meal.plants ?? null, foodName: x.meal.foodName })));
    for (const key of plants) {
      const seen = plantDays.get(key) ?? new Set<LocalDate>();
      seen.add(date);
      plantDays.set(key, seen);
    }
    const checks = input.feel.filter((c) => c.date === date);
    const dim = (d: FeelDim) => {
      const avg = average(checks.map((c) => c[d]));
      return avg === null ? null : oneDecimal(avg);
    };
    const night = sleep.get(date);
    days.push({
      date,
      meals: today.length,
      proteinG: Math.round(today.reduce((n, x) => n + mealProtein(x.meal), 0)),
      fiberG: Math.round(
        today.reduce((n, x) => n + mealFiber({ fiberGPerServing: x.meal.fiberGPerServing ?? null, foodName: x.meal.foodName, servings: x.meal.servings }), 0),
      ),
      plants: plants.size,
      calories: today.reduce((n, x) => n + mealCalories(x.meal), 0),
      firstMeal: today.length > 0 ? wallClockMinutes(today[0].at.minutes) : null,
      lastMeal: today.length > 0 ? wallClockMinutes(today[today.length - 1].at.minutes) : null,
      sleepHours: night ? night.hours : null,
      sleepQuality: night ? night.quality : null,
      energy: dim('energy'),
      mood: dim('mood'),
      gut: dim('gut'),
      moveMinutes: workouts.filter((w) => w.date === date).reduce((n, w) => n + w.minutes, 0),
      tummy: input.glp1 ? (tummy.get(date) ?? null) : null,
    });
  }

  const logged = days.filter((d) => d.meals > 0);
  const avgOf = (pick: (d: ReportDay) => number) => {
    const avg = average(logged.map(pick));
    return avg === null ? null : Math.round(avg);
  };

  // Plants: across the report, per 7-day block, by group, and the most eaten.
  const weeks: { from: LocalDate; count: number }[] = [];
  for (let start = from; start <= to; start = addDays(start, 7)) {
    const end = addDays(start, 6);
    let count = 0;
    for (const seen of plantDays.values()) if ([...seen].some((d) => d >= start && d <= end)) count += 1;
    weeks.push({ from: start, count });
  }
  const groups = PLANT_GROUPS.map((group) => ({ group, count: [...plantDays.keys()].filter((k) => plantByKey(k)?.group === group).length })).filter(
    (g) => g.count > 0,
  );
  const top = [...plantDays.entries()]
    .map(([key, seen]) => ({ name: plantByKey(key)?.name ?? key, days: seen.size }))
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name))
    .slice(0, TOP_PLANTS);

  // Meal rhythm.
  const firstMeals = logged.map((d) => d.firstMeal).filter((m): m is number => m !== null);
  const lastMeals = logged.map((d) => d.lastMeal).filter((m): m is number => m !== null);
  const firstProtein = average(logged.map((d) => mealProtein(meals.find((x) => x.at.date === d.date)?.meal ?? { proteinGPerServing: 0, servings: 0 })));
  const firstMedian = median(firstMeals);
  const lastMedian = median(lastMeals);

  // Sleep and feel.
  const nights = [...sleep.values()];
  const avgHours = average(nights.map((n) => n.hours));
  const avgQuality = average(nights.map((n) => n.quality));
  const feltDays = days.filter((d) => d.energy !== null || d.mood !== null || d.gut !== null);
  const feelAvg = Object.fromEntries(
    FEEL_DIMS.map((d) => {
      const avg = average(feltDays.map((day) => day[d]).filter((v): v is number => v !== null));
      return [d, avg === null ? null : oneDecimal(avg)];
    }),
  ) as Record<FeelDim, number | null>;

  // Hunger and fullness.
  const ratings = input.fullness.filter((e) => inRange(e.date));
  const levels = (side: 'before' | 'after') =>
    Array.from({ length: FULLNESS_MAX }, (_, i) => ratings.filter((e) => e[side] === i + 1).length);
  const after = ratings.filter((e) => e.after !== null);

  // Moves.
  const byActivity = new Map<WorkoutActivity, { times: number; minutes: number }>();
  for (const w of workouts) {
    const a = byActivity.get(w.activity) ?? { times: 0, minutes: 0 };
    byActivity.set(w.activity, { times: a.times + 1, minutes: a.minutes + w.minutes });
  }

  // Most logged foods: the newest name for each, most times first.
  const foods = new Map<string, { name: string; times: number; protein: number; calories: number }>();
  for (const { meal } of meals) {
    const key = foodKey(meal.foodName);
    if (!key) continue;
    const f = foods.get(key) ?? { name: meal.foodName.trim(), times: 0, protein: 0, calories: 0 };
    foods.set(key, { name: meal.foodName.trim(), times: f.times + 1, protein: f.protein + mealProtein(meal), calories: f.calories + mealCalories(meal) });
  }
  const topFoods = [...foods.values()]
    .map((f) => ({ name: f.name, times: f.times, proteinG: Math.round(f.protein / f.times), calories: Math.round(f.calories / f.times) }))
    .sort((a, b) => b.times - a.times || b.proteinG - a.proteinG || a.name.localeCompare(b.name))
    .slice(0, TOP_FOODS);

  // GLP-1.
  const checks = [...tummy.values()];
  const glp1 = input.glp1
    ? {
        form: input.glp1.form,
        shotDay: input.glp1.shotDay,
        checks: checks.length,
        goodDays: checks.filter((k) => k.length === 0).length,
        kinds: TUMMY_KINDS.map((kind) => ({ kind, days: checks.filter((k) => k.includes(kind)).length }))
          .filter((k) => k.days > 0)
          .sort((a, b) => b.days - a.days),
      }
    : null;

  const proteinG = avgOf((d) => d.proteinG);
  return {
    from,
    to,
    dayCount: daysBetween(from, to) + 1,
    loggedDays: logged.length,
    days,
    protein: {
      avgG: proteinG,
      targetG: Math.round(input.proteinTargetG),
      hitDays: input.proteinTargetG > 0 ? logged.filter((d) => d.proteinG >= input.proteinTargetG).length : 0,
      bestG: logged.length > 0 ? Math.max(...logged.map((d) => d.proteinG)) : null,
    },
    fiber: {
      avgG: avgOf((d) => d.fiberG),
      targetG: Math.round(input.fiberTargetG),
      hitDays: input.fiberTargetG > 0 ? logged.filter((d) => d.fiberG >= input.fiberTargetG).length : 0,
    },
    calories: { avg: avgOf((d) => d.calories) },
    plants: { distinct: plantDays.size, weeks, groups, top },
    rhythm: {
      mealsPerDay: logged.length > 0 ? oneDecimal(logged.reduce((n, d) => n + d.meals, 0) / logged.length) : null,
      firstMeal: firstMedian === null ? null : roundTo5(firstMedian),
      lastMeal: lastMedian === null ? null : roundTo5(lastMedian),
      firstMealProteinG: firstProtein === null ? null : Math.round(firstProtein),
    },
    sleep: {
      nights: nights.length,
      avgHours: avgHours === null ? null : oneDecimal(avgHours),
      avgQuality: avgQuality === null ? null : oneDecimal(avgQuality),
    },
    feel: { days: feltDays.length, avg: feelAvg },
    fullness: {
      before: levels('before'),
      after: levels('after'),
      rated: after.length,
      comfy: after.filter((e) => e.after === FULLNESS_SATISFIED || e.after === FULLNESS_SATISFIED + 1).length,
    },
    moves: {
      days: new Set(workouts.map((w) => w.date)).size,
      minutes: workouts.reduce((n, w) => n + w.minutes, 0),
      activities: [...byActivity.entries()]
        .map(([activity, a]) => ({ activity, ...a }))
        .sort((a, b) => b.times - a.times || b.minutes - a.minutes),
    },
    foods: topFoods,
    patterns: [...input.patterns],
    glp1,
  };
}

/** Whether a part has anything to say in this report (an empty part is left out of the file). */
export function partHasData(report: CareReport, part: ReportPart): boolean {
  switch (part) {
    case 'grams':
    case 'calories':
    case 'rhythm':
    case 'foods':
      return report.loggedDays > 0;
    case 'plants':
      return report.plants.distinct > 0;
    case 'sleep':
      return report.sleep.nights > 0;
    case 'feel':
      return report.feel.days > 0;
    case 'fullness':
      return report.fullness.rated > 0 || report.fullness.before.some((n) => n > 0);
    case 'moves':
      return report.moves.days > 0;
    case 'glp1':
      return report.glp1 !== null;
    case 'days':
      return report.loggedDays > 0 || report.sleep.nights > 0 || report.feel.days > 0;
  }
}

// ---------- kept on the phone: who it's for, how far back, what's in it, questions, the next visit

export interface ReportPrefs {
  audience: ReportAudience;
  range: ReportRange;
  /** Null: the defaults (worked out from the phone each time). */
  parts: ReportPart[] | null;
  notes: string;
  /** The name printed on the report (empty: none). */
  name: string;
  /** The next visit, for a reminder the evening before. */
  visit: LocalDate | null;
  /** Better help 4: the day was set on the page for her visit, so the reminder opens that one. */
  visitPage: boolean;
  /** When the last report was made (ISO), and how many have been made. */
  lastMadeAt: string | null;
  made: number;
}

export const EMPTY_REPORT_PREFS: ReportPrefs = { audience: 'dietitian', range: 28, parts: null, notes: '', name: '', visit: null, visitPage: false, lastMadeAt: null, made: 0 };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Prefs read back from storage; anything odd falls back to the default. */
export function cleanReportPrefs(raw: unknown): ReportPrefs {
  if (!raw || typeof raw !== 'object') return EMPTY_REPORT_PREFS;
  const r = raw as Record<string, unknown>;
  const parts = Array.isArray(r.parts) ? REPORT_PARTS.filter((p) => (r.parts as unknown[]).includes(p)) : null;
  return {
    audience: isReportAudience(r.audience) ? r.audience : EMPTY_REPORT_PREFS.audience,
    range: isReportRange(r.range) ? r.range : EMPTY_REPORT_PREFS.range,
    parts,
    notes: typeof r.notes === 'string' ? r.notes.slice(0, NOTE_MAX_CHARS) : '',
    name: typeof r.name === 'string' ? r.name.slice(0, NAME_MAX_CHARS) : '',
    visit: typeof r.visit === 'string' && DATE.test(r.visit) ? r.visit : null,
    visitPage: r.visitPage === true,
    lastMadeAt: typeof r.lastMadeAt === 'string' && !Number.isNaN(Date.parse(r.lastMadeAt)) ? r.lastMadeAt : null,
    made: typeof r.made === 'number' && Number.isInteger(r.made) && r.made >= 0 ? r.made : 0,
  };
}

/** The visit to remind about: today or later. */
export function upcomingVisit(prefs: Pick<ReportPrefs, 'visit'>, today: LocalDate): LocalDate | null {
  return prefs.visit !== null && prefs.visit >= today ? prefs.visit : null;
}

/** The evening before a visit, at 7pm, the reminder says the report is one tap away. */
export const VISIT_REMINDER_MINUTES = 19 * 60;
export const VISIT_REMINDER_TAG = '-visit';
/** The one that opens the page for her visit. The phone lists its notes by id, so it doesn't say more than that. */
const VISIT_PAGE_TAG = '-page';
/** How far ahead a visit can be set: three months, since many are booked that early. */
export const VISIT_DAYS_AHEAD = 90;

/** The reminder's id, on the evening before the visit. `page`: it opens the page for her visit, not the report. */
export function visitReminderId(eve: LocalDate, page = false): string {
  return `${REMINDER_ID_PREFIX}${eve}${page ? VISIT_PAGE_TAG : ''}${VISIT_REMINDER_TAG}`;
}

export function isVisitPageReminderId(id: string): boolean {
  return isVisitReminderId(id) && id.endsWith(`${VISIT_PAGE_TAG}${VISIT_REMINDER_TAG}`);
}

export function isVisitReminderId(id: string): boolean {
  return id.startsWith(REMINDER_ID_PREFIX) && id.endsWith(VISIT_REMINDER_TAG);
}
