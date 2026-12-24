// The photo scan remembers what someone fixed, so the same meal is right the
// next time they take a picture of it. Worked out on the phone, from their own
// logs: the scan itself never learns about it, and nothing here is ever sent.
//
// Two kinds of fix:
//   food  it was something else, or the numbers were theirs: keep what they
//         logged and show that next time.
//   size  the right food, but the plate was bigger or smaller than the scan
//         thought: set the same size on its next reading.
//
// How much of the plate they had is never a fix. Half a bowl today says nothing
// about the bowl. And the last answer always wins: logging the scan's own
// reading again forgets the fix.

/** How big the plate really was, next to what the scan thought. */
export const SIZE_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type PlateSize = (typeof SIZE_STEPS)[number];

/** What each size is called in the copy ("scan.sizeNow.bigger"). */
export const SIZE_NAMES = { 0.5: 'half', 0.75: 'smaller', 1: 'same', 1.25: 'bigger', 1.5: 'muchBigger', 2: 'twice' } as const satisfies Record<PlateSize, string>;

/** Newest first; past this the oldest go. */
export const MAX_SCAN_FIXES = 60;
/** A scan within this share of the last one is the same plate. */
const NEAR = 0.35;

interface FixBase {
  /** What the scan called it, as it wrote it. */
  seen: string;
  /** And the calories it read, to tell the same plate from a very different one. */
  seenCalories: number;
  at: string;
}

export interface FoodFix extends FixBase {
  kind: 'food';
  name: string;
  /** For one plate, before its size. */
  portion: string;
  calories: number;
  proteinG: number;
  fiberG: number | null;
  plants: readonly string[] | null;
  isEstimate: boolean;
  size: PlateSize;
}

export interface SizeFix extends FixBase {
  kind: 'size';
  size: PlateSize;
}

export type ScanFix = FoodFix | SizeFix;

export interface ScanRead {
  name: string;
  calories: number;
}

/** What went into the log from that photo. */
export interface ScanLogged extends Omit<FoodFix, 'kind' | 'seen' | 'seenCalories' | 'at'> {
  /** The scan's best guess, with nothing changed but its size. */
  own: boolean;
}

export function isPlateSize(v: unknown): v is PlateSize {
  return (SIZE_STEPS as readonly unknown[]).includes(v);
}

/** One size bigger (1) or smaller (-1), or the same at either end. */
export function nextSize(size: PlateSize, by: 1 | -1): PlateSize {
  return SIZE_STEPS[Math.min(Math.max(SIZE_STEPS.indexOf(size) + by, 0), SIZE_STEPS.length - 1)];
}

// ---------- Is it the same meal?

/** Words that don't change what a dish is, in both languages. */
const PLAIN_WORDS = new Set(
  (
    'a an and the of with in on w plus some side style homemade fresh classic simple plain mixed ' +
    'un una unos unas y e con de del la el los las al en estilo casero casera fresco fresca clasico clasica sencillo sencilla mixto mixta'
  ).split(' '),
);

/** One extra word that isn't one of these is only the scan saying a little more ("bowl with rice"). */
const TELLING_WORDS = new Set(
  (
    'no without sin zero light diet free vegan vegetarian vegano vegana vegetariano vegetariana ' +
    'fried deep crispy breaded creamy loaded double triple mini kid frito frita empanizado empanizada cremoso cremosa doble ' +
    'chicken beef steak pork ham bacon sausage chorizo turkey lamb duck fish salmon tuna cod shrimp crab egg tofu tempeh cheese ' +
    'pollo carne res bistec cerdo jamon tocino salchicha pavo cordero pescado atun bacalao camaron cangrejo huevo queso'
  ).split(' '),
);

const single = (word: string) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);

/** The words that say what a dish is: no accents, plurals or filler, in any order. */
export function dishWords(name: string): string[] {
  const words = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w !== '' && !PLAIN_WORDS.has(w))
    .map(single);
  return [...new Set(words)].sort();
}

/** The same dish, however it was written ("Tacos de pollo", "tacos pollo"). */
export function sameDish(a: string, b: string): boolean {
  const x = dishWords(a);
  return x.length > 0 && x.join(' ') === dishWords(b).join(' ');
}

/** The same dish with one harmless word more or less: three words or more in common. */
function almostSameDish(a: string, b: string): boolean {
  const [short, long] = [dishWords(a), dishWords(b)].sort((x, y) => x.length - y.length);
  if (short.length < 3 || long.length !== short.length + 1) return false;
  const extra = long.filter((w) => !short.includes(w));
  return extra.length === 1 && !TELLING_WORDS.has(extra[0]);
}

function near(now: number, then: number): boolean {
  return Math.abs(now - then) <= Math.max(now, then) * NEAR;
}

/**
 * The fix for what a scan just read, or null. Their own numbers for the same
 * dish only fit a plate about as big as that one was, and a name that is almost
 * the same has to come with about the same numbers.
 */
