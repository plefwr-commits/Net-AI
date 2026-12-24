// Stage 43 on Home: fiber, the second star, sits next to protein as a pill with
// its own bar, beside this week's plant count. Both open the plant garden. In
// the feed, a card shows the week's garden in small (30 plots, planted ones in
// bloom) with one easy plant to try next.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { type EasyAdd, FULL_BLOOM, type Garden, plantByKey } from '@core/plants.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { Flower } from './Flower.tsx';

function openGarden(from: 'pill' | 'card') {
  playHaptic('select');
  router.push({ pathname: '/garden', params: { from } });
}

/** Fiber and plants, side by side under the protein line. */
/** Stage 45: with numbers off, only the plants pill shows (no grams). */
export function GardenStrip({ fiberToday, fiberTarget, plants, numbersOff = false }: { fiberToday: number; fiberTarget: number; plants: number; numbersOff?: boolean }) {
  const grams = Math.round(fiberToday);
  const hit = grams >= fiberTarget;
  const fill = Math.max(0, Math.min(1, fiberToday / fiberTarget));
  return (
    <View style={styles.strip}>
      {numbersOff ? null : (
        <Pressable
          testID="fiber-pill"
          accessibilityRole="button"
          accessibilityLabel={copy.garden.fiberLabel(grams, fiberTarget)}
          accessibilityHint={copy.garden.open}
          onPress={() => openGarden('pill')}
          style={({ pressed }) => [styles.pill, styles.fiberPill, hit ? styles.pillHit : null, pressed ? styles.pressed : null]}
        >
          <View style={styles.pillTop}>
            <Icon name="leaf" tint={color.fiber} small />
            <AppText variant="caption" weight="semibold" tone="fiber">
              {copy.garden.fiberPill}
            </AppText>
            <RollingNumber
              testID="fiber-grams"
              value={grams}
              format={(n) => (hit ? copy.garden.fiberHit(n) : copy.garden.fiberOf(n, fiberTarget))}
              variant="caption"
              weight="semibold"
            />
          </View>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${Math.round(fill * 100)}%` }]} />
          </View>
        </Pressable>
      )}
      <Pressable
        testID="plants-pill"
        accessibilityRole="button"
        accessibilityLabel={copy.garden.plantsLabel(plants)}
        accessibilityHint={copy.garden.open}
        onPress={() => openGarden('pill')}
        style={({ pressed }) => [styles.pill, styles.plantsPill, pressed ? styles.pressed : null]}
      >
        <Icon name="flower" tint={color.plantVeg} small />
        <View>
          <RollingNumber testID="plants-count" value={plants} variant="bodyLarge" weight="semibold" tone="energy" />
          <AppText variant="caption" weight="semibold" tone="secondary">
            {copy.garden.plantsCount(plants)}
          </AppText>
        </View>
      </Pressable>
    </View>
  );
}

/** The week's garden, in small: 30 plots, each planted one in bloom. */
export function GardenCard({ garden, next }: { garden: Garden; next: EasyAdd | null }) {
  const plots = Math.max(FULL_BLOOM, garden.count);
  return (
    <Pressable testID="garden-card" accessibilityRole="button" accessibilityHint={copy.garden.open} onPress={() => openGarden('card')}>
      <Card raised={garden.stage >= FULL_BLOOM}>
        <View style={styles.cardHead}>
          <AppText variant="bodyLarge" weight="semibold">
            {copy.garden.cardTitle}
          </AppText>
          <AppText variant="small" weight="semibold" tone="energy" testID="garden-card-count">
            {copy.garden.count(garden.count)}
          </AppText>
        </View>
        <View style={styles.mini} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: plots }, (_, i) => {
            const flower = garden.flowers[i];
            return (
              <View key={i} style={styles.miniPlot}>
                {flower ? (
                  <Flower group={flower.plant.group} size={size.gardenMiniPlot} petal={size.gardenMiniPetal} center={size.gardenMiniPetal / 2} stem={size.gardenStem / 2} />
                ) : (
                  <View style={styles.miniSoil} />
                )}
              </View>
            );
          })}
        </View>
        <AppText tone="secondary" testID="garden-card-line">
          {copy.garden.cardLine(garden.count)}
        </AppText>
        {next && garden.count < FULL_BLOOM ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="garden-card-next">
            {copy.garden.tryNext(plantByKey(next.key)?.name ?? next.shop, next.idea)}
          </AppText>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = sheet(() => ({
  strip: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  pill: {
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    minHeight: size.touchMin,
  },
  fiberPill: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  pillHit: { backgroundColor: color.surfaceRaised, borderColor: color.borderStrong },
  plantsPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderColor: color.border },
  pressed: { backgroundColor: color.surfaceRaised, transform: [{ scale: size.pressScale }] },
  pillTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  track: { height: size.fiberBar, borderRadius: radius.pill, backgroundColor: color.fiberTrack, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: color.fiber },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  mini: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  miniPlot: { width: size.gardenMiniPlot, height: size.gardenMiniPlot, alignItems: 'center', justifyContent: 'center' },
  miniSoil: { width: size.gardenMiniPetal, height: size.gardenMiniPetal, borderRadius: radius.pill, backgroundColor: color.soil, borderWidth: size.borderWidth, borderColor: color.soilEdge },
}));
