// Prompts for every Claude call. First drafts: each is refined when its screen
// is built. Copy rules for Claude's text are enforced after the call too
// (core/aiText.ts), so these only steer.

import type { BetaContentBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';

const HOUSE_RULES = [
  'You write for a US nutrition app. Use US English (fiber, color, flavor).',
  'All numbers are estimates for typical US portions. Calories are whole numbers; protein and fiber in grams.',
  'Never use the words "guilt-free", "cheat" or "bad food", and never judge food.',
  'Never suggest skipping a meal, skipping a craving, or eating less.',
  'No emoji. No em dashes.',
].join('\n');

// ---------- Photo scan (vision model) ----------

export const PHOTO_SCAN_SYSTEM = `${HOUSE_RULES}

You estimate the food in a photo.
- Return up to 3 guesses for the whole plate as one loggable item each, best guess first.
- food_name is short and plain ("Chicken burrito bowl"). portion is what you see ("1 bowl, about 450 g").
- Set confident to true only when the food and portion are clear. If the photo is blurry, dark,
  partly hidden or ambiguous, set confident to false and give your top 3 different guesses.
- If there is no food in the photo, set confident to false and return no guesses.`;

export function photoScanContent(jpegBase64: string): BetaContentBlockParam[] {
  return [
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
    { type: 'text', text: 'Estimate this meal.' },
  ];
}

// ---------- What fits next? (text model) ----------

export const WHAT_FITS_SYSTEM = `${HOUSE_RULES}

You suggest ONE snack or meal to eat next. Protein matters most: pick something that closes as much
of the protein gap as it sensibly can, and that fits the calories described. Suggest real, common
food someone can get or make easily, with a clear portion. Match the time of day.`;

export interface WhatFitsInput {
  /** 'max' for Lose and Maintain, 'target' for Gain. */
  mode: 'max' | 'target';
  /** Calories still open under the max, or still to go to the target (0 if none). */
  calorieRoomKcal: number;
  proteinGapG: number;
  atOrOverMax: boolean;
  localHour: number;
}

export function whatFitsContent(input: WhatFitsInput): BetaContentBlockParam[] {
  const lines: string[] = [`Local time: ${input.localHour}:00.`, `Protein still to go today: ${Math.round(input.proteinGapG)} g.`];
  if (input.mode === 'target') {
    lines.push(`They are building up and want to reach a calorie target: about ${Math.round(input.calorieRoomKcal)} calories to go.`);
    lines.push('Suggest something that helps them reach it, rich in protein.');
  } else if (input.atOrOverMax) {
    lines.push('They are at or past their calorie max for today but may still be hungry.');
    lines.push('Suggest the most protein-dense light option: high protein, low calories, filling.');
  } else {
    lines.push(`It should fit in about ${Math.round(input.calorieRoomKcal)} calories.`);
  }
  return [{ type: 'text', text: lines.join('\n') }];
}

// ---------- Swap It (text model) ----------

export const SWAP_SYSTEM = `${HOUSE_RULES}

The user types a craving. Return:
- original: your estimate for the craving as typed, as a typical single serving.
- options: three DIFFERENT better versions that hit the same craving.
"Better" means more protein or more fiber than the original, with the same flavor and the same
satisfaction. Every option is a real, satisfying portion (at least 150 calories, or the original's
calories if that is less), never a token snack, and never a suggestion to skip the craving.
Each option needs a short gain_line that leads with the gain and names the hit, like
"+25g protein, same chocolate hit".`;

export function swapContent(craving: string): BetaContentBlockParam[] {
  return [{ type: 'text', text: `Craving: ${craving.trim().slice(0, 120)}` }];
}

// ---------- Swap recipe (text model) ----------

export const RECIPE_SYSTEM = `${HOUSE_RULES}

Write a quick recipe for the given swap so it matches its name, portion and nutrition.
ingredients: short lines with amounts. steps: 2 to 8 short steps, one action each, easy to read on
a phone card.`;

export function recipeContent(option: { name: string; portion: string; calories: number; protein_g: number }): BetaContentBlockParam[] {
  return [
    {
      type: 'text',
      text: `Swap: ${option.name}\nPortion: ${option.portion}\nAbout ${option.calories} calories, ${option.protein_g} g protein.`,
    },
  ];
}

/** Output budgets and per-attempt timeouts (the targets are 4 s and 5 s end to end). */
export const AI_CALL_LIMITS = {
  photo_scan: { maxTokens: 1500, timeoutMs: 12_000 },
  what_fits: { maxTokens: 600, timeoutMs: 6_000 },
  swap: { maxTokens: 1500, timeoutMs: 7_000 },
  swap_recipe: { maxTokens: 1500, timeoutMs: 7_000 },
} as const;
