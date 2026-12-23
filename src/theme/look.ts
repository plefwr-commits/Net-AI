// How Home shows the day (Stage 5): the two rings or the liquid orb, in one of
// the color themes from tokens.ts.

import { FIRST_LOOK, lookTokens, type ThemeName, themes } from './tokens.ts';

export const HOME_STYLES = ['rings', 'orb'] as const;
export type HomeStyle = (typeof HOME_STYLES)[number];
export const DEFAULT_HOME_STYLE: HomeStyle = 'rings';

/** The same names in the blush look and the white marble one. */
export const THEME_NAMES = Object.keys(lookTokens(FIRST_LOOK).themes) as ThemeName[];
export const DEFAULT_THEME: ThemeName = 'lime';

/** Looks earned by leveling up (Stage 6); every other theme is open from the start. */
export const THEME_UNLOCK_LEVEL: Partial<Record<ThemeName, number>> = { aurora: 4, electric: 7 };

export function isThemeUnlocked(theme: ThemeName, level: number): boolean {
  return level >= (THEME_UNLOCK_LEVEL[theme] ?? 1);
}

/** What leads on Home (Stage 29): protein in the middle (the default), energy in the
 *  middle (the classic Home), or protein only (no calorie numbers on Home). */
export const CALORIE_VIEWS = ['protein_first', 'classic', 'protein_only'] as const;
export type CalorieView = (typeof CALORIE_VIEWS)[number];
export const DEFAULT_CALORIE_VIEW: CalorieView = 'protein_first';

export function isCalorieView(value: unknown): value is CalorieView {
  return typeof value === 'string' && (CALORIE_VIEWS as readonly string[]).includes(value);
}

export function isHomeStyle(value: unknown): value is HomeStyle {
  return typeof value === 'string' && (HOME_STYLES as readonly string[]).includes(value);
}

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && value in themes;
}
