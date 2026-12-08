// Recipe from a link (Stage 38). Pure pieces shared by the recipe-link Edge
// Function and the app:
// - the link in whatever was pasted or shared ("So good https://vm.tiktok.com/x/ #dinner"),
//   which site it's from, and whether it's a public address that's safe to open
//   (no addresses inside a network, no IP numbers, no passwords in the link);
// - a page read for its recipe: the schema.org Recipe most recipe sites publish,
//   the caption or description a video shows, and the page's own words;
// - what the coach is given to read, and the recipe a page's own nutrition
//   gives when the coach can't answer;
// - power-ups: swaps and add-ins that put more protein in a serving.
//
// Nothing here is about eating less: power-ups only ever add protein.

import type { RecipeLinkResult } from './aiSchemas.ts';

export const LINK_SITES = ['tiktok', 'instagram', 'youtube', 'pinterest', 'web'] as const;
export type LinkSite = (typeof LINK_SITES)[number];

/** The longest link kept, and the most pasted words read. */
export const LINK_URL_MAX = 500;
export const LINK_TEXT_MAX = 6000;
/** The most the coach is given to read. */
export const SOURCE_TEXT_MAX = 7000;
export const LINK_MAX_INGREDIENTS = 20;
export const LINK_MAX_STEPS = 12;
export const LINK_MAX_POWER_UPS = 3;

export interface ParsedLink {
  href: string;
  /** Lowercase, without a trailing dot. */
  host: string;
}

const TRAILING = /[)\].,!?;:'"»>]+$/;

