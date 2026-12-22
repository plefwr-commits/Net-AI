// Your cookbook (Stage 17): every dish saved with the heart or cooked in Chef
// mode, with its picture, how many times you've made it, and one tap to cook
// it again (logging it at the end, like Cook this). Filter by all, saved, or
// most cooked. The heart takes a dish out of the saved ones; cooked dishes stay.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { CookbookEntry } from '@core/homeSnapshot.ts';
import type { LinkSite } from '@core/recipeLink.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { startChef } from '@/cook/chefSession.ts';
import { setRecipeSaved, totalCooks, useCookbook } from '@/cook/cookbook.ts';
import { addToShoppingList, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore, loadCachedHome, refreshHome, useHomeData } from '@/home/homeData.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { CookItButton } from './CookItButton.tsx';
import { SITE_ICON, SourceRow } from './GrabParts.tsx';

type Filter = 'all' | 'saved' | 'most';
const FILTERS: Filter[] = ['all', 'saved', 'most'];
const GRAB_SITES: readonly LinkSite[] = ['tiktok', 'instagram', 'youtube'];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

function cook(entry: CookbookEntry) {
  const r = entry.recipe;
  startChef({
    recipe: r,
    onMade: () => {
      logMeal({
        foodName: r.name,
        portion: copy.cook.portion,
        servings: 1,
        caloriesPerServing: r.calories,
        proteinGPerServing: r.proteinG,
        isEstimate: true,
        source: 'idea',
        ingredients: r.ingredients,
      });
      track('meal_idea_logged', { from: 'cookbook' });
    },
  });
}

