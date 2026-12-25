// The end of Chef mode: the dish comes out under the gold lid. It hops a few times,
// lifts with its glints and the confetti, and only then is it named, with the chef
// rank it grew. With Reduce Motion it's simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { chefRank } from '@core/chef.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { DishPanel } from '@/components/DishPanel.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Lid } from '@/components/Lid.tsx';
import type { ChefRecipe } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useDishPhoto, useMealPhotos } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

/** How often the lid hops before it lifts. */
const HOPS = 3;

/** The bar toward the next rank, growing from where it was. */
function RankBar({ from, to }: { from: number; to: number }) {
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      grow.setValue(1);
      return;
    }
    const up = Animated.timing(grow, { toValue: 1, duration: duration.rankGrow, delay: duration.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    up.start();
    return () => up.stop();
  }, [grow, reduceMotion]);
  const start = to > 0 ? Math.min(1, from / to) : 1;
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.fill, { width: `${Math.round(to * 100)}%`, transform: [{ scaleX: grow.interpolate({ inputRange: [0, 1], outputRange: [start, 1] }) }] }]}>
        <LinearGradient colors={gradient.flame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gold} />
      </Animated.View>
    </View>
  );
}

/** One of the two small buttons under the dish. */
function Tile({ icon, label, spoken, on, onPress, testID }: { icon: IconName; label: string; spoken: string; on?: boolean; onPress: () => void; testID: string }) {
  const toggles = on !== undefined;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={toggles ? 'switch' : 'button'}
      accessibilityLabel={spoken}
      accessibilityState={toggles ? { checked: on } : undefined}
      aria-checked={toggles ? on : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, on ? styles.tileOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={icon} tint={color.accent} />
      <AppText variant="small" weight="semibold" tone="accent" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

export function PlatedDish({ recipe, art, dish, saved, onSave }: { recipe: ChefRecipe; art: FoodArtName; /** How many dishes this makes. */ dish: number; saved: boolean; onSave: () => void }) {
  const reduceMotion = useReduceMotion();
  const photo = useDishPhoto(recipe.name);
  const { keep: keepsPhotos } = useMealPhotos();
  const [covered] = useState(!reduceMotion);
  const [hop, setHop] = useState<number | null>(covered ? 0 : null);
  const out = hop === null;
  const before = chefRank(dish - 1);
  const rank = chefRank(dish);
  const rankUp = before.key !== rank.key;

  useEffect(() => {
    if (hop === null) return;
    const timer = setTimeout(() => {
      const last = hop + 1 >= HOPS;
      if (!last) playHaptic('tick');
      setHop(last ? null : hop + 1);
    }, duration.platedHop);
    return () => clearTimeout(timer);
  }, [hop]);

  const ta_da = useEffectEvent(() => {
    playHaptic('stepDone');
    playSound('quests');
    if (rankUp) playSound('badge');
  });
  useEffect(() => {
    if (out) ta_da();
  }, [out]);

  const snap = () => router.push({ pathname: '/snap', params: { name: recipe.name } });
  return (
    <View style={styles.plated} testID="chef-plated">
      {out ? <Confetti /> : null}
      <View style={styles.dish}>
        <DishPanel key={out ? 'out' : 'under'} testID="chef-plated-picture" name={recipe.name} art={art} ingredients={out ? recipe.ingredients : undefined} delayMs={duration.lidLift / 2} />
        {covered ? <Lid hop={hop} tile={tileFor(art)} round={photo ? radius.lg : radius.md} /> : null}
      </View>
      {out ? (
        <FadeIn delayMs={covered ? duration.lidLift / 2 : 0} rise style={styles.words}>
          <View style={styles.names}>
            <AppText variant="headline" weight="bold" align="center" accessibilityRole="header" testID="chef-done">
              {copy.chef.doneTitle}
            </AppText>
            <AppText variant="bodyLarge" weight="semibold" align="center">
              {recipe.name}
            </AppText>
          </View>
          <Card style={styles.rank} testID="chef-rank">
            <View style={styles.rankHead}>
              <Icon name="ribbon" tint={color.gold} />
              <AppText weight="semibold" tone="gold" style={styles.grow}>
                {rankUp ? copy.chef.rankUp(copy.chef.rank[rank.key]) : copy.chef.rank[rank.key]}
              </AppText>
              <AppText variant="small" weight="semibold" tone="secondary" testID="chef-dish-number">
                {copy.chef.dishNumber(dish)}
              </AppText>
            </View>
            <RankBar from={rankUp ? 0 : before.progress} to={rank.progress} />
            <AppText variant="small" tone="secondary">
              {rank.next ? copy.chef.toNext(rank.next.dishesToGo, copy.chef.rank[rank.next.key]) : copy.chef.topRank}
            </AppText>
          </Card>
          <View style={styles.tiles}>
            {keepsPhotos ? (
              <Tile
                testID={photo ? 'chef-snap-again' : 'chef-snap'}
                icon="camera-outline"
                label={photo ? copy.photos.another : copy.photos.chefTitle}
                spoken={photo ? copy.photos.another : `${copy.photos.chefTitle}. ${copy.photos.chefDetail}`}
                onPress={snap}
              />
            ) : null}
            <Tile
              testID="chef-save-plated"
              icon={saved ? 'heart' : 'heart-outline'}
              label={saved ? copy.cookbook.savedShort : copy.cookbook.saveShort}
              spoken={saved ? copy.cookbook.savedHere : copy.cookbook.saveHere}
              on={saved}
              onPress={onSave}
            />
          </View>
          <AppText weight="semibold" tone="protein" align="center" testID="chef-protein">
            {copy.chef.proteinOnLog(recipe.proteinG)}
          </AppText>
        </FadeIn>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  plated: { gap: spacing.lg },
  dish: { alignSelf: 'stretch' },
  words: { gap: spacing.lg },
  names: { gap: spacing.xxs },
  rank: { gap: spacing.sm, borderColor: color.borderGold },
  rankHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
  grow: { flexGrow: 1, flexShrink: 1 },
  bar: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, overflow: 'hidden', transformOrigin: 'left' },
  gold: { flex: 1 },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  tileOn: { backgroundColor: color.goldSoft },
}));