/** The first web link in what was pasted or shared, as a full https or http link; null when there's none. */
export function findLink(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.slice(0, LINK_TEXT_MAX);
  const full = /\bhttps?:\/\/[^\s<>"'`]+/i.exec(text);
  if (full) return trimLink(full[0]);
  // Typed without https: "www.site.com", a known app's link, or "site.com/a/path".
  const bare = /(?<![@\w.-])(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?:[a-z0-9-]+\.)*(?:tiktok\.com|instagram\.com|youtube\.com|youtu\.be|pinterest\.com|pin\.it)|(?:[a-z0-9-]+\.)+[a-z]{2,24})\/[^\s<>"'`]*/i.exec(text);
  return bare ? trimLink(`https://${bare[0]}`) : null;
}

function trimLink(link: string): string | null {
  const trimmed = link.replace(TRAILING, '');
  return trimmed.length > LINK_URL_MAX ? null : trimmed;
}

const LINK_PARTS = /^(https?):\/\/([a-z0-9.-]+)(?::(\d{1,5}))?([/?#][^\s]*)?$/i;

/**
 * A link's address, or null when it isn't a plain web link: http or https,
 * a host name (no user name or password), and the usual port if any.
 */
export function parseLink(raw: string | null | undefined): ParsedLink | null {
  if (!raw || raw.length > LINK_URL_MAX) return null;
  const m = LINK_PARTS.exec(raw.trim());
  if (!m) return null;
  const scheme = m[1].toLowerCase();
  const host = m[2].toLowerCase().replace(/\.$/, '');
  const port = m[3];
  if (port && !(port === '443' && scheme === 'https') && !(port === '80' && scheme === 'http')) return null;
  const rest = m[4] ?? '/';
  return { href: `${scheme}://${host}${rest.startsWith('/') ? rest : `/${rest}`}`, host };
}

const PRIVATE_SUFFIXES = ['localhost', 'local', 'internal', 'lan', 'intranet', 'corp', 'home', 'arpa', 'test', 'invalid', 'example'];

/**
 * Whether a host is a public name on the web, safe for the server to open: it
 * has a real top-level name (so never an IP number in any spelling), and isn't
 * one of the names kept for inside a network.
 */
export function isPublicHost(host: string): boolean {
  if (!/^[a-z0-9.-]+$/.test(host) || host.length > 253) return false;
  const labels = host.split('.');
  if (labels.length < 2 || labels.some((l) => l.length === 0 || l.length > 63 || l.startsWith('-') || l.endsWith('-'))) return false;
  const top = labels[labels.length - 1];
  if (!/^[a-z]{2,63}$/.test(top) && !/^xn--[a-z0-9-]+$/.test(top)) return false;
  return !PRIVATE_SUFFIXES.includes(top);
}

/** Where a redirect goes: a full link, or a path on the same site. Null when it isn't a web link. */
export function resolveLocation(from: ParsedLink, location: string | null): ParsedLink | null {
  if (!location) return null;
  const where = location.trim();
  if (/^https?:\/\//i.test(where)) return parseLink(where);
  if (where.startsWith('//')) return parseLink(`${from.href.split(':')[0]}:${where}`);
  if (!where.startsWith('/')) return null;
  const origin = from.href.slice(0, from.href.indexOf('/', from.href.indexOf('//') + 2));
  return parseLink(`${origin}${where}`);
}

/** Which site a host belongs to. */
export function siteOf(host: string): LinkSite {
  const h = host.replace(/^(www|m|vm|vt|mobile)\./, '');
  if (/(^|\.)tiktok\.com$/.test(h)) return 'tiktok';
  if (/(^|\.)(instagram\.com|instagr\.am)$/.test(h)) return 'instagram';
  if (/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(h)) return 'youtube';
  if (/(^|\.)pin\.it$/.test(h) || /(^|\.)pinterest\.[a-z.]+$/.test(h)) return 'pinterest';
  return 'web';
}

/** A web site's name as people say it: the host without "www.". */
export function hostLabel(host: string): string {
  return host.replace(/^(www|m)\./, '');
}

/** The official preview address for a video (it gives the caption and the creator). */
export function oembedUrl(site: LinkSite, href: string): string | null {
  const q = encodeURIComponent(href);
  if (site === 'tiktok') return `https://www.tiktok.com/oembed?url=${q}`;
  if (site === 'youtube') return `https://www.youtube.com/oembed?format=json&url=${q}`;
  return null;
}

export function parseOembed(body: string | null): { title: string | null; author: string | null } {
  if (!body) return { title: null, author: null };
  try {
    const json = JSON.parse(body) as Record<string, unknown>;
    return { title: cleanLine(json.title, 2000), author: cleanLine(json.author_name, 60) };
  } catch {
    return { title: null, author: null };
  }
}

// ---------- Reading a page ----------

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: ', ',
  hellip: '...',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  frac12: '1/2',
  frac14: '1/4',
  frac34: '3/4',
  frac13: '1/3',
  frac23: '2/3',
  deg: ' degrees',
  times: 'x',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (all, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    return NAMED[code.toLowerCase()] ?? all;
  });
}

/** Plain words from a bit of page text: no tags, entities read, spaces tidied. */
export function plain(text: string): string {
  return decodeEntities(text.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanLine(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const t = plain(value);
  return t ? t.slice(0, max) : null;
}

function attributes(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][a-zA-Z0-9_:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}

/** A meta tag's content by its property or name ("og:title", "description"). */
export function metaContent(html: string, key: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const a = attributes(tag);
    if ((a.property ?? a.name ?? a.itemprop ?? '').toLowerCase() === key && a.content) return cleanLine(a.content, 3000);
  }
  return null;
}

function titleTag(html: string): string | null {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m ? cleanLine(m[1], 300) : null;
}

/** Every JSON-LD block on the page that reads as JSON. */
export function jsonLdBlocks(html: string): unknown[] {
  const out: unknown[] = [];
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const body = m[1].replace(/^\s*(<!--|<!\[CDATA\[)/, '').replace(/(-->|\]\]>)\s*$/, '').trim();
    try {
      out.push(JSON.parse(body));
    } catch {
      // A broken block: the page's other blocks and words still count.
    }
  }
  return out;
}

function isRecipeType(t: unknown): boolean {
  return t === 'Recipe' || t === 'schema:Recipe' || (Array.isArray(t) && t.some(isRecipeType));
}

/** The first schema.org Recipe in some JSON-LD, looking through @graph and lists. */
export function findRecipeNode(json: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 6 || !json || typeof json !== 'object') return null;
  if (Array.isArray(json)) {
    for (const item of json.slice(0, 50)) {
      const hit = findRecipeNode(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  const node = json as Record<string, unknown>;
  if (isRecipeType(node['@type'])) return node;
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const hit = findRecipeNode(node[key], depth + 1);
    if (hit) return hit;
  }
  return null;
}

/** "PT1H30M" is 90 minutes. Null when it isn't a duration. */
export function isoMinutes(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const m = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(value.trim());
  if (!m || value.trim().toUpperCase() === 'P' || value.trim().toUpperCase() === 'PT') return null;
  const minutes = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60;
  return minutes > 0 ? Math.round(minutes) : null;
}

/** The first number in "25 g", "350 kcal", "Serves 4" or 4. */
function firstNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (Array.isArray(value)) {
    for (const v of value) {
      const n = firstNumber(v);
      if (n !== null) return n;
    }
    return null;
  }
  if (typeof value !== 'string') return null;
  const m = /(\d+(?:\.\d+)?)/.exec(value);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function textOf(value: unknown): string | null {
  if (typeof value === 'string') return cleanLine(value, 400);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as Record<string, unknown>;
    return cleanLine(v.text, 400) ?? cleanLine(v.name, 400);
  }
  return null;
}

function instructionLines(value: unknown, depth = 0): string[] {
  if (depth > 4 || value === null || value === undefined) return [];
  if (typeof value === 'string') {
    // One long string: its lines, or its sentences when it's one paragraph.
    const lines = value
      .split(/\r?\n|<br\s*\/?>|<\/p>|<\/li>/i)
      .map((l) => plain(l))
      .filter(Boolean);
    return lines.length > 1 ? lines : plain(value).split(/(?<=\.)\s+(?=[A-Z])/).filter(Boolean);
  }
  if (Array.isArray(value)) return value.flatMap((v) => instructionLines(v, depth + 1));
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if (v.itemListElement) return instructionLines(v.itemListElement, depth + 1);
    const t = textOf(v);
    return t ? [t] : [];
  }
  return [];
}

function authorName(value: unknown): string | null {
  if (typeof value === 'string') return cleanLine(value, 60);
  if (Array.isArray(value)) return value.length > 0 ? authorName(value[0]) : null;
  if (value && typeof value === 'object') return cleanLine((value as Record<string, unknown>).name, 60);
  return null;
}

/** A recipe as a page publishes it (schema.org Recipe). */
export interface PageRecipe {
  name: string;
  ingredients: string[];
  steps: string[];
  servings: number | null;
  minutes: number | null;
  /** The page's own numbers for one serving, when it gives them. */
  proteinG: number | null;
  calories: number | null;
  author: string | null;
  description: string | null;
}

export function pageRecipe(node: Record<string, unknown>): PageRecipe | null {
  const name = cleanLine(node.name, 120) ?? cleanLine(node.headline, 120);
  if (!name) return null;
  const rawIngredients = node.recipeIngredient ?? node.ingredients;
  const ingredients = (Array.isArray(rawIngredients) ? rawIngredients : typeof rawIngredients === 'string' ? [rawIngredients] : [])
    .map((i) => cleanLine(i, 160))
    .filter((i): i is string => i !== null)
    .slice(0, 40);
  const steps = instructionLines(node.recipeInstructions)
    .map((s) => s.slice(0, 400))
    .slice(0, 30);
  const total = isoMinutes(node.totalTime);
  const parts = (isoMinutes(node.prepTime) ?? 0) + (isoMinutes(node.cookTime) ?? 0);
  const nutrition = node.nutrition && typeof node.nutrition === 'object' ? (node.nutrition as Record<string, unknown>) : {};
  const servings = firstNumber(node.recipeYield ?? node.yield);
  return {
    name,
    ingredients,
    steps,
    servings: servings !== null && servings <= 100 ? Math.round(servings) : null,
    minutes: total ?? (parts > 0 ? parts : null),
    proteinG: firstNumber(nutrition.proteinContent),
    calories: firstNumber(nutrition.calories),
    author: authorName(node.author),
    description: cleanLine(node.description, 600),
  };
}

const DROP_BLOCKS = /<(script|style|noscript|svg|template|iframe|header|footer|nav|aside|form)\b[\s\S]*?<\/\1>/gi;

/** The words on a page, one line per block, starting near "Ingredients" when there is such a word. */
export function pageText(html: string, max = SOURCE_TEXT_MAX): string {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(DROP_BLOCKS, ' ')
    .replace(/<(br|\/p|\/li|\/h[1-6]|\/div|\/tr|\/section|\/article)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  const lines = decodeEntities(body)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1);
  const text = lines.join('\n');
  const at = text.search(/\bingredients\b/i);
  const from = at > 0 ? Math.max(0, at - 600) : 0;
  return text.slice(from, from + max);
}

/** A YouTube video's description, from the data on its page. */
export function youtubeDescription(html: string): string | null {
  const m = /"shortDescription":"((?:[^"\\]|\\.)*)"/.exec(html);
  if (!m) return null;
  try {
    return cleanMultiline(JSON.parse(`"${m[1]}"`) as string, 4000);
  } catch {
    return null;
  }
}

