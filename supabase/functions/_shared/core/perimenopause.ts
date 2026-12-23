// Better help 2: perimenopause, learned from her own days. She notes hot
// flashes, night sweats, achy joints and a foggy head, and whether the day had
// caffeine, alcohol or spicy food. After two weeks of days the app compares the
// ones with each to the ones without, and says so either way: a link it can
// see, or none, so nobody gives up something they enjoy for nothing.
//
// What sets off a hot flash is different for everyone, and the evidence that
// leaving a food out treats them is weak. So this only ever says what went
// together, never what caused it or what to stop eating. Pure; the phone keeps
// the days on the phone and sends none of them anywhere.

import { addDays, daysBetween } from './days.ts';
import type { Need } from './feelGood.ts';
import { spanishStems, spanishWords } from './spanishWords.ts';
import type { LocalDate } from './types.ts';

// ---------- a day

export const CHANGE_SIGNS = ['sweats', 'achy', 'foggy'] as const;
export type ChangeSign = (typeof CHANGE_SIGNS)[number];

export const TRIGGERS = ['caffeine', 'alcohol', 'spicy'] as const;
export type Trigger = (typeof TRIGGERS)[number];

export interface ChangeDay {
  date: LocalDate;
  flashes: number;
  signs: ChangeSign[];
  /** What the day had, or null while she hasn't said: a day like that is never compared. */
  had: Trigger[] | null;
  /** What her meals seemed to have and she said they didn't (coffee cake isn't a coffee). */
  not: Trigger[];
}

export const MAX_FLASHES = 30;
/** Days kept on the phone. */
export const CHANGE_KEEP_DAYS = 120;

const pickFrom = <T extends string>(all: readonly T[], raw: unknown): T[] => (Array.isArray(raw) ? all.filter((x) => raw.includes(x)) : []);
const clampFlashes = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), MAX_FLASHES) : 0);

/** A day read back from storage, or null when it isn't one. */
export function cleanChangeDay(raw: unknown): ChangeDay | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  const had = Array.isArray(r.had) ? pickFrom(TRIGGERS, r.had) : null;
  return { date: r.date, flashes: clampFlashes(r.flashes), signs: pickFrom(CHANGE_SIGNS, r.signs), had, not: pickFrom(TRIGGERS, r.not).filter((t) => !had?.includes(t)) };
}

/** Changes one day, making it when it's new. Newest first. */
export function withChangeDay(days: readonly ChangeDay[], date: LocalDate, change: Partial<Omit<ChangeDay, 'date'>>): ChangeDay[] {
  const before = days.find((d) => d.date === date) ?? { date, flashes: 0, signs: [], had: null, not: [] };
  const next = cleanChangeDay({ ...before, ...change })!;
  const keepFrom = addDays(date, -CHANGE_KEEP_DAYS);
  return [next, ...days.filter((d) => d.date !== date)].filter((d) => d.date >= keepFrom).sort((a, b) => b.date.localeCompare(a.date));
}

/** A hot flash or a night sweat that day. */
export const isHotDay = (day: ChangeDay | null | undefined): boolean => !!day && (day.flashes > 0 || day.signs.includes('sweats'));

// ---------- what a meal's name says it has

const NO_CAFFEINE = /\b(decaf\w*|caffeine[- ]free|herbal|coffee cake|coffee creamer)\b/i;
const NO_CAFFEINE_ES = spanishStems('descafeinad|sin cafe[ií]na');
const CAFFEINE = /\b(coffees?|espressos?|lattes?|cappuccinos?|cold brews?|americanos?|mochas?|macchiatos?|frappuccinos?|flat whites?|matcha|chai|(black|green|iced|sweet|milk|earl grey|oolong) teas?|energy drinks?|red bulls?|colas?|cokes?|pepsi|dr\.? pepper|mountain dew|yerba mate|pre[- ]?workout)\b/i;
const CAFFEINE_ES = spanishWords('caf[eé]s?|cafecitos?|cortados?|t[eé] (?:negro|verde|helado|chai)|mate|refresco de cola|bebida energ[eé]tica');

/** Dishes and drinks named after a drink that hold none of it, or next to none. */
const NO_ALCOHOL = /\b(non[- ]?alcoholic|alcohol[- ]free|mocktail|virgin|wine vinegar|vinaigrette|wine sauce|root beer|ginger beer|beer[- ](battered|can)|(shrimp|prawn|fruit) cocktail|cocktail sauce|vodka (sauce|pasta)|alla vodka|rum (raisin|cake)|old[- ]fashioned (oats?|oatmeal))\b/i;
const NO_ALCOHOL_ES = spanishStems('sin alcohol|vinagre de vino|vinagreta|salsa de vino|c[oó]ctel de (?:camar|fruta|marisco)');
const ALCOHOL = /\b(wines?|beers?|lagers?|ipas?|margaritas?(?! pizza)|cocktails?|vodka|whiske?ys?|bourbon|tequila|mezcal|rum|gin|mimosas?|sangria|champagne|prosecco|martinis?|mojitos?|daiquiris?|spritz|hard (seltzers?|ciders?)|white claws?|sake|old[- ]fashioneds?)\b/i;
const ALCOHOL_ES = spanishWords('vino|vinos|cerveza|cervezas|michelada|chelada|ron|sangr[ií]a|champ[aá]n|c[oó]ctel|c[oó]cteles');

