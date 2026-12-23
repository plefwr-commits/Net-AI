// The badge collection: every badge, earned or not, three to a row. An earned
// badge shows its tier's color; the next tier shows as a bar ("12 of 30").

import { View } from 'react-native';

import type { Badge, BadgeKey } from '@core/badges.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const ICON: Record<BadgeKey, IconName> = {
  logger: 'calendar',
  meals: 'restaurant',
  protein: 'barbell',
  peak: 'trending-up',
  swapper: 'swap-horizontal',
  streak: 'flame',
  early: 'sunny',
  mover: 'flash',
  comeback: 'arrow-redo',
};

export function BadgeGrid({ badges }: { badges: readonly Badge[] }) {
  return (
    <View style={styles.grid} testID="badge-grid">
      {badges.map((b) => {
        const name = copy.badges.names[b.key];
        const tint = b.tier > 0 ? gradient.badgeTiers[b.tier - 1] : color.surfaceRaised;
        const tierName = b.tier > 0 ? copy.badges.tiers[b.tier - 1] : copy.badges.notYet;
        const detail = b.next === null ? copy.badges.top : `${copy.badges.about[b.key](b.next)}: ${copy.badges.progress(b.value, b.next)}`;
        return (
          <View key={b.key} style={styles.cell} accessible accessibilityLabel={copy.badges.label(name, tierName, detail)} testID={`badge-${b.key}`}>
            <View style={[styles.medal, { backgroundColor: tint, borderColor: b.tier > 0 ? tint : color.border }]}>
              <Icon name={ICON[b.key]} tint={b.tier > 0 ? color.onPrimary : color.textMuted} />
            </View>
            <AppText variant="caption" weight="semibold" align="center" numberOfLines={2} style={styles.name}>
              {name}
            </AppText>
            <AppText variant="caption" weight="semibold" tone={b.tier > 0 ? 'gold' : 'muted'} align="center">
              {tierName}
            </AppText>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${Math.round(b.progress * 100)}%`, backgroundColor: b.next === null ? color.gold : color.accent }]} />
            </View>
            <AppText variant="caption" tone="secondary" align="center" numberOfLines={1}>
              {b.next === null ? copy.badges.top : copy.badges.progress(b.value, b.next)}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.lg },
  cell: { width: '31%', alignItems: 'center', gap: spacing.xxs },
  // A name on two lines keeps its neighbors' tiers level with its own.
  name: { flexGrow: 1 },
  medal: { width: size.levelBadge, height: size.levelBadge, borderRadius: radius.pill, borderWidth: size.borderWidth, alignItems: 'center', justifyContent: 'center' },
  track: { alignSelf: 'stretch', height: size.pageDot / 2, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill },
}));
