// The square an icon sits in at the start of a row: one quiet marble tile for every
// row in the app, so a list reads as a list and not as a box of stickers.
// The glyph is the text color; the accent is kept for the one row that's new
// or waiting, and protein's amber for the rows about protein.

import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, readable, size, tileFor } from '@/theme/tokens.ts';

import type { IconName } from './Icon.tsx';

export type IconTileTone = 'default' | 'accent' | 'protein';

const GLYPH: Record<IconTileTone, string> = colorMap(() => ({ default: color.text, accent: color.accent, protein: color.protein }));
const TILE: Record<Exclude<IconTileTone, 'default'>, string> = colorMap(() => ({ accent: color.accentFaint, protein: color.ringTrack }));

export function IconTile({ name, tone = 'default' }: { name: IconName; tone?: IconTileTone }) {
  return (
    <View style={[styles.tile, { backgroundColor: tone === 'default' ? tileFor(name) : TILE[tone] }]}>
      <Ionicons name={name} size={size.iconRow} color={readable(GLYPH[tone])} />
    </View>
  );
}

const styles = sheet(() => ({
  tile: { width: size.iconTile, height: size.iconTile, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: size.hairline, borderColor: color.border },
}));
