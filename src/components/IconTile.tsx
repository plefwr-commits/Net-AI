// The square an icon sits in at the start of a row: one quiet marble tile for every
// row in the app, so a list reads as a list and not as a box of stickers.
// The glyph is the text color; the accent is kept for the one row that's new
// or waiting, and protein's amber for the rows about protein.

import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { color, radius, readable, size } from '@/theme/tokens.ts';

import type { IconName } from './Icon.tsx';

export type IconTileTone = 'default' | 'accent' | 'protein';

const GLYPH: Record<IconTileTone, string> = { default: color.text, accent: color.accent, protein: color.protein };
const TILE: Record<IconTileTone, string> = { default: color.surfaceRaised, accent: color.accentFaint, protein: color.ringTrack };

export function IconTile({ name, tone = 'default' }: { name: IconName; tone?: IconTileTone }) {
  return (
    <View style={[styles.tile, { backgroundColor: TILE[tone] }]}>
      <Ionicons name={name} size={size.iconRow} color={readable(GLYPH[tone])} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: size.iconTile, height: size.iconTile, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: size.hairline, borderColor: color.border },
});
