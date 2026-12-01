// How Home shows the day (Stage 5): the two rings or the liquid orb, in one of
// the color themes from tokens.ts.

import { type ThemeName, themes } from './tokens.ts';

export const HOME_STYLES = ['rings', 'orb'] as const;
export type HomeStyle = (typeof HOME_STYLES)[number];
export const DEFAULT_HOME_STYLE: HomeStyle = 'rings';

export const THEME_NAMES = Object.keys(themes) as ThemeName[];
export const DEFAULT_THEME: ThemeName = 'lime';

/** Looks earned by leveling up (Stage 6); every other theme is open from the start. */
export const THEME_UNLOCK_LEVEL: Partial<Record<ThemeName, number>> = { aurora: 4, electric: 7 };

export function isThemeUnlocked(theme: ThemeName, level: number): boolean {
  return level >= (THEME_UNLOCK_LEVEL[theme] ?? 1);
}

export function isHomeStyle(value: unknown): value is HomeStyle {
  return typeof value === 'string' && (HOME_STYLES as readonly string[]).includes(value);
}

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && value in themes;
}
