// Stage 15: Chef mode, the cook-along every recipe in the app opens. Two small
// pieces of logic live here: the timer a recipe step asks for ("Bake 8 to 10
// minutes" is an 8-minute timer: check early, add more), and the chef rank that
// grows with every dish cooked. Nothing here is about calories.

/** The shortest and longest timers a step can ask for. */
const TIMER_MIN_S = 10;
const TIMER_MAX_S = 4 * 3600;

/** A time in a step, in English or Spanish ("8 to 10 minutes", "8 a 10 minutos"): its low end, and its unit. */
const TIMES: readonly { re: RegExp; seconds: number }[] = [
  { re: /(\d+(?:[.,]\d+)?)\s*(?:(?:to|a|-|–)\s*\d+(?:[.,]\d+)?\s*)?(?:minutes?|minutos?|mins?)\b/i, seconds: 60 },
  { re: /(\d+)\s*(?:(?:to|a|-|–)\s*\d+\s*)?(?:seconds?|segundos?|secs?|segs?)\b/i, seconds: 1 },
  { re: /(\d+(?:[.,]\d+)?)\s*(?:(?:to|a|-|–)\s*\d+(?:[.,]\d+)?\s*)?(?:hours?|horas?|hrs?)\b/i, seconds: 3600 },
];

/** The timer a step asks for, in seconds (a range starts at its low end), or null when it asks for none. */
export function stepTimerSeconds(step: string): number | null {
  let best: { at: number; seconds: number } | null = null;
  for (const time of TIMES) {
    const m = time.re.exec(step);
    if (!m) continue;
    // The earliest time in the step wins ("Bake 8 minutes, then rest 2 minutes" is 8).
    if (best === null || m.index < best.at) best = { at: m.index, seconds: Math.round(Number(m[1].replace(',', '.')) * time.seconds) };
  }
  if (best === null || best.seconds < TIMER_MIN_S || best.seconds > TIMER_MAX_S) return null;
  return best.seconds;
}

/** "8:00", "1:05:00". */
export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export const CHEF_RANKS = [
  { key: 'rookie', from: 0 },
  { key: 'home_cook', from: 3 },
  { key: 'line_cook', from: 10 },
  { key: 'sous_chef', from: 25 },
  { key: 'head_chef', from: 50 },
] as const;
export type ChefRankKey = (typeof CHEF_RANKS)[number]['key'];

export interface ChefRank {
  key: ChefRankKey;
  /** The next rank and how many more dishes it takes; null at the top. */
  next: { key: ChefRankKey; dishesToGo: number; from: number } | null;
  /** How far from this rank to the next, 0 to 1 (1 at the top). */
  progress: number;
}

export function chefRank(dishes: number): ChefRank {
  const n = Math.max(0, Math.floor(dishes));
  let i = 0;
  while (i + 1 < CHEF_RANKS.length && n >= CHEF_RANKS[i + 1].from) i++;
  const here = CHEF_RANKS[i];
  const next = CHEF_RANKS[i + 1];
  if (!next) return { key: here.key, next: null, progress: 1 };
  return { key: here.key, next: { key: next.key, dishesToGo: next.from - n, from: next.from }, progress: (n - here.from) / (next.from - here.from) };
}
