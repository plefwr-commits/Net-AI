// Stage 49: what 20 g of protein costs, as a chip. A smart buy glows gold
// with a spark, good value is a quieter gold, and the rest is a plain price (never
// a warning: a pricier food is still a fine food). A smart buy can also get a
// gold stamp.

import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import type { ValueTier } from '@core/proteinValue.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const LOOK: Record<ValueTier, { fill: string; tint: string; tone: 'gold' | 'accent' | 'muted' }> = colorMap(() => ({
  great: { fill: color.valueGreatSoft, tint: color.valueGreat, tone: 'gold' },
  good: { fill: color.valueGoodSoft, tint: color.valueGood, tone: 'accent' },
  fair: { fill: color.valueFairSoft, tint: color.valueFair, tone: 'muted' },
}));

export function ValueChip({ per20g, tier, short = false, testID }: { per20g: number; tier: ValueTier; short?: boolean; testID?: string }) {
  const look = LOOK[tier];
  return (
    <View
      style={[styles.chip, { backgroundColor: look.fill }]}
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={copy.value.chipLabel(per20g, tier)}
    >
      <Icon name={tier === 'great' ? 'sparkles' : 'pricetag'} tint={look.tint} small />
      <AppText variant="caption" weight="semibold" tone={look.tone}>
        {short ? copy.value.chipShort(per20g) : copy.value.chip(per20g)}
      </AppText>
    </View>
  );
}

/** A smart buy's stamp, tilted like it was pressed on. */
export function SmartBuyStamp({ testID }: { testID?: string }) {
  return (
    <LinearGradient colors={gradient.smartBuy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stamp} testID={testID}>
      <Icon name="sparkles" tint={color.onPrimary} small />
      <AppText variant="caption" weight="semibold" tone="onPrimary">
        {copy.value.smartBuy}
      </AppText>
    </LinearGradient>
  );
}

const styles = sheet(() => ({
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    transform: [{ rotate: `-${size.valueRibbonTilt}deg` }],
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
}));
