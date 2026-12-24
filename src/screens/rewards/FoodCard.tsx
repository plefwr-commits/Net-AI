// A food card: a gold frame around marble, with the food drawn in gold leaf. Big
// when it comes out of a gift or is read, small in the collection. One that hasn't
// been found yet is an empty frame.

import { Pressable, View } from 'react-native';

import type { CardKey } from '@core/foodCards.ts';

import { AppText } from '@/components/AppText.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Plate } from '@/components/Material.tsx';
import { copy } from '@/copy/en-US.ts';
import { CARD_ART } from '@/rewards/giftWords.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function FoodCard({ card, testID }: { card: CardKey; testID?: string }) {
  const { name, fact } = copy.rewards.cards.list[card];
  return (
    <View style={styles.frame} testID={testID} accessible accessibilityLabel={`${name}. ${fact}`}>
      <Plate />
      <View style={styles.face}>
        <View style={styles.stage}>
          <Plate material="marble" cut={1} />
          <FoodArt name={CARD_ART[card]} width={size.foodCardArt} />
        </View>
        <View style={styles.words}>
          <AppText variant="headline" weight="bold" align="center">
            {name}
          </AppText>
          <AppText align="center">{fact}</AppText>
        </View>
      </View>
    </View>
  );
}

/** One in the collection. `card` is null for one that hasn't been found yet. */
export function SmallFoodCard({ card, onOpen }: { card: CardKey | null; onOpen?: (card: CardKey) => void }) {
  if (card === null) {
    return (
      <View style={[styles.small, styles.missing]} accessible accessibilityLabel={copy.rewards.cards.hidden} testID="food-card-missing">
        <Icon name="gift-outline" tint={color.textMuted} />
      </View>
    );
  }
  const { name, fact } = copy.rewards.cards.list[card];
  return (
    <Pressable
      testID={`food-card-${card}`}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityHint={fact}
      onPress={() => onOpen?.(card)}
      style={({ pressed }) => [styles.small, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Plate cut={3} />
      <View style={styles.smallFace}>
        <FoodArt name={CARD_ART[card]} width={size.foodCardSmallArt} />
        <AppText variant="caption" weight="semibold" align="center" numberOfLines={2}>
          {name}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = sheet(() => ({
  frame: { width: size.foodCard, borderRadius: radius.xl, overflow: 'hidden', padding: size.foodCardRim },
  face: { borderRadius: radius.xl - size.foodCardRim, overflow: 'hidden', backgroundColor: color.surface, padding: spacing.sm, paddingBottom: spacing.xl, gap: spacing.md },
  stage: { height: size.foodCardStage, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  words: { gap: spacing.xs, paddingHorizontal: spacing.sm },
  small: { flex: 1, minHeight: size.foodCardSmall, borderRadius: radius.box, overflow: 'hidden', padding: size.foodCardSmallRim },
  smallFace: { flex: 1, borderRadius: radius.box - size.foodCardSmallRim, overflow: 'hidden', backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, padding: spacing.xs },
  missing: { alignItems: 'center', justifyContent: 'center', borderWidth: size.borderWidth, borderStyle: 'dashed', borderColor: color.border },
}));
