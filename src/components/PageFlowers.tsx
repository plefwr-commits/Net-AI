// The blush look's flowers: a gold-line peony in the corner of a page, and two
// beside Home's rings. Only decoration: they sit behind everything, never under
// words, and a screen reader never hears about them. The white marble look has none.

import { memo } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { CORNER_SPRAY, LEFT_SPRAY, RIGHT_SPRAY, type Spray } from '@/art/flowers.ts';
import { sheet } from '@/theme/sheet.ts';
import { gutter, type Look, lookTokens, opacity, size, spacing, wornLook } from '@/theme/tokens.ts';

import { barRoom } from './TopBar.tsx';

/** One spray, `width` wide. `whole` lets it run past its box, so only the edge of the phone cuts it. */
export const SprayArt = memo(function SprayArt({ spray, width, look = wornLook(), whole = false }: { spray: Spray; width: number; look?: Look; whole?: boolean }) {
  const { flower } = lookTokens(look);
  return (
    <Svg width={width} height={(width * spray.height) / spray.width} viewBox={`0 0 ${spray.width} ${spray.height}`} style={whole ? styles.whole : null}>
      {spray.leaves.map((l, i) => (
        <Path key={`leaf-${i}`} d={l.leaf} fill={flower.leaf} stroke={flower.line} strokeWidth={flower.lineWidth} strokeLinejoin="round" />
      ))}
      {spray.leaves.map((l, i) => (
        <Path key={`veins-${i}`} d={l.veins} fill="none" stroke={flower.line} strokeWidth={flower.veinWidth} strokeLinecap="round" />
      ))}
      {spray.bloom.map((p, i) => (
        <Path key={i} d={p.d} fill={flower[p.paint]} stroke={flower.line} strokeWidth={flower.lineWidth} strokeLinejoin="round" />
      ))}
    </Svg>
  );
});

const QUIET = { pointerEvents: 'none', accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

/** In the page's top right corner. It leaves as the page scrolls, before anything can pass over it. */
export function CornerFlower({ scrolled, besideTitle }: { scrolled: Animated.Value; besideTitle: boolean }) {
  const { top } = useSafeAreaInsets();
  const gone = size.barNameAfter;
  // A little lower under a status bar, and never so low that a leaf reaches the title.
  const title = top + barRoom(top) + size.barButton + spacing.xs + spacing.sm;
  const place = besideTitle ? top / 4 - size.cornerFlowerLift : Math.min(top / 4, title - size.cornerFlowerOver);
  const leaving = {
    opacity: scrolled.interpolate({ inputRange: [0, gone], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' }),
    transform: [{ translateY: scrolled.interpolate({ inputRange: [0, gone], outputRange: [0, -gone], extrapolate: 'clamp' }) }],
  };
  return (
    // The top of the phone cuts it off, so it grows in from the corner.
    <Animated.View {...QUIET} testID="corner-flower" style={[styles.corner, { top: place }, leaving]}>
      <SprayArt spray={CORNER_SPRAY} width={size.cornerFlowerWidth} whole />
    </Animated.View>
  );
}

/** On either side of Home's rings, in the corners a circle leaves free. */
export function BesideRings({ diameter }: { diameter: number }) {
  if (wornLook() !== 'blush') return null;
  return (
    <View {...QUIET} testID="ring-flowers" style={styles.beside}>
      <View style={styles.right}>
        <SprayArt spray={RIGHT_SPRAY} width={size.besideWidth} />
      </View>
      <View style={[styles.left, { top: diameter - size.besideHeight + spacing.lg }]}>
        <SprayArt spray={LEFT_SPRAY} width={size.besideWidth} />
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  whole: { overflow: 'visible' },
  corner: { position: 'absolute', right: 0 },
  // Out past the page's gutter, to the edge of the phone.
  beside: { position: 'absolute', top: 0, bottom: 0, left: -gutter, right: -gutter },
  right: { position: 'absolute', top: -spacing.sm, right: 0 },
  left: { position: 'absolute', left: 0 },
}));
