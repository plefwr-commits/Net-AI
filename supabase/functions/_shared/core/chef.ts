// Stage 15: Chef mode, the cook-along every recipe in the app opens. Two small
// pieces of logic live here: the timer a recipe step asks for ("Bake 8 to 10
// minutes" is an 8-minute timer: check early, add more), and the chef rank that
// grows with every dish cooked. Nothing here is about calories.

/** The shortest and longest timers a step can ask for. */
const TIMER_MIN_S = 10;
const TIMER_MAX_S = 4 * 3600;

const PATTERNS: readonly { re: RegExp; seconds: (m: RegExpExecArray) => number }[] = [
  { re: /(\d+(?:\.\d+)?)\s*(?:to|-|–)\s*\d+(?:\.\d+)?\s*(?:minutes?|mins?)\b/i, seconds: (m) => Number(m[1]) * 60 },
  { re: /(\d+(?:\.\d+)?)\s*(?:minutes?|mins?)\b/i, seconds: (m) => Number(m[1]) * 60 },
  { re: /(\d+)\s*(?:to|-|–)\s*\d+\s*(?:seconds?|secs?)\b/i, seconds: (m) => Number(m[1]) },
  { re: /(\d+)\s*(?:seconds?|secs?)\b/i, seconds: (m) => Number(m[1]) },
  { re: /(\d+(?:\.\d+)?)\s*(?:to|-|–)\s*\d+(?:\.\d+)?\s*(?:hours?|hrs?)\b/i, seconds: (m) => Number(m[1]) * 3600 },
  { re: /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b/i, seconds: (m) => Number(m[1]) * 3600 },
];

/** The timer a step asks for, in seconds (a range starts at its low end), or null when it asks for none. */
export function stepTimerSeconds(step: string): number | null {
  let best: { at: number; seconds: number } | null = null;
  for (const p of PATTERNS) {
    const m = p.re.exec(step);
    if (!m) continue;
    // The earliest time in the step wins ("Bake 8 minutes, then rest 2 minutes" is 8).
    if (best === null || m.index < best.at) best = { at: m.index, seconds: Math.round(p.seconds(m)) };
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
