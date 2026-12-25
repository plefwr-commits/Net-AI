// Stage 43: the plant garden. This week's plants grow as flowers in 30 plots
// (more plants keep growing bonus flowers), the counts by group, today's fiber
// and where it came from, easy plants to add (straight onto the shopping list),
// and the last few weeks. Flowers grow in with a wave and sway gently; with
// Reduce Motion on, the garden is simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { dayNumber, isoWeekday, toAppDay } from '@core/days.ts';
import { easyAddsFor, FULL_BLOOM, GARDEN_STAGES, type GardenFlower, PLANT_GROUPS, plantByKey, plantsAvoided } from '@core/plants.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { addToShoppingList, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { isExpecting, useFeelGood } from '@/feelGood/feelGood.ts';
import { gardenNow } from '@/garden/garden.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { Flower, GROUP_COLOR } from './Flower.tsx';

const MINUTE_MS = 60_000;

function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return copy.time.shortDate(m, d);
}

/** One plot: soil, and a flower that grows in (once) and sways with the rest. */
function Plot({ flower, index, sway, selected, onPress }: { flower: GardenFlower | undefined; index: number; sway: Animated.Value | null; selected: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(reduceMotion || !flower ? 1 : 0));
  useEffect(() => {
    if (reduceMotion || !flower) return;
    const anim = Animated.spring(grow, { toValue: 1, delay: index * duration.gardenStagger, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [flower, grow, index, reduceMotion]);

  if (!flower) {
    return (
      <View style={styles.plot} accessibilityLabel={copy.garden.emptyPlot}>
        <View style={styles.soil} />
      </View>
    );
  }
  const rotate = sway
    ? sway.interpolate({ inputRange: [0, 1], outputRange: [`${index % 2 === 0 ? -size.gardenSwayDeg : size.gardenSwayDeg}deg`, `${index % 2 === 0 ? size.gardenSwayDeg : -size.gardenSwayDeg}deg`] })
    : '0deg';
  return (
    <Pressable
      testID={`garden-flower-${flower.plant.key}`}
      accessibilityRole="button"
      accessibilityLabel={copy.garden.flowerLabel(flower.plant.name)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.plot, selected ? [styles.plotSelected, { borderColor: GROUP_COLOR[flower.plant.group] }] : null]}
    >
      <View style={styles.soil} />
      <Animated.View style={[styles.flower, { transform: [{ scale: grow }, { rotate }] }]}>
        <Flower group={flower.plant.group} size={size.gardenPlot} petal={size.gardenPetal} center={size.gardenCenter} stem={size.gardenStem} />
      </Animated.View>
    </Pressable>
  );
}

export function GardenScreen() {
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const reduceMotion = useReduceMotion();
  const shopping = useShoppingList();
  const { topics } = useFeelGood();
  const [picked, setPicked] = useState<string | null>(null);
  const [sway] = useState(() => (reduceMotion ? null : new Animated.Value(0)));

  useEffect(() => {
    track('garden_opened');
  }, []);
  useEffect(() => {
    if (!sway) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: duration.gardenSway, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: 0, duration: duration.gardenSway, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sway]);

  if (!profile) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen />;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const today = toAppDay(nowMs, timeZone).date;
  const now = gardenNow({
    meals: [...merged.meals.values()],
    timeZone,
    today,
    maintainCalories: state.targets.maintainCalories,
    pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
  });
  const { garden } = now;
  // A week with nothing in it isn't shown, and only one week is the best one (the newest, when some tie).
  const past = now.pastWeeks.filter((w) => w.count > 0);
  const bestPast = garden.count === now.best ? null : (past.find((w) => w.count === now.best) ?? null);
  const plots = Math.max(FULL_BLOOM, garden.count);
  const stageIndex = garden.stage === 0 ? 0 : GARDEN_STAGES.indexOf(garden.stage as (typeof GARDEN_STAGES)[number]) + 1;
  const pickedFlower = garden.flowers.find((f) => f.plant.key === picked) ?? null;
  const adds = easyAddsFor(garden, plantsAvoided(profile.avoid, isExpecting(profile, topics)), dayNumber(today));
  const onList = new Set(shopping.map((i) => i.text.toLowerCase()));
  const fiberGrams = Math.round(now.fiberToday);
  const fiberFill = Math.max(0, Math.min(1, now.fiberToday / now.fiberTarget));
  const bloomFill = Math.min(1, garden.count / FULL_BLOOM);

  return (
    <Screen
      back={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      leaveID="garden-back"
      pageName={copy.garden.title}
    >
      <PlateView colors={gradient.garden} style={styles.hero}>
        <AppText variant="small" weight="semibold" tone="onPrimary">
          {copy.garden.kicker}
        </AppText>
        <AppText variant="headline" weight="bold" tone="onPrimary" accessibilityRole="header" testID="garden-title">
          {copy.garden.title}
        </AppText>
        <View style={styles.heroRow}>
          <RollingNumber testID="garden-count" value={garden.count} variant="display" weight="bold" tone="onPrimary" />
          <View style={styles.heroText}>
            <AppText variant="bodyLarge" weight="semibold" tone="onPrimary">
              {copy.garden.unit(garden.count)}
            </AppText>
            <View style={styles.stageChip} testID="garden-stage">
              <AppText variant="caption" weight="semibold">
                {copy.garden.stages[stageIndex]}
              </AppText>
            </View>
          </View>
        </View>
        <View style={styles.bloomTrack} accessibilityLabel={copy.garden.stageLine(garden.count)}>
          <View style={[styles.bloomFill, { width: `${Math.round(bloomFill * 100)}%` }]} />
          {GARDEN_STAGES.map((s) => (
            <View key={s} style={[styles.tick, { left: `${Math.round((s / FULL_BLOOM) * 100)}%` }, garden.count >= s ? styles.tickLit : null]} />
          ))}
        </View>
        <AppText variant="small" weight="semibold" tone="onPrimary" testID="garden-stage-line">
          {copy.garden.stageLine(garden.count)}
        </AppText>
      </PlateView>

      <View style={styles.bed} testID="garden-bed">
        {Array.from({ length: plots }, (_, i) => {
          const flower = garden.flowers[i];
          return (
            <Plot
              key={flower ? flower.plant.key : `empty-${i}`}
              flower={flower}
              index={i}
              sway={sway}
              selected={!!flower && flower.plant.key === picked}
              onPress={() => {
                if (!flower) return;
                playHaptic('select');
                setPicked(flower.plant.key === picked ? null : flower.plant.key);
              }}
            />
          );
        })}
      </View>

      {pickedFlower ? (
        <FadeIn>
          <Card testID="garden-detail">
            <View style={styles.detailHead}>
              <View style={[styles.dot, { backgroundColor: GROUP_COLOR[pickedFlower.plant.group] }]} />
              <AppText variant="bodyLarge" weight="semibold">
                {pickedFlower.plant.name}
              </AppText>
              <AppText variant="small" weight="semibold" tone="secondary">
                {copy.garden.groups[pickedFlower.plant.group]}
              </AppText>
            </View>
            <AppText>{copy.garden.firstHad(copy.weekdays[isoWeekday(pickedFlower.firstDate) - 1], pickedFlower.firstFood)}</AppText>
            <AppText variant="small" tone="secondary">
              {copy.garden.timesHad(pickedFlower.times)}
            </AppText>
            <TextLink inline testID="garden-detail-close" label={copy.garden.close} onPress={() => setPicked(null)} />
          </Card>
        </FadeIn>
      ) : null}

      <View style={styles.groups}>
        {PLANT_GROUPS.map((g) => (
          <View
            key={g}
            style={[styles.groupChip, garden.byGroup[g] > 0 ? { borderColor: GROUP_COLOR[g] } : null]}
            testID={`garden-group-${g}`}
            accessible
            accessibilityLabel={copy.garden.groupCount(copy.garden.groups[g], garden.byGroup[g])}
          >
            <View style={[styles.dot, { backgroundColor: GROUP_COLOR[g] }]} />
            <AppText variant="caption" weight="semibold">
              {copy.garden.groups[g]}
            </AppText>
            <AppText variant="caption" weight="semibold" tone={garden.byGroup[g] > 0 ? 'default' : 'muted'}>
              {String(garden.byGroup[g])}
            </AppText>
          </View>
        ))}
      </View>

      <Section title={copy.garden.fiberTitle}>
      <Card testID="garden-fiber" raised={fiberGrams >= now.fiberTarget}>
        <View style={styles.fiberHead}>
          <Icon name="leaf" tint={color.fiber} />
          <AppText variant="title" weight="bold" tone="fiber" testID="garden-fiber-line">
            {copy.garden.fiberLine(fiberGrams, now.fiberTarget)}
          </AppText>
        </View>
        <View style={styles.fiberTrack}>
          <LinearGradient colors={gradient.fiber} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fiberBar, { width: `${Math.round(fiberFill * 100)}%` }]} />
        </View>
        {now.fiberMeals.length > 0 ? (
          <View style={styles.list}>
            <AppText variant="caption" weight="semibold" tone="secondary">
              {copy.garden.fiberFrom}
            </AppText>
            {now.fiberMeals.slice(0, 5).map((m) => (
              <View key={m.id} style={styles.fiberRow}>
                <AppText style={styles.flex} numberOfLines={2}>
                  {m.foodName}
                </AppText>
                <AppText weight="semibold" tone="fiber">
                  {copy.garden.fiberGrams(m.fiberG)}
                </AppText>
              </View>
            ))}
          </View>
        ) : (
          <AppText variant="small" tone="secondary">
            {copy.garden.fiberNone}
          </AppText>
        )}
      </Card>
      </Section>

      {adds.length > 0 ? (
        <Section title={copy.garden.addsTitle} line={copy.garden.addsBody}>
          {adds.map((a, i) => {
            const plant = plantByKey(a.key);
            const listed = onList.has(a.shop.toLowerCase());
            return (
              <FadeIn key={a.key} delayMs={i * duration.legalStagger}>
                <Card testID={`garden-add-${a.key}`} style={styles.add}>
                  {plant ? <Flower group={plant.group} size={size.gardenPlot} petal={size.gardenPetal} center={size.gardenCenter} stem={size.gardenStem} /> : null}
                  <View style={styles.flex}>
                    <AppText weight="semibold">{plant?.name ?? a.shop}</AppText>
                    <AppText variant="small" tone="secondary">
                      {a.idea}
                    </AppText>
                  </View>
                  {listed ? (
                    <View style={styles.listed} accessible accessibilityLabel={copy.garden.onList}>
                      <Icon name="checkmark" tint={color.accent} />
                    </View>
                  ) : (
                    <Pressable
                      testID={`garden-add-${a.key}-list`}
                      accessibilityRole="button"
                      accessibilityLabel={`${copy.garden.addToList}: ${plant?.name ?? a.shop}`}
                      hitSlop={size.hitSlop}
                      onPress={() => {
                        playHaptic('select');
                        void addToShoppingList([a.shop], null, 'garden');
                      }}
                      style={({ pressed }) => [styles.addButton, { opacity: pressed ? opacity.pressed : opacity.full }]}
                    >
                      <Icon name="add" tint={color.accent} />
                    </Pressable>
                  )}
                </Card>
              </FadeIn>
            );
          })}
        </Section>
      ) : null}

      {past.length > 0 ? (
        <Section title={copy.garden.pastTitle}>
          <Card testID="garden-past">
            {past.map((w) => (
              <View key={w.weekStart} style={styles.pastRow}>
                <AppText variant="small" style={styles.pastLabel}>
                  {copy.garden.weekOf(shortDate(w.weekStart))}
                </AppText>
                <View style={styles.pastTrack}>
                  <View style={[styles.pastFill, { width: `${Math.round(Math.min(1, w.count / FULL_BLOOM) * 100)}%` }]} />
                </View>
                <AppText variant="small" weight="semibold">
                  {String(w.count)}
                </AppText>
                {w === bestPast ? (
                  <AppText variant="caption" weight="semibold" tone="gold">
                    {copy.garden.bestBadge}
                  </AppText>
                ) : null}
              </View>
            ))}
            {bestPast ? null : (
              <AppText variant="small" weight="semibold" tone="secondary">
                {copy.garden.best(now.best)}
              </AppText>
            )}
          </Card>
        </Section>
      ) : null}

      <Card>
        <AppText weight="semibold">{copy.garden.whyTitle}</AppText>
        <AppText variant="small" tone="secondary">
          {copy.garden.why}
        </AppText>
        <AppText weight="semibold">{copy.garden.howTitle}</AppText>
        <AppText variant="small" tone="secondary">
          {copy.garden.how}
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  hero: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm, overflow: 'hidden' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroText: { gap: spacing.xs },
  stageChip: { alignSelf: 'flex-start', borderRadius: radius.pill, backgroundColor: color.onPrimarySoft, paddingHorizontal: spacing.md, paddingVertical: spacing.xxs },
  bloomTrack: { height: size.fiberBar, borderRadius: radius.pill, backgroundColor: color.onPrimarySoft, overflow: 'visible', justifyContent: 'center' },
  bloomFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.onPrimary },
  tick: { position: 'absolute', width: size.gardenDot, height: size.gardenDot, marginLeft: -size.gardenDot / 2, borderRadius: radius.pill, backgroundColor: color.onPrimarySoft, borderWidth: size.borderWidth, borderColor: color.onPrimary },
  tickLit: { backgroundColor: color.gold },
  bed: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.glass,
  },
  // Six to a row: thirty plots make five full rows on every phone.
  plot: { width: '15%', height: size.gardenPlot, alignItems: 'center', justifyContent: 'flex-end', borderRadius: radius.sm, borderWidth: size.borderWidth, borderColor: 'transparent' },
  plotSelected: { backgroundColor: color.surfaceRaised },
  soil: { position: 'absolute', bottom: spacing.xxs, width: size.gardenPetal * 2, height: size.gardenPetal / 2, borderRadius: radius.pill, backgroundColor: color.soil, borderWidth: size.borderWidth, borderColor: color.soilEdge },
  flower: { position: 'absolute', bottom: spacing.xs },
  detailHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  dot: { width: size.gardenDot, height: size.gardenDot, borderRadius: radius.pill },
  groups: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  groupChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.glass,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  fiberHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  fiberTrack: { height: size.fiberBar, borderRadius: radius.pill, backgroundColor: color.fiberTrack, overflow: 'hidden' },
  fiberBar: { height: '100%', borderRadius: radius.pill },
  list: { gap: spacing.xs },
  fiberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  add: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  addButton: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listed: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, backgroundColor: color.accentFaint, alignItems: 'center', justifyContent: 'center' },
  pastRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pastLabel: { width: size.gardenWeekLabel },
  pastTrack: { flex: 1, height: size.fiberBar, borderRadius: radius.pill, backgroundColor: color.soil, overflow: 'hidden' },
  pastFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.plantVeg },
}));