const NOT_SPICY = /\b(not spicy|no spice|mild)\b/i;
const NOT_SPICY_ES = spanishStems('sin picante|no pic[ao]|sin chile');
/** Heat you can taste. Chipotle on its own is as likely the restaurant, so it needs a word with it. */
const SPICY = /\b(spicy|hot (sauce|wings|honey|cheetos)|sriracha|gochujang|jalape[nñ]os?|habaneros?|serranos?|cayenne|chil(i|li)(es|s)?|chipotle (sauce|salsa|mayo|chicken|shrimp)|curry|curries|masala|vindaloo|jerk|buffalo|kimchi|harissa|wasabi|s(z|i)echuan|sichuan|nashville|flamin'? hot|tajin)\b/i;
const SPICY_ES = spanishWords('picantes?|picos[oa]s?|enchilad[oa]s? picantes?|con chile|chile (?:en polvo|serrano|habanero|chipotle|de [aá]rbol)|taj[ií]n|valentina|aj[ií] picante');

/** Whether a dish has heat in it, from its English name and ingredients. */
export const isSpicyDish = (english: string): boolean => SPICY.test(english);

/** What a logged meal seems to have, from its name in English or Spanish. */
export function triggersIn(foodName: string): Trigger[] {
  const t = foodName.replace(/[’]/g, "'");
  const found: Trigger[] = [];
  if ((CAFFEINE.test(t) || CAFFEINE_ES.test(t)) && !NO_CAFFEINE.test(t) && !NO_CAFFEINE_ES.test(t)) found.push('caffeine');
  if ((ALCOHOL.test(t) || ALCOHOL_ES.test(t)) && !NO_ALCOHOL.test(t) && !NO_ALCOHOL_ES.test(t)) found.push('alcohol');
  if ((SPICY.test(t) || SPICY_ES.test(t)) && !NOT_SPICY.test(t) && !NOT_SPICY_ES.test(t)) found.push('spicy');
  return found;
}

/** What each day's logged meals seem to have. */
export function spottedByDay(meals: Iterable<{ date: LocalDate; foodName: string }>): Record<LocalDate, Trigger[]> {
  const out: Record<LocalDate, Trigger[]> = {};
  for (const m of meals) {
    const found = triggersIn(m.foodName);
    if (found.length > 0) out[m.date] = TRIGGERS.filter((t) => found.includes(t) || out[m.date]?.includes(t));
  }
  return out;
}

/** What a day had: what she said, and anything logged after she said it that she hasn't corrected. */
export function hadOn(day: ChangeDay, spotted: readonly Trigger[] = []): Trigger[] {
  return TRIGGERS.filter((t) => day.had?.includes(t) || (spotted.includes(t) && !day.not.includes(t)));
}

// ---------- the picture

export const PICTURE_DAYS = 14;

/** The last days, oldest first, with what she noted. */
export function lastDays(days: readonly ChangeDay[], today: LocalDate, count: number = PICTURE_DAYS): { date: LocalDate; day: ChangeDay | null }[] {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - count + 1);
    return { date, day: days.find((d) => d.date === date) ?? null };
  });
}

/** Days in a week with something noted before its average says anything. */
const WEEK_MIN = 3;

const mean = (list: readonly number[]) => list.reduce((n, x) => n + x, 0) / Math.max(list.length, 1);

/** Hot flashes a day, this week and the week before, each null with too few days noted. */
export function flashesByWeek(days: readonly ChangeDay[], today: LocalDate): { now: number | null; before: number | null } {
  const week = (end: LocalDate) => {
    const noted = lastDays(days, end, 7).flatMap(({ day }) => (day ? [day.flashes] : []));
    return noted.length >= WEEK_MIN ? mean(noted) : null;
  };
  return { now: week(today), before: week(addDays(today, -7)) };
}

/** Days with a hot flash or a night sweat in the last seven. */
export function hotDays(days: readonly ChangeDay[], today: LocalDate): number {
  return lastDays(days, today, 7).filter(({ day }) => isHotDay(day)).length;
}

/** This many of the last seven is worth telling a doctor about: there are treatments that help. */
export const OFTEN_DAYS = 5;

