// Eating out (Stage 36): where someone is eating, turned into the orders there
// with the most protein.
//
// A kind of place tapped from the grid is read from the built-in guide at once
// (no AI). A place typed by name goes to Claude first (the eating-out Edge
// Function, one AI action), which knows chains and their menus; past the
// limit, or when Claude can't answer, the guide for the kind of place it sounds
// like answers instead. A menu photo needs Claude: it reads what's actually on
// that menu.

import type { EatingOutPick } from '@core/aiSchemas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';
import { riskyWhilePregnant } from '@core/safeFoods.ts';
import { type CuisineKey, cuisineFor, type EatingPrefs, guidePicks, lineName, lineTotals, type OrderLine, type OutPick } from '@core/eatingOut.ts';

import { track } from '@/analytics/index.ts';
import { copy } from '@/copy/en-US.ts';
import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { logMeals } from '@/meals/mealActions.ts';

import { saveSpot, type Spot } from './spots.ts';
import { currentLanguage } from '@/copy/languageState.ts';

export type OutVia = 'ai' | 'menu' | 'guide';

export interface OutRead {
  /** The heading: the place as typed or as Claude names it, or the kind of food. */
  place: string;
  cuisine: CuisineKey | null;
  /** The most protein first. */
  picks: OutPick[];
  via: OutVia;
  /** Set when Claude's limit is what sent it to the guide. */
  limit: AiLimitScope | null;
}

export type PlaceRead = { status: 'ok'; read: OutRead } | { status: 'unknown'; limit: AiLimitScope | null };
export type MenuRead = { status: 'ok'; read: OutRead } | { status: 'not_menu' } | { status: 'limit'; scope: AiLimitScope } | { status: 'failed' };

type AiAnswer = { status: 'ok'; place: string; picks: EatingOutPick[] } | { status: 'limit'; scope: AiLimitScope } | { status: 'fallback' };

async function askClaude(body: { place: string } | { image_base64: string }): Promise<AiAnswer> {
  try {
    const { data, error } = await getSupabase().functions.invoke('eating-out', { timeout: AI_WAIT_MS['eating-out'], body: { tz: deviceTimeZone(), lang: currentLanguage(), ...body } });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && Array.isArray(data.picks)) return { status: 'ok', place: typeof data.place === 'string' ? data.place : '', picks: data.picks as EatingOutPick[] };
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}

let nextKey = 0;

/** Claude's picks in the app's shape, the most protein first. `expecting` leaves out what isn't safe while pregnant. */
export function fromAi(picks: readonly EatingOutPick[], expecting = false): OutPick[] {
  return picks
    .filter((p) => !(expecting && riskyWhilePregnant(`${p.name}. ${p.portion}`)))
    .map((p) => {
      const key = `ai-${(nextKey += 1)}`;
      return {
        key,
        name: p.name,
        portion: p.portion,
        calories: Math.round(p.calories),
        proteinG: Math.round(p.protein_g),
        why: p.why,
        powerUps: p.power_ups.filter((u) => !(expecting && riskyWhilePregnant(u.name))).map((u, i) => ({ key: `${key}-${i}`, name: u.name, adds: u.adds, calories: Math.round(u.calories), proteinG: Math.round(u.protein_g) })),
      };
    })
    .sort((a, b) => b.proteinG - a.proteinG);
}

/** A kind of place from the grid: the built-in guide, instantly. */
export function readCuisine(cuisine: CuisineKey, prefs: EatingPrefs): OutRead {
  const read: OutRead = { place: copy.eatingOut.cuisines[cuisine], cuisine, picks: guidePicks(cuisine, prefs), via: 'guide', limit: null };
  track('eating_out_read', { via: 'guide', picks: read.picks.length });
  return read;
}

/** A place by name: Claude first, then the guide for the kind of place it sounds like. */
export async function readPlace(place: string, prefs: EatingPrefs): Promise<PlaceRead> {
  const cuisine = cuisineFor(place);
  const answer = await askClaude({ place });
  const picks = answer.status === 'ok' ? fromAi(answer.picks, prefs.expecting) : [];
  if (answer.status === 'ok' && picks.length > 0) {
    const read: OutRead = { place: answer.place || place, cuisine, picks, via: 'ai', limit: null };
    track('eating_out_read', { via: 'ai', picks: read.picks.length });
    return { status: 'ok', read };
  }
  const limit = answer.status === 'limit' ? answer.scope : null;
  if (!cuisine) return { status: 'unknown', limit };
  const read: OutRead = { place, cuisine, picks: guidePicks(cuisine, prefs), via: 'guide', limit };
  track('eating_out_read', { via: 'guide', picks: read.picks.length });
  return { status: 'ok', read };
}

/** A menu photo (a resized JPEG): Claude reads what's on it. */
export async function readMenu(imageBase64: string, expecting = false): Promise<MenuRead> {
  const answer = await askClaude({ image_base64: imageBase64 });
  if (answer.status === 'limit') return { status: 'limit', scope: answer.scope };
  if (answer.status === 'fallback') return { status: 'failed' };
  if (answer.picks.length === 0) return { status: 'not_menu' };
  const read: OutRead = { place: answer.place || copy.eatingOut.menuPlace, cuisine: cuisineFor(answer.place), picks: fromAi(answer.picks, expecting), via: 'menu', limit: null };
  track('eating_out_read', { via: 'menu', picks: read.picks.length });
  return { status: 'ok', read };
}

/** Logs the order (each dish one meal, power-ups in its name and numbers) and remembers the spot. */
export function logOrder(read: OutRead, lines: readonly OrderLine[]): void {
  if (lines.length === 0) return;
  const spotLines = lines.map((l) => {
    const t = lineTotals(l);
    return { name: lineName(l), portion: l.pick.portion, calories: t.calories, proteinG: t.proteinG };
  });
  logMeals(spotLines.map((l) => ({ foodName: l.name, portion: l.portion, servings: 1, caloriesPerServing: l.calories, proteinGPerServing: l.proteinG, isEstimate: true, source: 'manual' as const })));
  track('eating_out_logged', { items: lines.length, via: read.via });
  void saveSpot(read.place, read.cuisine, spotLines);
}

/** "Order again": the same order at a spot, in one tap. */
export function logSpotAgain(spot: Spot): void {
  logMeals(spot.lines.map((l) => ({ foodName: l.name, portion: l.portion, servings: 1, caloriesPerServing: l.calories, proteinGPerServing: l.proteinG, isEstimate: true, source: 'manual' as const })));
  track('eating_out_logged', { items: spot.lines.length, via: 'again' });
  void saveSpot(spot.place, spot.cuisine, spot.lines);
}
