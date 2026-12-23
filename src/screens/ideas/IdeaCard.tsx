// One card in the Meal ideas deck. The front sells the idea (name, the
// protein-first hook, the numbers); a tap turns it over to the recipe.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { MealIdea } from '@core/aiSchemas.ts';
import type { DishValue } from '@core/proteinValue.ts';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ValueChip } from '@/components/ValueChip.tsx';
import { DishArt } from '@/components/DishArt.tsx';
import { FoodTile } from '@/components/FoodArt.tsx';
import { copy } from '@/copy/en-US.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

/** Beside the drawing, a longer name than this takes three big lines, so it's set smaller. */
const LONG_NAME = 30;

export interface IdeaCardProps {
  idea: MealIdea;
  mealLabel: string;
  /** The height the screen has for a card, between the title and the buttons. */
  room: number;
  flipped: boolean;
  onFlip?: () => void;
  /** Stage 15: opens Chef mode on this idea (the top card only). */
  onCook?: () => void;
  /** Stage 49: what 20 g of its protein costs, and whether it's the best value in the deal. */
  value?: DishValue | null;
  best?: boolean;
  testID?: string;
}

export function IdeaCard({ idea, mealLabel, room, flipped, onFlip, onCook, value = null, best = false, testID }: IdeaCardProps) {
  // No room for a picture on a short phone: the drawing sits next to the name.
  const short = room < size.ideaCardTall;
  // Shorter still: the front keeps to the name, the hook and the numbers, and cooking it waits on the back with the recipe.
  const tight = room < size.ideaCardTight;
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
      style={[styles.card, { height: Math.min(short ? size.ideaCard : size.ideaCardTall, room) }]}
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
          <AppText variant="small" tone="secondary">
            {idea.portion}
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
          {photo && !tight ? (
            <PhotoFrame uri={photo.uri} label={copy.photos.of(idea.name)} testID={testID ? `${testID}-picture` : undefined}>
              {price ? <View style={styles.sticker}>{price}</View> : null}
            </PhotoFrame>
          ) : short ? null : (
            <DishArt name={idea.name} />
          )}
          <View style={styles.nameRow}>
            {short && (tight || !photo) ? <FoodTile name={foodArtFor(idea.name)} big /> : null}
            <AppText variant={tight || (short && idea.name.length > LONG_NAME) ? 'bodyLarge' : 'title'} weight="bold" numberOfLines={3} style={styles.flex}>
              {idea.name}
            </AppText>
          </View>
          <AppText weight="semibold" tone="protein">
            {idea.hook}
          </AppText>
          {tight ? null : (
            <AppText variant="small" tone="secondary">
              {idea.portion}
            </AppText>
          )}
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
            {photo || tight ? null : price}
          </View>
          {onCook && !tight ? <CookItButton testID={testID ? `${testID}-cook` : undefined} detail={copy.chef.stepsCount(idea.steps.length)} onPress={onCook} /> : null}
        </View>
      )}

      <AppText variant="caption" weight="semibold" tone="secondary" align="center">
        {flipped ? copy.ideas.tapToFlipBack : copy.ideas.tapForRecipe}
      </AppText>
    </Pressable>
  );
}

const styles = sheet(() => ({
  card: {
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
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  front: { flex: 1, gap: spacing.xs },
  flex: { flex: 1 },
  recipe: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
}));
