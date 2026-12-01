// Stage 9: a meal typed in by hand. The user knows the numbers (a restaurant
// menu, a label without a barcode), so they're taken as given, within the same
// limits every meal has. Protein alone is fine (calories can be 0); a meal with
// neither isn't one yet.

export const TYPED_MAX_CALORIES = 5000;
export const TYPED_MAX_PROTEIN_G = 500;
const KCAL_PER_G_PROTEIN = 4;
/** Labels round, so protein may carry a little more energy than the calories say. */
const PROTEIN_ENERGY_SLACK = 1.1;

export type TypedNumbers =
  | { kind: 'ok'; calories: number; proteinG: number; proteinLooksHigh: boolean }
  | { kind: 'empty' }
  | { kind: 'tooMuch'; field: 'calories' | 'protein' };

function parse(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (clean === '') return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function readTypedNumbers(caloriesText: string, proteinText: string): TypedNumbers {
  const calories = Math.round(parse(caloriesText) ?? 0);
  const proteinG = Math.round((parse(proteinText) ?? 0) * 10) / 10;
  if (calories > TYPED_MAX_CALORIES) return { kind: 'tooMuch', field: 'calories' };
  if (proteinG > TYPED_MAX_PROTEIN_G) return { kind: 'tooMuch', field: 'protein' };
  if (calories === 0 && proteinG === 0) return { kind: 'empty' };
  const proteinLooksHigh = calories > 0 && proteinG * KCAL_PER_G_PROTEIN > calories * PROTEIN_ENERGY_SLACK;
  return { kind: 'ok', calories, proteinG, proteinLooksHigh };
}
