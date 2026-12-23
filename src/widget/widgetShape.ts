// Stage 37: what the home screen widget is sent. Its layout runs on its own in
// the phone's widget host, where it can't import anything, so the app sends
// every word, color and size it shows as props. Relative imports only: this
// file is also bundled into the widget's first look when the app is built
// (todayInitial.ts), where @ paths don't resolve.

import { widgetCopy } from '../copy/widgetCopy.ts';
import { colorMap } from '../theme/perLook.ts';
import { color, fontSize, opacity, palette, radius, readable, size, spacing, withOpacity } from '../theme/tokens.ts';

export const WIDGET_NAME = 'NetToday';

/** What the widget shows from one moment on. */
export interface WidgetFace {
  /** Shows from this time (ms) until the next face's. The first is 0. */
  from: number;
  /** The ring, 0 to 1. */
  fill: number;
  /** In the ring: "62g". */
  big: string;
  /** Under it: "of 112g". */
  of: string;
  /** The wide widget's ring: "55%". */
  percent: string;
  /** The line under the ring: the next stop, grams to go, or the win. */
  line: string;
  /** The lock screen's one line. */
  inline: string;
  hit: boolean;
  /** The flame's number, and its words on the wide widget. */
  streak: string;
  streakWords: string;
  /** The flame is lit once today has a meal. */
  lit: boolean;
}

export const widgetLook = colorMap(() => ({
  /** Diagonal background, top-left to bottom-right: marble, and champagne once the target is hit. */
  background: [palette.white, palette.marbleDeep],
  backgroundHit: [palette.champagne, palette.marble],
  ring: [palette.amber, palette.goldBright],
  track: color.ringTrack,
  glow: color.proteinSoft,
  glowHit: withOpacity(palette.goldBright, opacity.soft),
  text: color.text,
  muted: color.textQuiet,
  /** The deep golds: these are words and icons on marble. */
  gold: readable(color.gold),
  protein: readable(color.protein),
  flameOff: color.flameUnlit,
  log: color.primary,
  onLog: color.onPrimary,
  chip: color.surfaceHigh,
  /** Lock screen widgets draw on the wallpaper. */
  clear: withOpacity(palette.marble, opacity.none),
  ringSmall: size.widgetRingSmall,
  ringMedium: size.widgetRingMedium,
  ringAndroid: size.widgetRingAndroid,
  gauge: size.widgetGauge,
  glowScale: size.widgetGlow,
  glowBlur: size.widgetGlowBlur,
  shrink: size.widgetTextShrink,
  icon: size.widgetIcon,
  gapXs: spacing.xxs,
  gap: spacing.xs,
  gapMd: spacing.sm,
  gapLg: spacing.lg,
  pad: spacing.md,
  padChip: spacing.sm,
  corner: radius.lg,
  fontBig: fontSize.title,
  fontHuge: fontSize.headline,
  fontLine: fontSize.caption,
  fontSmall: fontSize.caption,
  fontMid: fontSize.bodyLarge,
} as const));

export type WidgetLook = typeof widgetLook;

export interface WidgetProps {
  faces: WidgetFace[];
  look: WidgetLook;
  words: { title: string; log: string; say: string };
  /** Where a tap goes: the whole widget, and the wide widget's two buttons. */
  links: { open: string; log: string; say: string };
}

type WidgetWords = typeof widgetCopy;

/** The wide widget's words, in the app's language (the first look is English). */
const wordsFrom = (w: WidgetWords) => ({ title: w.title, log: w.log, say: w.say });

/** Deep links (the app's scheme is netai). */
export const WIDGET_LINKS = { open: 'netai://home', log: 'netai://log', say: 'netai://say' } as const;
const START_LINKS = { open: 'netai://', log: 'netai://', say: 'netai://' } as const;

/** Before sign in (and the first look before the app has run): open the app to start. */
export function widgetStart(w: WidgetWords = widgetCopy): WidgetProps {
  return {
    faces: [
      {
        from: 0,
        fill: 0,
        big: w.grams(0),
        of: w.signedOut.of,
        percent: w.percent(0),
        line: w.signedOut.line,
        inline: w.signedOut.line,
        hit: false,
        streak: String(0),
        streakWords: w.noStreak,
        lit: false,
      },
    ],
    // A plain copy: what's sent keeps the colors it was made with.
    look: { ...widgetLook },
    words: wordsFrom(w),
    links: START_LINKS,
  };
}

export function widgetSignedIn(faces: WidgetFace[], w: WidgetWords = widgetCopy): WidgetProps {
  return { faces, look: { ...widgetLook }, words: wordsFrom(w), links: WIDGET_LINKS };
}

/** The face showing at a time (the layouts repeat this, since they can't import it). */
export function faceAt(props: WidgetProps, atMs: number): WidgetFace {
  let face = props.faces[0];
  for (let i = 0; i < props.faces.length; i += 1) if (props.faces[i].from <= atMs) face = props.faces[i];
  return face;
}
