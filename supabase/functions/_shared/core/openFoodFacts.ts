// Barcode lookups: Open Food Facts product JSON to a loggable food.
// A product with no usable energy value counts as not found, so the app
// falls back to search.

export interface BarcodeFood {
  name: string;
  /** One serving as the package states it, or "100 g". */
  portion: string;
  caloriesPerServing: number;
  proteinGPerServing: number;
  /** Set only when the package lists fiber (Stage 43). */
  fiberGPerServing?: number;
}

type Json = Record<string, unknown>;

const KJ_PER_KCAL = 4.184;

function num(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function kcal(nutriments: Json, suffix: '_serving' | '_100g'): number | null {
  const direct = num(nutriments[`energy-kcal${suffix}`]);
  if (direct !== null) return direct;
  const kj = num(nutriments[`energy-kj${suffix}`]) ?? num(nutriments[`energy${suffix}`]);
  return kj === null ? null : kj / KJ_PER_KCAL;
}

function displayName(product: Json): string | null {
  const name = String(product.product_name ?? product.generic_name ?? '').trim();
  if (!name) return null;
  const brand = String(product.brands ?? '').split(',')[0]?.trim();
  const full = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name;
  return full.slice(0, 120);
}

/** Barcodes are 8 to 14 digits (EAN-8, UPC-A, EAN-13, ITF-14). */
export function isBarcode(code: string): boolean {
  return /^\d{8,14}$/.test(code);
}

export function parseOpenFoodFacts(json: unknown): BarcodeFood | null {
  if (!json || typeof json !== 'object') return null;
  const body = json as Json;
  if (body.status !== 1 || !body.product || typeof body.product !== 'object') return null;
  const product = body.product as Json;
  const nutriments = (product.nutriments ?? {}) as Json;
  const name = displayName(product);
  if (!name) return null;

  const servingGrams = num(product.serving_quantity);
  const servingLabel = String(product.serving_size ?? '').trim();
  const kcalServing = kcal(nutriments, '_serving');
  const kcal100 = kcal(nutriments, '_100g');
  const protein100 = num(nutriments.proteins_100g);
  const fiber100 = num(nutriments.fiber_100g);
  const tenth = (n: number) => Math.round(n * 10) / 10;

  if (servingGrams && servingGrams > 0 && (kcalServing !== null || kcal100 !== null)) {
    const calories = kcalServing ?? (kcal100 as number) * (servingGrams / 100);
    const protein = num(nutriments.proteins_serving) ?? (protein100 ?? 0) * (servingGrams / 100);
    const fiber = num(nutriments.fiber_serving) ?? (fiber100 === null ? null : fiber100 * (servingGrams / 100));
    return {
      name,
      portion: (servingLabel || `${servingGrams} g`).slice(0, 80),
      caloriesPerServing: Math.round(calories),
      proteinGPerServing: tenth(protein),
      ...(fiber === null ? {} : { fiberGPerServing: tenth(fiber) }),
    };
  }
  if (kcal100 !== null) {
    return {
      name,
      portion: '100 g',
      caloriesPerServing: Math.round(kcal100),
      proteinGPerServing: tenth(protein100 ?? 0),
      ...(fiber100 === null ? {} : { fiberGPerServing: tenth(fiber100) }),
    };
  }
  return null;
}