// ---------- what goes with them

/** Days with an answer before anything is compared, how far back they go, and the fewest on each side. */
export const LEARN_DAYS = 14;
/** As far back as the phone has her meals, so a day never changes its mind later. */
export const COMPARE_DAYS = 35;
const SIDE_MIN = 4;
/** With fewer than this on a side, no difference isn't yet the same as no link. */
const NONE_MIN = 7;

/**
 * `goes`: clearly more on days with it. `none`: enough days, and no difference
 * to speak of. `unclear`: somewhere between. `most` and `few`: she has it nearly
 * every day, or nearly never, so there's nothing to compare it with.
 */
export type Verdict = 'goes' | 'none' | 'unclear' | 'most' | 'few';

export interface Comparison {
  trigger: Trigger;
  verdict: Verdict;
  /** Hot flashes and night sweats a day, with it and without it. */
  withIt: number;
  without: number;
  daysWith: number;
  daysWithout: number;
}

export interface Learned {
  /** Days that can be compared so far. */
  days: number;
  /** Enough days, and not one hot flash or night sweat in them. */
  quiet: boolean;
  /** Null until there are LEARN_DAYS of them, and while it's quiet. */
  comparisons: Comparison[] | null;
}

/** A hot night counts once, next to the day's hot flashes. */
const heat = (day: ChangeDay) => day.flashes + (day.signs.includes('sweats') ? 1 : 0);

function spread(list: readonly number[]): number {
  const m = mean(list);
  const v = list.reduce((n, x) => n + (x - m) ** 2, 0) / Math.max(list.length - 1, 1);
  // Counts this small scatter at least as much as their average, whatever a few lucky days look like.
  return Math.max(v, m, 0.25);
}

function compare(trigger: Trigger, days: readonly { heat: number; had: readonly Trigger[] }[]): Comparison {
  const withDays = days.filter((d) => d.had.includes(trigger)).map((d) => d.heat);
  const others = days.filter((d) => !d.had.includes(trigger)).map((d) => d.heat);
  const [a, b] = [mean(withDays), mean(others)];
  const base = { trigger, withIt: a, without: b, daysWith: withDays.length, daysWithout: others.length };
  if (withDays.length < SIDE_MIN) return { ...base, verdict: 'few' };
  if (others.length < SIDE_MIN) return { ...base, verdict: 'most' };
  // How big the difference is next to how much the days scatter anyway.
  const size = (a - b) / Math.sqrt(spread(withDays) / withDays.length + spread(others) / others.length);
  if (a - b >= 0.5 && size >= 2) return { ...base, verdict: 'goes' };
  if (withDays.length >= NONE_MIN && others.length >= NONE_MIN && size < 1) return { ...base, verdict: 'none' };
  return { ...base, verdict: 'unclear' };
}

/** What her own days say about caffeine, alcohol and spicy food. */
export function learnFrom(days: readonly ChangeDay[], spotted: Readonly<Record<LocalDate, readonly Trigger[]>>, today: LocalDate): Learned {
  const from = addDays(today, -COMPARE_DAYS + 1);
  const answered = days.filter((d) => d.had !== null && d.date >= from && d.date <= today).map((d) => ({ heat: heat(d), had: hadOn(d, spotted[d.date]) }));
  const enough = answered.length >= LEARN_DAYS;
  const quiet = enough && answered.every((d) => d.heat === 0);
  return { days: answered.length, quiet, comparisons: enough && !quiet ? TRIGGERS.map((t) => compare(t, answered)) : null };
}

export const verdictOf = (learned: Learned, trigger: Trigger): Verdict | null => learned.comparisons?.find((c) => c.trigger === trigger)?.verdict ?? null;

// ---------- from a day to its foods

/** What today's signs ask of food. */
export function changeNeeds(day: ChangeDay | null): Need[] {
  if (!day) return [];
  return [...(isHotDay(day) ? (['hot'] as const) : []), ...(day.signs.includes('achy') ? (['sore'] as const) : []), ...(day.signs.includes('foggy') ? (['foggy'] as const) : [])];
}

// ---------- periods

/** This long without a period means menopause. */
export const MENOPAUSE_DAYS = 365;
/** Bleeding after that is always one for a doctor. The reminder stays this many days. */
const TELL_DAYS = 30;

/** Her last two periods are a year or more apart, and the later one just came. */
export function bledAfterYear(starts: readonly LocalDate[], today: LocalDate): boolean {
  const [last, before] = [...starts].filter((d) => d <= today).sort((a, b) => b.localeCompare(a));
  return !!last && !!before && daysBetween(before, last) >= MENOPAUSE_DAYS && daysBetween(last, today) <= TELL_DAYS;
}