function cleanMultiline(text: string, max: number): string | null {
  const t = decodeEntities(text)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return t ? t.slice(0, max) : null;
}

/** Titles a site shows when it won't show the post itself. */
const GENERIC = /^(instagram|tiktok|youtube|pinterest|login|log in|sign up|access denied|just a moment\.*|attention required!?|403 forbidden|page not found|404)\b.{0,40}$/i;

export interface PageRead {
  title: string | null;
  /** The caption, video description or page summary. */
  description: string | null;
  author: string | null;
  recipe: PageRecipe | null;
  /** The page's words, when it has no recipe data. */
  text: string | null;
}

export const EMPTY_READ: PageRead = { title: null, description: null, author: null, recipe: null, text: null };

function useful(text: string | null): string | null {
  return text && !GENERIC.test(text.trim()) ? text : null;
}

/** What a page says about its dish. */
export function readPage(html: string, site: LinkSite): PageRead {
  let recipe: PageRecipe | null = null;
  for (const block of jsonLdBlocks(html)) {
    const node = findRecipeNode(block);
    const r = node ? pageRecipe(node) : null;
    if (r) {
      recipe = r;
      break;
    }
  }
  const title = useful(metaContent(html, 'og:title') ?? titleTag(html));
  const description = useful((site === 'youtube' ? youtubeDescription(html) : null) ?? metaContent(html, 'og:description') ?? metaContent(html, 'description'));
  const author = recipe?.author ?? metaContent(html, 'author') ?? null;
  // A post's page is mostly the app around it: its caption is what counts.
  const text = recipe || site !== 'web' ? null : useful(pageText(html)) || null;
  return { title, description, author, recipe, text };
}

