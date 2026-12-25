// "Craving flipped!": the payoff after logging a flip. The dish springs up under
// confetti, the points and the protein count up, and the flip's coin is stamped
// into the craving's collection. With the last one made the whole craving is
// mastered, and there's a second burst. It stays until they're ready to go. With
// Reduce Motion everything is simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import type { FoodArtName } from '@/art/foodArt.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { DishPanel } from '@/components/DishPanel.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

import { type FlipCoin, FlipCoins } from './FlipCoins.tsx';

export interface FlipCollected {
  /** The craving as it reads mid-sentence ("pizza"), and as a title ("Pizza"). */
  craving: string;
  label: string;
  made: number;
  total: number;
  /** First time this flip was made. */
  isNew: boolean;
  /** Every flip of it that suits them, with this one made. */
  coins: readonly FlipCoin[];
}

export function FlipDone({
  art,
  name,
  ingredients,
  xp,
  proteinGain,
  flipNumber,
  option,
  collection = null,
  onHome,
  onAgain,
}: {
  art: FoodArtName;
  name: string;
  ingredients?: readonly string[];
  xp: number;
  proteinGain: number;
  /** Which flip this is, counting every flip so far; null when not known yet. Shown when there's no collection to say it. */
  flipNumber: number | null;
  /** The flip just made. */
  option: number;
  /** Built-in flips only: where this flip leaves the craving's collection. */
  collection?: FlipCollected | null;
  onHome: () => void;
  onAgain: () => void;
}) {
  const mastered = collection !== null && collection.isNew && collection.made === collection.total;
  const next = collection?.coins.find((c) => !c.made) ?? null;
  return (
    <Screen
      page="done"
      close={onHome}
      footer={
        <>
          <PrimaryButton testID="flip-home" label={copy.swap.doneHome} onPress={onHome} />
          <TextLink testID="flip-another" label={copy.swap.anotherCraving} onPress={onAgain} />
        </>
      }
    >
      <View style={styles.wrap} testID="flip-done" accessibilityLiveRegion="polite">
        <Confetti />
        <PopIn style={styles.picture}>
          <DishPanel name={name} art={art} ingredients={ingredients} />
        </PopIn>
        <View style={styles.words}>
          <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
            {copy.swap.doneTitle}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold" align="center">
            {name}
          </AppText>
          {proteinGain > 0 ? (
            <AppText tone="secondary" align="center">
              {copy.swap.doneProtein(proteinGain)}
            </AppText>
          ) : null}
        </View>
        <PopIn delayMs={duration.popStagger * 3}>
          <LinearGradient colors={gradient.flame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.xp}>
            <Icon name="flash" tint={color.onPrimary} />
            <RollingNumber variant="title" weight="bold" tone="onPrimary" testID="flip-xp" value={xp} from={0} format={copy.swap.doneXp} delayMs={duration.popStagger * 3} />
          </LinearGradient>
        </PopIn>
        {collection ? (
          <Card style={styles.collection} testID={mastered ? 'flip-mastered' : 'flip-collected'}>
            {mastered ? (
              <>
                <Confetti delayMs={duration.confettiEncore + duration.flipStamp} />
                <FadeIn delayMs={duration.flipStamp + duration.normal} style={styles.masteredHead}>
                  <Icon name="star" tint={color.gold} />
                  <AppText variant="title" weight="bold" tone="gold" align="center">
                    {copy.swap.mastered(collection.label)}
                  </AppText>
                </FadeIn>
              </>
            ) : null}
            <FlipCoins coins={collection.coins} stamped={collection.isNew ? option : null} />
            <AppText variant="small" weight="semibold" tone="secondary" align="center">
              {mastered
                ? copy.swap.masteredLine
                : collection.isNew
                  ? copy.swap.collectedNew(collection.made, collection.total, collection.craving)
                  : copy.swap.collectedAgain(collection.made, collection.total, collection.craving)}
            </AppText>
            {next ? (
              <AppText variant="small" tone="secondary" align="center" testID="flip-next">
                {copy.swap.tryNext(next.name)}
              </AppText>
            ) : null}
          </Card>
        ) : flipNumber !== null ? (
          <AppText variant="small" tone="secondary" align="center" testID="flip-number">
            {copy.swap.doneCount(flipNumber)}
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', gap: spacing.lg },
  picture: { alignSelf: 'stretch' },
  words: { alignSelf: 'stretch', gap: spacing.xxs },
  collection: { alignSelf: 'stretch', alignItems: 'center', borderColor: color.borderGold },
  masteredHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  xp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
}));
