// One card in the Meal ideas deck. The front sells the idea (name, the
// protein-first hook, the numbers); a tap turns it over to the recipe.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { MealIdea } from '@core/aiSchemas.ts';
import type { DishValue } from '@core/proteinValue.ts';

import { AppText } from '@/components/AppText.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ValueChip } from '@/components/ValueChip.tsx';
import { copy } from '@/copy/en-US.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

export interface IdeaCardProps {
  idea: MealIdea;
  mealLabel: string;
  flipped: boolean;
  onFlip?: () => void;
  /** Stage 15: opens Chef mode on this idea (the top card only). */
  onCook?: () => void;
  /** Stage 49: what 20 g of its protein costs, and whether it's the best value in the deal. */
  value?: DishValue | null;
  best?: boolean;
  testID?: string;
}

export function IdeaCard({ idea, mealLabel, flipped, onFlip, onCook, value = null, best = false, testID }: IdeaCardProps) {
  // A dish they've made and snapped before shows their own photo.
  const photo = useDishPhoto(idea.name);
  const price = value ? <ValueChip per20g={value.per20g} tier={value.tier} short testID={testID ? `${testID}-value` : undefined} /> : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityHint={flipped ? copy.ideas.tapToFlipBack : copy.ideas.tapForRecipe}
      onPress={onFlip}
      disabled={!onFlip}
      style={styles.card}
    >
      <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.top}>
        <View style={styles.tags}>
          <View style={styles.tag}>
            <AppText variant="caption" weight="semibold" tone="gold">
              {mealLabel}
            </AppText>
          </View>
          {best && value ? (
            <LinearGradient
              colors={gradient.smartBuy}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ribbon}
              testID={testID ? `${testID}-best` : undefined}
              accessible
              accessibilityLabel={copy.value.bestInDealLabel}
            >
              <Icon name="trophy" tint={color.onPrimary} small />
              <AppText variant="caption" weight="semibold" tone="onPrimary">
                {copy.value.bestInDeal}
              </AppText>
            </LinearGradient>
          ) : null}
        </View>
        <View style={styles.time}>
          <Icon name="time-outline" tint={color.textMuted} />
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.ideas.minutes(idea.minutes)}
          </AppText>
        </View>
      </View>

      {flipped ? (
        <ScrollView style={styles.flex} contentContainerStyle={styles.recipe} testID={testID ? `${testID}-recipe` : undefined}>
          <AppText variant="bodyLarge" weight="semibold">
            {idea.name}
          </AppText>
          {onCook ? <CookItButton testID={testID ? `${testID}-cook-back` : undefined} detail={copy.chef.stepsCount(idea.steps.length)} onPress={onCook} /> : null}
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.ideas.ingredients}
          </AppText>
          {idea.ingredients.map((line, i) => (
            <AppText key={`i${i}`} variant="small">
              {copy.ideas.ingredientLine(line)}
            </AppText>
          ))}
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.ideas.steps}
          </AppText>
          {idea.steps.map((line, i) => (
            <AppText key={`s${i}`} variant="small">
              {copy.ideas.stepLine(i + 1, line)}
            </AppText>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.front}>
          {photo ? (
            <PhotoFrame uri={photo.uri} label={copy.photos.of(idea.name)} testID={testID ? `${testID}-picture` : undefined}>
              {price ? <View style={styles.sticker}>{price}</View> : null}
            </PhotoFrame>
          ) : null}
          <AppText variant={photo ? 'title' : 'headline'} weight="bold" numberOfLines={2}>
            {idea.name}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold" tone="protein">
            {idea.hook}
          </AppText>
          <AppText variant="small" tone="secondary">
            {idea.portion}
          </AppText>
          <View style={styles.chips}>
            <View style={[styles.chip, { backgroundColor: color.proteinSoft }]}>
              <AppText variant="small" weight="semibold" tone="protein">
                {copy.swap.proteinChip(idea.protein_g)}
              </AppText>
            </View>
            <View style={[styles.chip, { backgroundColor: color.accentSoft }]}>
              <AppText variant="small" weight="semibold">
                {copy.swap.caloriesChip(idea.calories)}
              </AppText>
            </View>
            {photo ? null : price}
          </View>
          {onCook ? <CookItButton testID={testID ? `${testID}-cook` : undefined} detail={copy.chef.stepsCount(idea.steps.length)} onPress={onCook} /> : null}
        </View>
      )}

      <AppText variant="caption" weight="semibold" tone="secondary" align="center">
        {flipped ? copy.ideas.tapToFlipBack : copy.ideas.tapForRecipe}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: size.ideaCard,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  /** Stage 49: the price per 20 g of protein, stuck on the photo like a price tag (in the chips when there's no photo). */
  sticker: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: color.glass,
    transform: [{ rotate: `${size.valueRibbonTilt}deg` }],
  },
  tags: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1 },
  tag: { borderRadius: radius.pill, backgroundColor: color.proteinSoft, paddingHorizontal: spacing.md, paddingVertical: spacing.xxs },
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    transform: [{ rotate: `-${size.valueRibbonTilt}deg` }],
  },
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  front: { flex: 1, gap: spacing.xs },
  flex: { flex: 1 },
  recipe: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});