/** Whether there's anything about a dish to read. */
export function hasSomething(read: PageRead): boolean {
  if (read.recipe && (read.recipe.ingredients.length > 0 || read.recipe.steps.length > 0)) return true;
  const words = [read.title, read.description, read.text].filter(Boolean).join(' ');
  return words.replace(/\s+/g, ' ').trim().length >= 12;
}

const SITE_WORDS: Record<LinkSite, string> = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', pinterest: 'Pinterest', web: 'a web page' };

/** What the coach reads: where it's from, the caption, and the recipe the page gives. Never more than SOURCE_TEXT_MAX. */
export function sourceText(site: LinkSite, read: PageRead, pasted: string | null): string {
  const lines: string[] = [`From: ${SITE_WORDS[site]}`];
  if (read.title) lines.push(`Title: ${read.title}`);
  if (read.author) lines.push(`By: ${read.author}`);
  if (pasted) lines.push('What they pasted (the caption or recipe):', pasted.slice(0, LINK_TEXT_MAX));
  if (read.description) lines.push('Caption or description:', read.description);
  const r = read.recipe;
  if (r) {
    lines.push('Recipe on the page:', `Name: ${r.name}`);
    if (r.servings) lines.push(`Serves: ${r.servings}`);
    if (r.minutes) lines.push(`Total time: ${r.minutes} minutes`);
    if (r.ingredients.length > 0) lines.push('Ingredients:', ...r.ingredients.map((i) => `- ${i}`));
    if (r.steps.length > 0) lines.push('Steps:', ...r.steps.map((s, i) => `${i + 1}. ${s}`));
    if (r.proteinG !== null || r.calories !== null) {
      lines.push(`The page's nutrition for one serving: ${r.calories !== null ? `${Math.round(r.calories)} calories` : 'calories not given'}, ${r.proteinG !== null ? `${Math.round(r.proteinG)} g protein` : 'protein not given'}`);
    }
  }
  if (read.text) lines.push('Words on the page:', read.text);
  return lines.join('\n').slice(0, SOURCE_TEXT_MAX);
}

/** Pasted words, tidied and kept to LINK_TEXT_MAX; null when there's nothing to read. */
export function cleanPasted(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const t = cleanMultiline(value, LINK_TEXT_MAX);
  return t && t.replace(/\s/g, '').length >= 3 ? t : null;
}

