// Shared domain types. Plain TypeScript with no dependencies: the app, the Edge
// Functions and the tests all import these same files (explicit .ts imports so
// Metro, Deno and Jest resolve them identically).

export type Goal = 'lose' | 'maintain' | 'gain';
export type Sex = 'female' | 'male' | 'prefer_not_to_say';
export type UnitPreference = 'imperial' | 'metric';

/** A calendar day, 'YYYY-MM-DD', in the device's current timezone. */
export type LocalDate = string;

/** How fast Lose or Gain moves (Stage 2's Pace Dial). Steady is the Stage 1 number. */
export type Pace = 'relaxed' | 'steady' | 'fast';

/** Daily life, not counting logged workouts (Stage 3). Some walking ('light') is the Stage 1 factor. */
export type ActivityLevel = 'sitting' | 'light' | 'active' | 'very_active';

export interface BodyProfile {
  goal: Goal;
  sex: Sex;
  birthDate: LocalDate;
  heightCm: number;
  weightKg: number;
  pregnantOrBreastfeeding: boolean;
  /** Missing means steady. Ignored where the dial is hidden (Maintain, pregnant or breastfeeding). */
  pace?: Pace;
  /** Missing means Some walking. Ignored while pregnant or breastfeeding. */
  activityLevel?: ActivityLevel;
  /** Percent of logged workout burn added to the day's max. Missing means 50. */
  burnShare?: number;
  /** Better help 3: extra food for a stage of pregnancy or for breastfeeding. Worked out on the phone, never sent. */
  extraKcal?: number;
}

/** 'idea' is the Meal ideas deck; 'recent' is a usual logged again in one tap (Stage 4); 'manual' is typed in (Stage 9); 'menu' is a dish from Menu Scan. */
export const MEAL_SOURCES = ['photo', 'search', 'barcode', 'swap', 'what_fits', 'idea', 'recent', 'manual', 'menu'] as const;
export type MealSource = (typeof MEAL_SOURCES)[number];

/**
 * Per-day aggregates of the user's meals, bucketed by the device's current
 * timezone. Only days with at least one meal appear.
 */
export interface DayTotals {
  date: LocalDate;
  mealCount: number;
  calories: number;
  /** Current protein, after any portion edits. Drives the ring and the recap. */
  proteinG: number;
  /**
   * Protein that counts toward celebrations and milestones: for each meal, the
   * lower of its protein now and its protein when it was logged. Editing a
   * portion up never adds reward protein; editing down or deleting removes it.
   */
  rewardProteinG: number;
  /** Swap meals logged that day that count as "swap made". */
  swapsMade: number;
  /** Minutes after local midnight of the day's first logged meal. */
  firstLogMinutes: number | null;
}
