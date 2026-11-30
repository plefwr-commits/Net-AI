// THE design tokens. Every color, opacity, size, spacing value and duration in
// the app lives here; components read tokens and never raw values.
//
// Rules this file enforces (see tests/guards/tokens.test.ts):
// - Dark forest green background, cream text, mint accents, amber primary.
// - No grey anywhere and no purple. No red or warning colors at all.
// - Disabled states and placeholder text are cream at 50% opacity.
// - Text is 13px minimum.

/** Base palette. Only this file may contain hex values. */
export const palette = {
  forest950: '#0A2219',
  forest900: '#0F2D21',
  forest800: '#153A2B',
  forest700: '#1D4A37',
  forest600: '#275C45',
  cream: '#F4EEDC',
  mint: '#8EE6BE',
  mintDeep: '#5FCB9C',
  amber: '#F4B23E',
  amberPressed: '#DE9C27',
} as const;

export const opacity = {
  /** Disabled states and placeholder text. */
  muted: 0.5,
  /** Hairline borders and outlines. */
  hairline: 0.35,
  /** Ring and orb tracks. */
  track: 0.16,
  /** Ripples and soft highlights. */
  soft: 0.28,
  /** Backdrop behind full-screen moments. */
  scrim: 0.96,
  pressed: 0.8,
  /** The orb's mint fill, soft enough for cream text to read on top. */
  orbFill: 0.42,
  full: 1,
  none: 0,
} as const;

export function withOpacity(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const color = {
  background: palette.forest900,
  backgroundDeep: palette.forest950,
  surface: palette.forest800,
  surfaceRaised: palette.forest700,
  surfaceHigh: palette.forest600,

  text: palette.cream,
  /** Cream at 50%: disabled states and placeholder text. */
  textMuted: withOpacity(palette.cream, opacity.muted),

  accent: palette.mint,
  accentDeep: palette.mintDeep,
  accentSoft: withOpacity(palette.mint, opacity.soft),
  border: withOpacity(palette.mint, opacity.hairline),

  /** The one amber primary button per screen. */
  primary: palette.amber,
  primaryPressed: palette.amberPressed,
  onPrimary: palette.forest950,
  primaryDisabled: withOpacity(palette.cream, opacity.muted),

  /** The orb is mint at every fill level, including full. It has no other tone. */
  orbFill: palette.mint,
  orbFillSoft: withOpacity(palette.mint, opacity.orbFill),
  orbEdge: palette.mint,
  orbFillDeep: palette.mintDeep,
  orbTrack: withOpacity(palette.mint, opacity.track),
  ringFill: palette.mint,
  ringTrack: withOpacity(palette.mint, opacity.track),
  flameLit: palette.mint,
  flameUnlit: withOpacity(palette.cream, opacity.muted),

  scrim: withOpacity(palette.forest950, opacity.scrim),
  shadow: palette.forest950,
} as const;

export const fontSize = {
  /** The smallest text in the app. */
  caption: 13,
  small: 14,
  body: 16,
  bodyLarge: 18,
  title: 22,
  headline: 28,
  display: 40,
  hero: 56,
} as const;

export const lineHeight = {
  caption: 18,
  small: 20,
  body: 22,
  bodyLarge: 26,
  title: 28,
  headline: 34,
  display: 46,
  hero: 62,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  huge: 64,
} as const;

/** Side gutter for every screen. */
export const gutter = spacing.xl;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const size = {
  orb: 240,
  orbReveal: 260,
  orbRippleScale: 1.12,
  proteinRing: 96,
  proteinRingStroke: 10,
  flame: 28,
  buttonHeight: 56,
  inputHeight: 52,
  touchMin: 44,
  hitSlop: 12,
  iconSm: 16,
  iconMd: 24,
  iconLg: 32,
  borderWidth: 1.5,
  swapCard: 320,
  optionCardMinHeight: 76,
  segmentHeight: 44,
  toggleWidth: 52,
  toggleHeight: 32,
  toggleKnob: 26,
  toggleKnobInset: 3,
  fieldNarrow: 72,
  fieldYear: 96,
  contentMaxWidth: 560,
  proteinWinRing: 200,
  proteinWinRingStroke: 16,
  burstScale: 1.6,
  mealActionWidth: 88,
  /** How far a meal row must be dragged before it opens. */
  swipeOpenThreshold: 48,
  swipeStartSlop: 10,
  sheetMaxWidth: 560,
  cameraHeight: 340,
  scannerHeight: 220,
  recipeCardHeight: 260,
  pageDot: 8,
  /** The Pace Dial: its draggable thumb, the track it runs on, each stop, and Steady's glow. */
  paceThumb: 28,
  paceTrack: 4,
  paceStop: 10,
  paceGlow: 40,
  /** Perspective for the card flip. */
  flipPerspective: 900,
} as const;

/** Milliseconds. */
export const duration = {
  fast: 150,
  normal: 250,
  slow: 450,
  orbFill: 700,
  orbRipple: 650,
  countUp: 600,
  cardFlip: 450,
  cardFlipStagger: 350,
  proteinBurst: 1400,
  swapCounterTick: 500,
  revealFill: 1600,
  /** The reveal waits this long before the orb starts filling. */
  revealDelay: 250,
  swipeSnap: 180,
  /** How often a paging scroll reports its position. */
  scrollThrottle: 32,
  /** The Pace Dial's thumb settling onto a stop. */
  paceSnap: 160,
  /** Stagger between parts that appear in sequence. */
  stagger: 150,
} as const;

/** Semantic haptics; mapped to expo-haptics in one place. */
export const haptic = {
  log: 'impactLight',
  proteinWin: 'notificationSuccess',
  milestone: 'impactMedium',
  swapCounter: 'selection',
  cardFlip: 'selection',
  /** Each Pace Dial position. Fast gets nothing extra. */
  paceTick: 'selection',
} as const;

export const tokens = { palette, opacity, color, fontSize, lineHeight, fontWeight, spacing, gutter, radius, size, duration, haptic };
export default tokens;