// ---------- The recipe the app shows ----------

/** Where a recipe came from, to credit the creator and open the original. */
export interface RecipeSource {
  site: LinkSite;
  url: string;
  /** The creator or site's name, when the page gives one. */
  author: string | null;
}

export interface LinkPowerUp {
  key: string;
  /** On the chip: "Greek yogurt for sour cream". */
  name: string;
  /** The new ingredient line, with its amount. */
  ingredient: string;
  /** The ingredient it takes the place of (its index), or null when it's added. */
  replaces: number | null;
  /** One short step that does it. */
  how: string;
  /** What it changes in one serving. Protein always goes up. */
  proteinG: number;
  calories: number;
}

export interface LinkRecipe {
  /** "recipe": the post had it; "dish": only the dish, so this is a classic version of it. */
  found: 'recipe' | 'dish';
  name: string;
  servings: number;
  minutes: number | null;
  ingredients: string[];
  steps: string[];
  /** For one serving. */
  proteinG: number;
  calories: number;
  /** "38g protein a bowl, ready in 25 minutes". */
  hook: string | null;
  /** What in it they don't eat, when there is something. */
  headsUp: string | null;
  powerUps: LinkPowerUp[];
  source: RecipeSource | null;
  /** "ai": the coach read it; "page": the page's own recipe and numbers. */
  via: 'ai' | 'page';
}

/** A page's own recipe, when it gives its nutrition: shown as it is when the coach can't read it. */
export function pageFallback(read: PageRead, source: RecipeSource | null): LinkRecipe | null {
  const r = read.recipe;
  if (!r || r.ingredients.length < 2 || r.steps.length < 1 || r.proteinG === null || r.calories === null) return null;
  const calories = Math.round(r.calories);
  const proteinG = Math.round(r.proteinG);
  if (calories < 20 || proteinG * 4 > calories + 20) return null;
  return {
    found: 'recipe',
    name: r.name.slice(0, 80),
    servings: Math.min(16, Math.max(1, r.servings ?? 1)),
    minutes: r.minutes !== null && r.minutes <= 720 ? r.minutes : null,
    ingredients: r.ingredients.slice(0, LINK_MAX_INGREDIENTS).map((i) => i.slice(0, 140)),
    steps: r.steps.slice(0, LINK_MAX_STEPS).map((s) => s.slice(0, 260)),
    proteinG,
    calories,
    hook: null,
    headsUp: null,
    powerUps: [],
    source,
    via: 'page',
  };
}

export interface IngredientLine {
  text: string;
  /** Changed or added by a power-up. */
  powered: boolean;
}

export interface PoweredRecipe {
  name: string;
  servings: number;
  minutes: number | null;
  /** For one serving, with the power-ups. */
  proteinG: number;
  calories: number;
  lines: IngredientLine[];
  /** The power-ups' steps first ("Power-up: ..."), then the recipe's. */
  steps: string[];
}

/** The recipe with the chosen power-ups in: their ingredients swapped or added, their protein counted. */
export function withPowerUps(recipe: LinkRecipe, on: readonly string[], powerUpStep: (how: string) => string): PoweredRecipe {
  const chosen = recipe.powerUps.filter((u) => on.includes(u.key));
  const lines: IngredientLine[] = recipe.ingredients.map((text) => ({ text, powered: false }));
  for (const u of chosen) {
    if (u.replaces !== null && u.replaces >= 0 && u.replaces < lines.length && !lines[u.replaces].powered) lines[u.replaces] = { text: u.ingredient, powered: true };
    else lines.push({ text: u.ingredient, powered: true });
  }
  return {
    name: recipe.name,
    servings: recipe.servings,
    minutes: recipe.minutes,
    proteinG: Math.round(recipe.proteinG + chosen.reduce((n, u) => n + u.proteinG, 0)),
    calories: Math.max(0, Math.round(recipe.calories + chosen.reduce((n, u) => n + u.calories, 0))),
    lines,
    steps: [...chosen.map((u) => powerUpStep(u.how)), ...recipe.steps],
  };
}

/** A dish where protein is a big part of it: at least 30g a serving, or a quarter of its energy. */
export function proteinPacked(proteinG: number, calories: number): boolean {
  return proteinG >= 30 || (calories > 0 && (proteinG * 4) / calories >= 0.25 && proteinG >= 15);
}