export function findFix(fixes: readonly ScanFix[], read: ScanRead): ScanFix | null {
  const exact = fixes.find((f) => sameDish(f.seen, read.name));
  if (exact) {
    const ownNumbers = exact.kind === 'food' && sameDish(exact.name, read.name);
    return !ownNumbers || near(read.calories, exact.seenCalories) ? exact : null;
  }
  return fixes.find((f) => almostSameDish(f.seen, read.name) && near(read.calories, f.seenCalories)) ?? null;
}

// ---------- Remembering

/** What the phone remembers once a scanned meal is logged. */
export function withLoggedScan(fixes: readonly ScanFix[], read: ScanRead, logged: ScanLogged, at: string): ScanFix[] {
  const seen = read.name.trim();
  if (dishWords(seen).length === 0) return [...fixes];
  const others = withoutFix(fixes, seen);
  const base: FixBase = { seen, seenCalories: Math.round(read.calories), at };
  if (logged.own) return logged.size === 1 ? others : [{ kind: 'size', ...base, size: logged.size } as const, ...others].slice(0, MAX_SCAN_FIXES);
  const { name, portion, calories, proteinG, fiberG, plants, isEstimate, size } = logged;
  return [{ kind: 'food', ...base, name, portion, calories, proteinG, fiberG, plants, isEstimate, size } as const, ...others].slice(0, MAX_SCAN_FIXES);
}

/** Forgets the fix for a dish. */
export function withoutFix(fixes: readonly ScanFix[], seen: string): ScanFix[] {
  return fixes.filter((f) => !sameDish(f.seen, seen));
}

/** Two phones' worth in one list (a guest's, and the account they joined): the newest fix for each dish. */
export function joinFixes(a: readonly ScanFix[], b: readonly ScanFix[]): ScanFix[] {
  const out: ScanFix[] = [];
  for (const fix of [...a, ...b].sort((x, y) => Date.parse(y.at) - Date.parse(x.at))) {
    if (!out.some((f) => sameDish(f.seen, fix.seen))) out.push(fix);
  }
  return out.slice(0, MAX_SCAN_FIXES);
}

const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, max) : null);
const amount = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);

/** A stored fix, or null when it can't be read. */
export function cleanFix(raw: unknown): ScanFix | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const seen = text(v.seen, 120);
  const seenCalories = amount(v.seenCalories, 10_000);
  if (seen === null || seenCalories === null || typeof v.at !== 'string' || !Number.isFinite(Date.parse(v.at)) || !isPlateSize(v.size)) return null;
  const base: FixBase = { seen, seenCalories, at: v.at };
  if (v.kind === 'size') return { kind: 'size', ...base, size: v.size };
  if (v.kind !== 'food') return null;
  const [name, portion, calories, proteinG] = [text(v.name, 120), text(v.portion, 80), amount(v.calories, 10_000), amount(v.proteinG, 1000)];
  if (name === null || portion === null || calories === null || proteinG === null) return null;
  return {
    kind: 'food',
    ...base,
    name,
    portion,
    calories,
    proteinG,
    fiberG: amount(v.fiberG, 200),
    plants: Array.isArray(v.plants) ? v.plants.filter((p): p is string => typeof p === 'string') : null,
    isEstimate: v.isEstimate !== false,
    size: v.size,
  };
}

// ---------- A bigger or smaller plate

const MEASURED = /(\d+(?:\.\d+)?)(\s*)(fl oz|g|gr|grams?|gramos?|ml|oz|onzas?)\b/gi;
/** An amount that a new weight would contradict ("1 cup, about 240 g"), or a range. */
const OTHER_AMOUNT = /\b(cups?|tazas?|tbsp|tsp|cdas?|cdtas?|lbs?|pounds?|libras?|kg|kilos?)\b|\d\s*(?:-|to|a|\u2013)\s*\d/i;
const PORTION_MAX = 80;

function roundedAmount(n: number, unit: string): number {
  if (/oz|onza/i.test(unit)) return n >= 4 ? Math.round(n) : Math.round(n * 2) / 2;
  return n >= 100 ? Math.round(n / 10) * 10 : Math.max(5, Math.round(n / 5) * 5);
}

/** The portion in words at that size: a new weight when it has one, else how it compares ("1 bowl, a bit bigger"). */
export function sizedLabel(label: string, size: PlateSize, word: string): string {
  if (size === 1) return label;
  if ([...label.matchAll(MEASURED)].length === 1 && !OTHER_AMOUNT.test(label)) {
    return label.replace(MEASURED, (_, n: string, gap: string, unit: string) => `${roundedAmount(Number(n) * size, unit)}${gap}${unit}`);
  }
  return `${label.slice(0, PORTION_MAX - word.length - 2).trimEnd()}, ${word}`;
}

/** One plate's numbers at that size, rounded the way a meal is saved. */
export function sizedNumbers(per: { calories: number; proteinG: number; fiberG?: number | null }, size: number): { calories: number; proteinG: number; fiberG: number | null } {
  return {
    calories: Math.round(per.calories * size),
    proteinG: Math.round(per.proteinG * size * 10) / 10,
    fiberG: per.fiberG === null || per.fiberG === undefined ? null : Math.round(per.fiberG * size * 10) / 10,
  };
}
