// What the photo scan remembers: each dish they fixed, how it comes up now, and
// a way to forget it. Hidden until there is one.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { sameDish, type ScanFix, SIZE_NAMES } from '@core/scanFixes.ts';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FoodTile } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { forgetScanFix, useScanFixes } from '@/log/scanFixes.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, size, spacing } from '@/theme/tokens.ts';

const FIRST = 4;

const nameOf = (fix: ScanFix) => (fix.kind === 'food' ? fix.name : fix.seen);
const lineOf = (fix: ScanFix) => (fix.kind === 'size' ? copy.scan.versusScan[SIZE_NAMES[fix.size]] : sameDish(fix.seen, fix.name) ? copy.scan.yourNumbers : copy.scan.scannedAs(fix.seen));

export function PhotoFixes() {
  const { fixes } = useScanFixes();
  const [all, setAll] = useState(false);
  if (fixes.length === 0) return null;
  const shown = all ? fixes : fixes.slice(0, FIRST);
  return (
    <Card testID="photo-fixes" style={styles.card}>
      <View style={styles.head}>
        <AppText variant="bodyLarge" weight="semibold">
          {copy.scan.listTitle}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.scan.listLine}
        </AppText>
      </View>
      {shown.map((fix, i) => (
        <View key={fix.seen} style={styles.row} testID={`photo-fix-${i}`}>
          <FoodTile name={foodArtFor(nameOf(fix))} />
          <View style={styles.words}>
            <AppText weight="semibold">{nameOf(fix)}</AppText>
            <AppText variant="small" tone="secondary">
              {lineOf(fix)}
            </AppText>
          </View>
          <Pressable
            testID={`photo-fix-forget-${i}`}
            accessibilityRole="button"
            accessibilityLabel={copy.scan.forget(nameOf(fix))}
            hitSlop={size.hitSlop}
            onPress={() => forgetScanFix(fix.seen)}
            style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
          >
            <Icon name="close" tint={color.textMuted} />
          </Pressable>
        </View>
      ))}
      {fixes.length > shown.length ? <TextLink inline testID="photo-fixes-all" label={copy.scan.showAll(fixes.length)} onPress={() => setAll(true)} /> : null}
    </Card>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.md },
  head: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.xxs },
}));
