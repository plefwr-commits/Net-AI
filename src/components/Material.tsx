// The app's three materials (scripts/make-textures.mjs draws them): the white
// marble behind every page, the gold plate on the one main button and the big
// cards, and the grey marble on the quiet ones. Flat color can't look like gold
// or stone, so the big surfaces use these; small things (dots, chips, bars)
// keep the tokens' gradients. Every tone is light enough for dark text on top.

import type { ReactNode } from 'react';
import { Image, StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';

import { color, gradient, opacity, palette, radius, size } from '@/theme/tokens.ts';

export type Material = 'gold' | 'stone' | 'marble';

// Bundled assets load with require().
const TEXTURE: Record<Material, number> = {
  marble: require('../../assets/textures/marble.jpg'),
  gold: require('../../assets/textures/gold.jpg'),
  stone: require('../../assets/textures/stone.jpg'),
};

const GREY: ReadonlySet<string> = new Set([palette.stone, palette.stoneLight, palette.pearl]);
const WHITE: ReadonlySet<string> = new Set(gradient.card);

/** The material that a gradient stands for: grey marble, white marble, or gold for everything else. */
export function materialFor(colors: readonly string[]): Material {
  const first = colors[0] ?? '';
  if (GREY.has(first)) return 'stone';
  return WHITE.has(first) ? 'marble' : 'gold';
}

/** Which part of the texture shows, so neighbors on a page are never the same cut. */
const CUTS = [
  { left: '0%', top: '0%' },
  { left: '-60%', top: '-45%' },
  { left: '-20%', top: '-80%' },
  { left: '-90%', top: '-10%' },
  { left: '-75%', top: '-95%' },
  { left: '-5%', top: '-50%' },
] as const;

/** Fills its parent with a material. The parent clips it to its own corners. */
export function Plate({ material = 'gold', cut, dim = false }: { material?: Material; cut?: number; dim?: boolean }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, dim ? styles.dim : null]} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      <Image source={TEXTURE[material]} resizeMode="cover" style={cut === undefined ? styles.whole : [styles.piece, CUTS[cut % CUTS.length]]} />
    </View>
  );
}

/** The marble page: it stays still while the content scrolls over it. */
export function Marble() {
  return <Plate material="marble" />;
}

/** The thin rim that makes a gold button read as a piece of metal. */
export function PlateRim() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rim]} />;
}

export interface PlateViewProps {
  /** The feature's gradient: it picks the material (see materialFor). */
  colors: readonly string[];
  cut?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
}

/** A big card made of gold or marble. */
export function PlateView({ colors, cut, style, children, testID }: PlateViewProps) {
  return (
    <View testID={testID} style={[style, styles.clip]}>
      <Plate material={materialFor(colors)} cut={cut} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  dim: { opacity: opacity.pressed },
  whole: { width: '100%', height: '100%' },
  piece: { position: 'absolute', width: '200%', height: '200%' },
  rim: { borderRadius: radius.pill, borderWidth: size.hairline, borderColor: color.plateRim },
});
