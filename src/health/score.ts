// Which Health score this person has, and what it says. With the feel-good
// features on (women, unless they turn them off) it counts rest, iron, calcium
// and fiber as well (wellScore.ts). Everyone else keeps the first one, exactly as
// it was. Worked out on the phone from what's already there, and never sent.

import { dayNumber } from '@core/days.ts';
import { type HealthInput, healthScore, SCORE_PARTS, type ScoreLabel } from '@core/health.ts';
import type { DishTag } from '@core/feelGood.ts';
import { mineralFoodsToAdd } from '@core/nutrients.ts';
import type { Focus } from '@core/personal.ts';
import { easyAddsFor, plantByKey, plantsAvoided } from '@core/plants.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import { type WellInput, type WellPart, type WellScore, wellScore } from '@core/wellScore.ts';
import { contentLanguage } from '@core/contentLanguage.ts';

import type { DayCheckin } from '@/checkin/dayCheckin.ts';
import { copy } from '@/copy/en-US.ts';
import type { FoodsNow } from '@/feelGood/today.ts';

/** A fiber idea has to bring some: a sprinkle of herbs doesn't. */
const FIBER_IDEA_G = 3;

export interface AppScore {
  score: number;
  label: ScoreLabel;
  /** The bars, top to bottom. */
  bars: { key: string; label: string; fill: number }[];
  /** The one small thing, as a whole line. */
  win: string;
  /** Where that line leads, for the score that counts more than food. */
  winPart: WellPart | null;
  how: string;
  /** Before the first meal. */
  startLine: string;
}

/** Days with a meal before a new account's score is fair: it looks at the last seven. */
export const SCORE_FROM_DAYS = 3;

/** Days with a meal still to come before a new account sees its score (0: it's there). Someone past the first week always does. */
export function daysToScore(inFirstWeek: boolean, days: readonly { mealCount: number }[]): number {
  return inFirstWeek ? Math.max(0, SCORE_FROM_DAYS - days.filter((d) => d.mealCount > 0).length) : 0;
}

export interface WellData {
  foods: Pick<FoodsNow, 'week' | 'fiberTarget' | 'garden'>;
  prefs: RecipePrefs;
  feels: WellInput['feels'];
  kind: WellInput['kind'];
  mornings: Record<string, DayCheckin>;
  expecting: boolean;
}

/** "Lentils" inside a sentence. Only the first letter: "nueces de la India" keeps its India. */
const inside = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/** Today's idea for iron, calcium or fiber ("lentils"), when there's one that fits how they eat. */
export function nutrientFood(nutrient: DishTag, today: string, { foods: { week, garden }, prefs, expecting }: Pick<WellData, 'prefs' | 'expecting'> & { foods: Pick<FoodsNow, 'week' | 'garden'> }): string | null {
  const turn = dayNumber(today);
  const food =
    nutrient === 'fiber'
      ? easyAddsFor(garden, plantsAvoided(prefs.avoid, expecting), turn, Infinity).find((a) => (plantByKey(a.key)?.fiber ?? 0) >= FIBER_IDEA_G)?.shop
      : mineralFoodsToAdd(nutrient, week[nutrient].foods, prefs, turn, 1).map((f) => (contentLanguage() === 'es' ? f.es : f.en))[0];
  return food === undefined ? null : inside(food);
}

/** What the fuller score is worked out from. */
export const wellInput = (input: HealthInput & { focus: Focus | null }, well: WellData): WellInput => ({
  ...input,
  mornings: Object.values(well.mornings),
  feels: well.feels,
  kind: well.kind,
  week: well.foods.week,
  fiberTargetG: well.foods.fiberTarget,
  expecting: well.expecting,
});

function winLine(next: WellScore['next'], today: string, well: WellData): string {
  const t = copy.feelGood.score;
  if (next === null) return t.done;
  const line = (() => {
    switch (next.part) {
      case 'rest':
        return t.restWin;
      case 'moving':
        return t.movingWin;
      case 'protein':
      case 'showingUp':
        return copy.health.wins[next.part];
      case 'nutrients': {
        const { nutrient } = next;
        const name = t.nutrientNames[nutrient];
        const food = nutrientFood(nutrient, today, well);
        return food === null ? t.nutrientWinAny(name) : t.nutrientWin(food, name);
      }
    }
  })();
  return copy.health.quickestWin(line);
}

/** `well` is null when the feel-good features are off. */
export function appScore(input: HealthInput & { focus: Focus | null }, well: WellData | null): AppScore {
  if (well === null) {
    const s = healthScore(input);
    return {
      score: s.score,
      label: s.label,
      bars: SCORE_PARTS.map((key) => ({ key, label: copy.health.parts[key], fill: s.parts[key] })),
      win: copy.health.quickestWin(copy.health.wins[s.quickestWin]),
      winPart: null,
      how: copy.health.scoreHow,
      startLine: copy.health.scoreStartLine,
    };
  }
  const s = wellScore(wellInput(input, well));
  const t = copy.feelGood.score;
  return {
    score: s.score,
    label: s.label,
    bars: s.parts.map(({ key, fill }) => ({ key, label: key === 'rest' ? t.rest : key === 'nutrients' ? t.nutrients : copy.health.parts[key], fill })),
    win: winLine(s.next, input.today, well),
    winPart: s.next?.part ?? null,
    how: t.how(!well.expecting),
    startLine: t.startLine(!well.expecting),
  };
}
