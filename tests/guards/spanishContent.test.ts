// Stage 53 part 2: every built-in line the app shows (recipes, Craving Flips,
// eating out picks, coach foods, the plant garden, workouts) has its Spanish,
// and the Spanish keeps the app's rules.

import { findBannedAiPhrase } from '@core/aiText.ts';
import { BOOSTS, QUIZ_FOODS } from '@core/coachMoves.ts';
import { english, type Dictionary } from '@core/contentLanguage.ts';
import { EATING_OUT_GUIDE } from '@core/eatingOut.ts';
import { COACH_FOODS_ES } from '@core/es/coachFoods.ts';
import { EATING_OUT_ES } from '@core/es/eatingOut.ts';
import { FLIPS_ES } from '@core/es/flips.ts';
import { PLANTS_ES } from '@core/es/plants.ts';
import { FAMILY_DINNERS_ES } from '@core/es/familyDinners.ts';
import { RECIPES_ES } from '@core/es/recipes.ts';
import { STAGE_DISHES_ES } from '@core/es/stageDishes.ts';
import { WORKOUT_KINDS_ES, WORKOUTS_ES } from '@core/es/workouts.ts';
import { CRAVINGS } from '@core/flips.ts';
import { EASY_ADDS, PLANTS } from '@core/plants.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { RECIPES } from '@core/recipes.ts';
import { STAGE_DISHES } from '@core/stageDishes.ts';
import { BUILT_IN_WORKOUTS } from '@core/workoutIdeas.ts';
import { WORKOUT_KIND_LABELS } from '@core/workoutText.ts';

/** The display lines in some content: the strings under the named fields, however deep. */
function linesOf(content: unknown, fields: readonly string[]): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, field: string | null) => {
    if (typeof v === 'string') {
      if (field && fields.includes(field)) out.add(v);
      return;
    }
    if (Array.isArray(v)) {
      for (const x of v) walk(x, field);
      return;
    }
    if (v && typeof v === 'object' && !(v instanceof RegExp)) for (const [k, x] of Object.entries(english(v))) walk(x, k);
  };
  walk(content, null);
  return [...out];
}

const CONTENT: { what: string; lines: string[]; dictionary: Dictionary }[] = [
  { what: 'recipes', lines: linesOf(RECIPES, ['name', 'hook', 'ingredients', 'steps']), dictionary: RECIPES_ES },
  { what: 'family dinners', lines: linesOf(FAMILY_DINNERS, ['name', 'hook', 'ingredients', 'steps']), dictionary: FAMILY_DINNERS_ES },
  { what: 'dishes for her stage', lines: linesOf(STAGE_DISHES, ['name', 'hook', 'ingredients', 'steps']), dictionary: STAGE_DISHES_ES },
  { what: 'Craving Flips', lines: linesOf(CRAVINGS, ['label', 'name', 'portion', 'gain_line', 'ingredients', 'steps']), dictionary: FLIPS_ES },
  { what: 'eating out', lines: linesOf(EATING_OUT_GUIDE, ['name', 'portion', 'why', 'adds']), dictionary: EATING_OUT_ES },
  { what: 'coach foods', lines: linesOf([...QUIZ_FOODS, ...BOOSTS], ['name']), dictionary: COACH_FOODS_ES },
  { what: 'plants', lines: linesOf([...PLANTS.values()], ['name']), dictionary: PLANTS_ES },
  { what: 'easy adds', lines: linesOf(EASY_ADDS, ['idea', 'shop']), dictionary: PLANTS_ES },
  { what: 'workouts', lines: linesOf(BUILT_IN_WORKOUTS, ['name', 'hook', 'detail']), dictionary: WORKOUTS_ES },
  { what: 'workout kinds', lines: [...WORKOUT_KIND_LABELS], dictionary: WORKOUT_KINDS_ES },
];

const DICTIONARIES: Record<string, Dictionary> = {
  RECIPES_ES,
  FAMILY_DINNERS_ES,
  STAGE_DISHES_ES,
  FLIPS_ES,
  EATING_OUT_ES,
  COACH_FOODS_ES,
  PLANTS_ES,
  WORKOUTS_ES,
  WORKOUT_KINDS_ES,
};
const spanish = Object.values(DICTIONARIES).flatMap((d) => Object.values(d));
const EDGE = 'a-záéíóúñü';
const word = (alternatives: string) => new RegExp(`(?:^|[^${EDGE}])(?:${alternatives})(?![${EDGE}])`, 'i');

describe('built-in content in Spanish', () => {
  it.each(CONTENT)('every $what line has its Spanish', ({ lines, dictionary }) => {
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((l) => typeof dictionary[l] !== 'string' || dictionary[l].trim() === '')).toEqual([]);
  });

  it('keeps no Spanish for lines the app no longer has', () => {
    const shown = new Set(CONTENT.flatMap((c) => c.lines));
    const unused = Object.values(DICTIONARIES).flatMap((d) => Object.keys(d).filter((k) => !shown.has(k)));
    expect(unused).toEqual([]);
  });

  it('says the same English line the same way everywhere', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const d of Object.values(DICTIONARIES)) {
      for (const [en, es] of Object.entries(d)) {
        const before = seen.get(en);
        if (before !== undefined && before !== es) clashes.push(`${en}: ${before} / ${es}`);
        seen.set(en, es);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('never says what is left, a budget or a goal', () => {
    expect(spanish.filter((s) => word('te quedan?|quedan|restantes?|presupuestos?|metas?').test(s))).toEqual([]);
  });

  it('never praises eating less or skipping', () => {
    expect(spanish.filter((s) => word('comer menos|comiste menos|come menos|saltaste|te saltaste|omitiste').test(s))).toEqual([]);
  });

  it('never says guilt-free, cheat or bad food', () => {
    expect(spanish.filter((s) => word('sin culpa|trampa|comida mala').test(s) || findBannedAiPhrase(s))).toEqual([]);
  });

  it('uses Latin American words, not Spain-only ones', () => {
    expect(spanish.filter((s) => word('zumos?|patatas?|vosotros|vuestr[oa]s?|melocot[oó]n(es)?|jud[ií]as').test(s))).toEqual([]);
  });

  it('has no em dashes or emoji', () => {
    expect(spanish.filter((s) => s.includes('—') || /\p{Extended_Pictographic}/u.test(s))).toEqual([]);
  });

  it('keeps every number an English line has', () => {
    const numbers = (s: string) => (s.match(/\d+(?:[./]\d+)?%?/g) ?? []).sort().join(' ');
    const lost = Object.values(DICTIONARIES).flatMap((d) => Object.entries(d).filter(([en, es]) => numbers(en) !== numbers(es)).map(([en, es]) => `${en} / ${es}`));
    expect(lost).toEqual([]);
  });
});
