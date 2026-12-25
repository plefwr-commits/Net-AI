// Menu Scan: photograph a restaurant menu, see 3 dishes that suit today, log one
// in a tap. Claude only reads what's printed on the menu and estimates each
// dish. Which three to show, and why, is worked out here, from the person's own
// day. A dish never moves up for having fewer calories.

import { eaterCanHave, type EatingPrefsLike } from './menuEater.ts';
import { type Schema, s, validate } from './schema.ts';

/** Photos in one scan. However many, a scan is one AI action. */
export const MENU_MAX_PAGES = 3;
/** Dishes listed from one page. Past this the page says it was cut short. */
export const MENU_PAGE_DISHES = 60;
/** What an answer may run over by before it's thrown out: counting is hard. */
const PAGE_DISHES_SLACK = 20;
export const MENU_PICKS = 3;

export const MENU_DISH_TYPES = ['main', 'side', 'starter', 'dessert', 'drink'] as const;
export type MenuDishType = (typeof MENU_DISH_TYPES)[number];

export const MENU_CONFIDENCE = ['high', 'medium', 'low'] as const;
export type MenuConfidence = (typeof MENU_CONFIDENCE)[number];

/** What's clearly in a dish. Only asked for when someone eats a certain way, only used to keep a dish out of their three, and never shown. */
export const MENU_TAGS = ['pork', 'beef', 'lamb', 'poultry', 'fish', 'shellfish', 'dairy', 'eggs', 'gluten', 'nuts', 'soy', 'alcohol', 'starch', 'raw'] as const;
export type MenuTag = (typeof MENU_TAGS)[number];

/** One dish on the menu, as the server sends it. */
export interface MenuDish {
  /** In the reader's language. */
  name: string;
  /** Exactly as printed, when `name` is a translation. */
  original_name?: string;
  /** The heading it's under, or '' when there isn't one. */
  section: string;
  type: MenuDishType;
  cal_low: number;
  cal_high: number;
  protein_low: number;
  protein_high: number;
  /** Only when the menu itself prints it. */
  printed_calories?: number;
  confidence: MenuConfidence;
  contains?: MenuTag[];
  /** Which photo it's on, from 1. */
  page: number;
}

const LIMITS = { name: 120, section: 80, calories: 4000, protein: 300 } as const;
const calories = s.integer({ min: 0, max: LIMITS.calories });
const protein = s.integer({ min: 0, max: LIMITS.protein });

// ---------- What Claude writes ----------

/**
 * Claude's answer for one page. The same facts as a MenuDish in as few letters
 * as possible, under their headings: writing a long menu out is what takes the
 * time. `dishesOnPage` turns it into full dishes.
 */
export interface MenuPageAnswer {
  is_menu: boolean;
  readable: boolean;
  sections: {
    section: string;
    dishes: {
      /** name */
      n: string;
      /** original name */
      o?: string;
      /** type */
      t: MenuDishType;
      /** calories, low and high */
      c: number[];
      /** protein grams, low and high */
      p: number[];
      /** calories printed on the menu */
      m?: number;
      /** how sure */
      s: MenuConfidence;
      /** what it has in it */
      x?: MenuTag[];
    }[];
  }[];
}

export const MENU_PAGE_SCHEMA: Schema = s.object({
  is_menu: s.boolean(),
  readable: s.boolean(),
  sections: s.array(
    s.object({
      section: s.string({ maxLength: LIMITS.section }),
      dishes: s.array(
        s.object(
          {
            n: s.string({ minLength: 1, maxLength: LIMITS.name }),
            o: s.string({ minLength: 1, maxLength: LIMITS.name }),
            t: s.enum(MENU_DISH_TYPES),
            c: s.array(calories, { minItems: 2, maxItems: 2 }),
            p: s.array(protein, { minItems: 2, maxItems: 2 }),
            m: s.integer({ min: 1, max: LIMITS.calories }),
            s: s.enum(MENU_CONFIDENCE),
            x: s.array(s.enum(MENU_TAGS), { maxItems: MENU_TAGS.length }),
          },
          { optional: ['o', 'm', 'x'] },
        ),
      ),
    }),
  ),
});