// ---------- From the coach's answer, and back on the phone ----------

/** The coach's answer as the app's recipe (null when it found no dish). */
export function linkRecipeFromAi(result: RecipeLinkResult, source: RecipeSource | null): LinkRecipe | null {
  if (result.found === 'none') return null;
  return {
    found: result.found,
    name: result.name,
    servings: result.servings,
    minutes: result.minutes,
    ingredients: result.ingredients,
    steps: result.steps,
    proteinG: Math.round(result.protein_g),
    calories: Math.round(result.calories),
    hook: result.hook.trim() || null,
    headsUp: result.heads_up.trim() || null,
    powerUps: result.power_ups.map((u, i) => ({
      key: `up-${i}`,
      name: u.name,
      ingredient: u.ingredient,
      replaces: u.replaces >= 0 ? u.replaces : null,
      how: u.how,
      proteinG: Math.round(u.protein_g),
      calories: Math.round(u.calories),
    })),
    source,
    via: 'ai',
  };
}

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const isCount = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const textOrNull = (v: unknown, max: number): string | null => (isText(v, max) ? v : null);

/** A web link the phone may open: http or https on a public host. */
export function isOpenableLink(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const link = parseLink(url);
  return link !== null && isPublicHost(link.host);
}

export function parseRecipeSource(value: unknown): RecipeSource | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (!(LINK_SITES as readonly unknown[]).includes(v.site) || !isOpenableLink(v.url)) return null;
  return { site: v.site as LinkSite, url: v.url, author: textOrNull(v.author, 60) };
}

/** A recipe from the recipe-link function, checked: null when anything is off. */
export function parseLinkRecipe(value: unknown): LinkRecipe | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const list = (x: unknown, maxItems: number, maxLength: number) =>
    Array.isArray(x) && x.length <= maxItems && x.every((s) => isText(s, maxLength)) ? (x as string[]) : null;
  const ingredients = list(v.ingredients, LINK_MAX_INGREDIENTS, 160);
  const steps = list(v.steps, LINK_MAX_STEPS, 400);
  if ((v.found !== 'recipe' && v.found !== 'dish') || !isText(v.name, 120) || !ingredients || !steps || ingredients.length === 0 || steps.length === 0) return null;
  if (!isCount(v.servings, 1, 16) || !isCount(v.proteinG, 0, 250) || !isCount(v.calories, 0, 3000)) return null;
  const ups = Array.isArray(v.powerUps) ? v.powerUps.slice(0, LINK_MAX_POWER_UPS) : [];
  const powerUps = ups.flatMap((u): LinkPowerUp[] => {
    const x = u && typeof u === 'object' ? (u as Record<string, unknown>) : {};
    if (!isText(x.key, 20) || !isText(x.name, 40) || !isText(x.ingredient, 160) || !isText(x.how, 200)) return [];
    if (!isCount(x.proteinG, 1, 80) || !isCount(x.calories, -400, 800)) return [];
    const replaces = isCount(x.replaces, 0, ingredients.length - 1) ? Math.round(x.replaces) : null;
    return [{ key: x.key, name: x.name, ingredient: x.ingredient, replaces, how: x.how, proteinG: Math.round(x.proteinG), calories: Math.round(x.calories) }];
  });
  return {
    found: v.found,
    name: v.name,
    servings: Math.round(v.servings),
    minutes: isCount(v.minutes, 1, 720) ? Math.round(v.minutes) : null,
    ingredients,
    steps,
    proteinG: Math.round(v.proteinG),
    calories: Math.round(v.calories),
    hook: textOrNull(v.hook, 80),
    headsUp: textOrNull(v.headsUp, 120),
    powerUps,
    source: parseRecipeSource(v.source),
    via: v.via === 'page' ? 'page' : 'ai',
  };
}

// ---------- Addresses the server never opens ----------

/** An IP address inside a network, on this machine, or otherwise not on the public web. */
export function isPrivateAddress(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19));
  }
  const v6 = ip.toLowerCase();
  if (!v6.includes(':')) return true;
  if (v6 === '::' || v6 === '::1') return true;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(v6);
  if (mapped) return isPrivateAddress(mapped[1]);
  return /^(fe[89ab]|fc|fd|ff)/.test(v6);
}
