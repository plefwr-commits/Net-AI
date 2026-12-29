import type { PlateWhy, StageNutrient } from '@core/stageMeals.ts';

import { copy } from '@/copy/en-US.ts';
import { formatNumber } from '@/copy/format.ts';

/** Why a plate is there, or null when the dish speaks for itself. */
export function plateReason(why: PlateWhy | null): string | null {
  if (!why) return null;
  if (why.kind === 'need') return why.need === 'good' ? null : copy.feelGood.why[why.need];
  return copy.plates.why[why.kind === 'brings' ? why.nutrient : why.kind];
}

/** "18 of 27 mg." or "All 1,000 mg.", in what each one is counted in. It stays on one line. */
export function amountOf(nutrient: StageNutrient, amount: number, of: number): string {
  const t = copy.plates;
  const unit = nutrient === 'folate' ? t.units.mcg : nutrient === 'fiber' || nutrient === 'protein' ? t.units.g : t.units.mg;
  // "27 of 27 mg" is all of it.
  const line = Math.round(amount) >= Math.round(of) ? t.allOf(unit(of)) : t.of(formatNumber(amount), unit(of));
  return line.replace(/ /g, '\u00a0');
}

/** "Brings iron, fiber and omega-3." Null when none of it is in there. */
export function bringsLine(brings: readonly (StageNutrient | 'fish')[]): string | null {
  const t = copy.plates;
  const [a, b, c] = brings.map((x) => (x === 'fish' ? t.omega : t.inLine[x]));
  if (!a) return null;
  return c ? t.brings.three(a, b, c) : b ? t.brings.two(a, b) : t.brings.one(a);
}