/** Rules past the shape: ranges the right way round, and protein that fits in the calories (4 a gram). */
export function menuPageProblem(page: MenuPageAnswer): string | null {
  const dishes = page.sections.flatMap((x) => x.dishes);
  if (dishes.length > MENU_PAGE_DISHES + PAGE_DISHES_SLACK) return 'too many dishes';
  for (const d of dishes) {
    if (d.c[0] > d.c[1] || d.p[0] > d.p[1]) return 'range backwards';
    if (d.p[0] * 4 > Math.max(d.c[1], d.m ?? 0) + 40) return 'protein above calories';
  }
  return null;
}

/** How one photo went. */
export type MenuPageStatus = 'ok' | 'not_menu' | 'unreadable' | 'failed';

export interface MenuPageRead {
  status: MenuPageStatus;
  dishes: MenuDish[];
}

/** Claude's answer for photo `page` (from 1), as full dishes. A menu with no dish to read on it counts as unreadable. */
export function dishesOnPage(answer: MenuPageAnswer, page: number): MenuPageRead {
  if (!answer.is_menu) return { status: 'not_menu', dishes: [] };
  const dishes = answer.sections.flatMap(({ section, dishes: list }) =>
    list.map((d): MenuDish => ({
      name: d.n.trim(),
      ...(d.o && !sameWords(d.o, d.n) ? { original_name: d.o.trim() } : {}),
      section: section.trim(),
      type: d.t,
      cal_low: d.c[0],
      cal_high: d.c[1],
      protein_low: d.p[0],
      protein_high: d.p[1],
      ...(d.m === undefined ? {} : { printed_calories: d.m }),
      confidence: d.s,
      ...(d.x === undefined ? {} : { contains: [...new Set(d.x)] }),
      page,
    })),
  );
  return answer.readable && dishes.length > 0 ? { status: 'ok', dishes } : { status: 'unreadable', dishes: [] };
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const sameWords = (a: string, b: string) => plain(a) === plain(b);

// ---------- The whole menu ----------

export type MenuScanStatus = 'ok' | 'not_menu' | 'unreadable' | 'failed';

export interface MenuScan {
  /** 'ok' as soon as one page could be read. Anything else costs nothing. */
  status: MenuScanStatus;
  /** One for each photo, in order. */
  pages: MenuPageStatus[];
  dishes: MenuDish[];
}

/**
 * The pages as one menu. Two photos that overlap show the same dish twice, so a
 * dish already on an earlier page is left out. When nothing could be read, the
 * reason that's easiest to put right wins: a page that never got an answer can
 * simply be sent again, and a blurry one can be retaken.
 */
export function joinPages(reads: readonly MenuPageRead[]): MenuScan {
  const pages = reads.map((r) => r.status);
  const seen = new Set<string>();
  const dishes: MenuDish[] = [];
  for (const read of reads) {
    const here = new Set<string>();
    for (const dish of read.dishes) {
      const key = plain(dish.original_name ?? dish.name);
      if (seen.has(key)) continue;
      here.add(key);
      dishes.push(dish);
    }
    here.forEach((key) => seen.add(key));
  }
  const status = pages.includes('ok') ? 'ok' : pages.includes('failed') || pages.length === 0 ? 'failed' : pages.includes('unreadable') ? 'unreadable' : 'not_menu';
  return { status, pages, dishes };
}

const DISH_SCHEMA: Schema = s.object(
  {
    name: s.string({ minLength: 1, maxLength: LIMITS.name * 2 }),
    original_name: s.string({ minLength: 1, maxLength: LIMITS.name * 2 }),
    section: s.string({ maxLength: LIMITS.section * 2 }),
    type: s.enum(MENU_DISH_TYPES),
    cal_low: calories,
    cal_high: calories,
    protein_low: protein,
    protein_high: protein,
    printed_calories: s.integer({ min: 1, max: LIMITS.calories }),
    confidence: s.enum(MENU_CONFIDENCE),
    contains: s.array(s.enum(MENU_TAGS)),
    page: s.integer({ min: 1, max: MENU_MAX_PAGES }),
  },
  { optional: ['original_name', 'printed_calories', 'contains'] },
);
const PAGE_STATUSES: readonly MenuPageStatus[] = ['ok', 'not_menu', 'unreadable', 'failed'];

/** A menu that arrived or was kept on the phone, checked again before anything on it is shown. Null when it isn't one. */
export function readMenuScan(value: unknown): Pick<MenuScan, 'pages' | 'dishes'> | null {
  if (!value || typeof value !== 'object') return null;
  const { pages, dishes } = value as Record<string, unknown>;
  if (!Array.isArray(pages) || pages.length === 0 || pages.length > MENU_MAX_PAGES || !pages.every((p) => PAGE_STATUSES.includes(p))) return null;
  if (!Array.isArray(dishes) || dishes.length === 0 || !dishes.every((d) => validate(DISH_SCHEMA, d).length === 0)) return null;
  return { pages: pages as MenuPageStatus[], dishes: dishes as MenuDish[] };
}

/** The photos (from 1) whose list was cut short. */
export function longPages(dishes: readonly MenuDish[]): number[] {
  const count = new Map<number, number>();
  for (const d of dishes) count.set(d.page, (count.get(d.page) ?? 0) + 1);
  return [...count.entries()].flatMap(([page, n]) => (n >= MENU_PAGE_DISHES ? [page] : [])).sort((a, b) => a - b);
}

// ---------- One dish's numbers ----------

/** What counts for the day: the menu's own number, or the middle of the range. */
export function dishCalories(dish: MenuDish): number {
  return dish.printed_calories ?? Math.round((dish.cal_low + dish.cal_high) / 2);
}

export function dishProtein(dish: MenuDish): number {
  return Math.round((dish.protein_low + dish.protein_high) / 2);
}

// ---------- The three for today ----------

export interface MenuDay {
  /** Calories until today's max, below 0 once over it. Null for Gain, where nothing is too much. */
  roomKcal: number | null;
  /** Protein still needed today; 0 once it's in. */
  proteinNeedG: number;
}

/** From today's numbers on Home. */
export function menuDay(targets: { mode: 'max' | 'target'; calories: number; proteinG: number }, eaten: { calories: number; proteinG: number }): MenuDay {
  return {
    roomKcal: targets.mode === 'target' ? null : Math.round(targets.calories - eaten.calories),
    proteinNeedG: Math.max(0, Math.ceil(targets.proteinG - eaten.proteinG)),
  };
}

/**
 * Why a dish is one of the three, for the app's own words:
 *   covers  it has all the protein still needed today
 *   adds    it goes some of the way
 *   after   today's protein is already in
 */
export type MenuReason = 'covers' | 'adds' | 'after';

export interface MenuPick {
  dish: MenuDish;
  calories: number;
  proteinG: number;
  /** Goes over today's max. A plain fact, never a warning. */
  over: boolean;
  reason: MenuReason;
}

interface Ranked {
  dish: MenuDish;
  order: number;
  proteinG: number;
  main: boolean;
}

const mainFirst = (a: Ranked, b: Ranked) => Number(b.main) - Number(a.main);
const moreProtein = (a: Ranked, b: Ranked) => b.proteinG - a.proteinG;
const menuOrder = (a: Ranked, b: Ranked) => a.order - b.order;
const by =
  (...rules: ((a: Ranked, b: Ranked) => number)[]) =>
  (a: Ranked, b: Ranked) => {
    for (const rule of rules) {
      const d = rule(a, b);
      if (d !== 0) return d;
    }
    return 0;
  };

/** The same order, but a section comes round again only once every other one has had a turn. Mains still go before the rest. */
function variedSections(ranked: readonly Ranked[]): Ranked[] {
  const turns = new Map<string, number>();
  const turn = new Map<Ranked, number>();
  for (const r of ranked) {
    const key = `${r.main}|${plain(r.dish.section)}`;
    const n = turns.get(key) ?? 0;
    turn.set(r, n);
    turns.set(key, n + 1);
  }
  return [...ranked].sort((a, b) => mainFirst(a, b) || (turn.get(a) ?? 0) - (turn.get(b) ?? 0) || ranked.indexOf(a) - ranked.indexOf(b));
}

/**
 * The three dishes for today.
 *
 * - Drinks, dishes Claude wasn't sure of and dishes that clearly don't suit how
 *   they eat stay out. So does what they already logged from this menu.
 * - Lose and Maintain: a dish fits when it stays under today's max. Gain: every
 *   dish fits.
 * - The ones that fit are ranked by how much of the protein still needed today
 *   they bring. Mains win ties, then more protein, then the menu's own order.
 *   Calories never break a tie.
 * - Once today's protein is in: mains, from different sections.
 * - Fewer than three fit: the highest-protein mains make it up to three (then
 *   the highest-protein of the rest, when there aren't enough mains).
 */
export function pickThree(dishes: readonly MenuDish[], day: MenuDay, eater: EatingPrefsLike | null = null, logged: ReadonlySet<string> = new Set()): MenuPick[] {
  const ranked: Ranked[] = dishes
    .map((dish, order) => ({ dish, order, proteinG: dishProtein(dish), main: dish.type === 'main' }))
    .filter(({ dish }) => dish.type !== 'drink' && dish.confidence !== 'low' && !logged.has(dish.name) && (!eater || eaterCanHave(dish, eater)));
  const fits = ({ dish }: Ranked) => day.roomKcal === null || dishCalories(dish) <= day.roomKcal;
  const need = day.proteinNeedG;
  const brings = (r: Ranked) => Math.min(r.proteinG, need);

  const fitting = ranked.filter(fits);
  const best = need > 0 ? fitting.sort(by((a, b) => brings(b) - brings(a), mainFirst, moreProtein, menuOrder)) : variedSections(fitting.sort(by(mainFirst, moreProtein, menuOrder)));
  const rest = ranked.filter((r) => !fits(r)).sort(by(mainFirst, moreProtein, menuOrder));

  return [...best.slice(0, MENU_PICKS).map((r) => ({ r, over: false })), ...rest.map((r) => ({ r, over: true }))].slice(0, MENU_PICKS).map(({ r, over }) => ({
    dish: r.dish,
    calories: dishCalories(r.dish),
    proteinG: r.proteinG,
    over,
    reason: need === 0 ? 'after' : r.proteinG >= need ? 'covers' : 'adds',
  }));
}

// ---------- The full menu ----------

export interface MenuSection {
  title: string;
  dishes: MenuDish[];
}

/** The menu under its own headings, in its own order. The same heading on two pages is one section. */
export function menuSections(dishes: readonly MenuDish[]): MenuSection[] {
  const sections = new Map<string, MenuSection>();
  for (const dish of dishes) {
    const key = plain(dish.section);
    const at = sections.get(key);
    if (at) at.dishes.push(dish);
    else sections.set(key, { title: dish.section, dishes: [dish] });
  }
  return [...sections.values()];
}

/** Dishes with every word typed, in the name, the printed name or the heading. */
export function searchMenu(dishes: readonly MenuDish[], query: string): MenuDish[] {
  const words = plain(query).split(' ').filter(Boolean);
  if (words.length === 0) return [...dishes];
  return dishes.filter((d) => {
    const text = plain(`${d.name} ${d.original_name ?? ''} ${d.section}`);
    return words.every((w) => text.includes(w));
  });
}