export function CookbookScreen() {
  const cookbook = useCookbook();
  const toGet = useShoppingList().filter((i) => !i.checked).length;
  const data = useHomeData();
  const [filter, setFilter] = useState<Filter>('all');
  // Opened straight to (a reload of the web page): load what Home would have.
  useEffect(() => {
    if (homeDataStore.get().status === 'idle') void loadCachedHome().then(() => refreshHome());
  }, []);
  const loading = data.server === null && (data.status === 'idle' || data.status === 'loading');
  const shown = filter === 'saved' ? cookbook.filter((e) => e.saved) : filter === 'most' ? [...cookbook].sort((a, b) => b.cooks - a.cooks) : cookbook;

  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            testID="cookbook-find"
            label={copy.cookbook.findSomething}
            onPress={() => router.push('/ideas')}
            leading={<Icon name="albums" tint={color.onPrimary} />}
          />
          <TextLink label={copy.cookbook.back} onPress={goBack} />
        </>
      }
    >
      <AppText variant="headline" weight="bold" accessibilityRole="header">
        {copy.cookbook.title}
      </AppText>
      <AppText tone="secondary">{copy.cookbook.subtitle}</AppText>
      <Pressable
        testID="cookbook-grab"
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/grab', params: { from: 'cookbook' } })}
        style={({ pressed }) => [styles.grabRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.grabIcon}>
          <Icon name="link" tint={color.onPrimary} />
        </LinearGradient>
        <View style={styles.flex}>
          <AppText weight="semibold">{copy.grab.open}</AppText>
          <View style={styles.grabSites}>
            {GRAB_SITES.map((s) => (
              <Icon key={s} name={SITE_ICON[s]} tint={color.protein} small />
            ))}
            <AppText variant="small" tone="secondary" style={styles.flex} numberOfLines={1}>
              {copy.grab.openDetail}
            </AppText>
          </View>
        </View>
        <Icon name="chevron-forward" tint={color.protein} />
      </Pressable>
      <Pressable
        testID="cookbook-shopping"
        accessibilityRole="button"
        onPress={() => router.push('/shopping')}
        style={({ pressed }) => [styles.listRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="cart" tint={color.protein} />
        <View style={styles.flex}>
          <AppText weight="semibold">{copy.shopping.open}</AppText>
          <AppText variant="small" tone="secondary">
            {copy.shopping.openDetail(toGet)}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.protein} />
      </Pressable>
      {cookbook.length > 0 ? (
        <>
          <View style={styles.stats} testID="cookbook-stats">
            <Icon name="ribbon" tint={color.gold} />
            <AppText weight="semibold" tone="gold">
              {copy.cookbook.stats(cookbook.length, totalCooks(cookbook))}
            </AppText>
          </View>
          <Segmented testID="cookbook-filter" options={FILTERS.map((f) => ({ value: f, label: copy.cookbook.filters[f] }))} value={filter} onChange={setFilter} />
        </>
      ) : null}
      {shown.length === 0 ? (
        loading ? null : (
          <AppText tone="secondary" testID="cookbook-empty">
            {filter === 'saved' && cookbook.length > 0 ? copy.cookbook.emptySaved : copy.cookbook.empty}
          </AppText>
        )
      ) : (
        <View style={styles.list}>
          {shown.map((entry) => (
            <DishCard key={entry.slug} entry={entry} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function DishCard({ entry }: { entry: CookbookEntry }) {
  const r = entry.recipe;
  // Stage 18: how many of its ingredients just went on the shopping list (null: not yet).
  const [shopped, setShopped] = useState<number | null>(null);
  const photo = useDishPhoto(r.name);
  const heart = (
        <Pressable
          testID={`cookbook-${entry.slug}-heart`}
          accessibilityRole="switch"
          accessibilityLabel={copy.cookbook.save}
          accessibilityState={{ checked: entry.saved }}
          aria-checked={entry.saved}
          hitSlop={size.hitSlop}
          onPress={() => {
            playHaptic(entry.saved ? 'tick' : 'stepDone');
            setRecipeSaved(r, !entry.saved);
          }}
          style={({ pressed }) => [styles.heart, photo ? styles.heartOver : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name={entry.saved ? 'heart' : 'heart-outline'} tint={entry.saved ? color.protein : color.text} />
        </Pressable>
  );
  return (
    <View style={styles.card} testID={`cookbook-${entry.slug}`}>
      {photo ? (
        <PhotoFrame uri={photo.uri} label={copy.photos.of(r.name)} height={size.photoCard} testID={`cookbook-${entry.slug}-picture`}>
          {heart}
        </PhotoFrame>
      ) : null}
      <View style={styles.nameRow}>
        <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
          {r.name}
        </AppText>
        {photo ? null : heart}
      </View>
      {r.source ? <SourceRow source={r.source} testID={`cookbook-${entry.slug}-source`} /> : null}
      <View style={styles.chips}>
        <View style={[styles.chip, styles.protein]}>
          <AppText variant="caption" weight="semibold" tone="protein">
            {copy.cook.protein(r.proteinG)}
          </AppText>
        </View>
        {r.minutes ? (
          <View style={styles.chip}>
            <AppText variant="caption" weight="semibold">
              {copy.cook.minutes(r.minutes)}
            </AppText>
          </View>
        ) : null}
        <View style={[styles.chip, entry.cooks > 0 && styles.cooked]}>
          <AppText variant="caption" weight="semibold" tone={entry.cooks > 0 ? 'gold' : 'muted'} testID={`cookbook-${entry.slug}-cooks`}>
            {entry.cooks > 0 ? copy.cookbook.cooked(entry.cooks) : copy.cookbook.notYet}
          </AppText>
        </View>
      </View>
      {r.ingredients.length > 0 ? (
        <View style={styles.shopRow}>
          <Icon name={shopped === null ? 'cart-outline' : 'cart'} tint={color.protein} small />
          {shopped === null ? (
            <TextLink
              inline
              testID={`cookbook-${entry.slug}-shop`}
              label={copy.shopping.addRecipe}
              onPress={async () => {
                playHaptic('stepDone');
                setShopped(await addToShoppingList(r.ingredients, r.name, 'cookbook'));
              }}
            />
          ) : (
            <>
              <AppText variant="small" weight="semibold" tone="protein" testID={`cookbook-${entry.slug}-shopped`}>
                {copy.shopping.added(shopped)}
              </AppText>
              <TextLink inline label={copy.shopping.openList} onPress={() => router.push('/shopping')} />
            </>
          )}
        </View>
      ) : null}
      <CookItButton
        testID={`cookbook-${entry.slug}-cook`}
        label={entry.cooks > 0 ? copy.cookbook.cookAgain : copy.chef.cookIt}
        detail={copy.chef.stepsCount(r.steps.length)}
        onPress={() => cook(entry)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  grabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchMin,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  grabIcon: { width: size.grabRowIcon, height: size.grabRowIcon, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  grabSites: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  shopRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, minHeight: size.touchMin },
  list: { gap: spacing.lg },
  card: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heart: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  heartOver: { position: 'absolute', top: spacing.sm, right: spacing.sm, backgroundColor: color.surface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  protein: { backgroundColor: color.proteinSoft },
  cooked: { backgroundColor: color.goldSoft },
});
