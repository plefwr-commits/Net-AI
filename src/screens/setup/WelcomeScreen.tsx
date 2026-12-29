// The first screen of all. Before it asks for anything it lets you try the app:
// tap how you are today, and the food under it changes to fit. The answers and
// the dishes are the app's own (tests/ui/welcome.test.tsx checks they're what
// Today would say), and nothing tapped here is kept or sent.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { RECIPES } from '@core/recipes.ts';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FeelFace } from '@/components/FeelFace.tsx';
import { FoodArt, FoodTile } from '@/components/FoodArt.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, feelFace, lineHeight, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { WELCOME_FEELINGS } from './welcomeFeelings.ts';

type Feeling = (typeof WELCOME_FEELINGS)[number];

function FeelingButton({ feeling, picked, onPick }: { feeling: Feeling; picked: boolean; onPick: () => void }) {
  const word = copy.welcome.feelings[feeling.key];
  return (
    <Pressable
      testID={`welcome-feel-${feeling.key}`}
      accessibilityRole="button"
      accessibilityLabel={word}
      accessibilityState={{ selected: picked }}
      aria-selected={picked}
      onPress={onPick}
      style={({ pressed }) => [styles.feeling, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      {feeling.face ? (
        <FeelFace level={feeling.face} picked={picked} />
      ) : (
        <View style={[styles.craving, picked && styles.cravingOn]}>
          <FoodArt name="chocolate" width={size.welcomeCraving} />
        </View>
      )}
      <AppText variant="caption" weight="semibold" tone={picked ? 'default' : 'secondary'} align="center">
        {word}
      </AppText>
    </Pressable>
  );
}

function Dish({ dish, short }: { dish: string; short: boolean }) {
  const recipe = RECIPES.find((r) => r.key === dish);
  if (!recipe) return null;
  return (
    <View style={styles.dish} testID={`welcome-dish-${dish}`}>
      <FoodTile name={foodArtFor(recipe.name)} big />
      <AppText variant="caption" weight="semibold" align="center" numberOfLines={4} style={short ? styles.dishNameShort : styles.dishName}>
        {recipe.name}
      </AppText>
    </View>
  );
}

export function WelcomeScreen() {
  const session = useSession();
  // A short phone keeps the headline, the faces and the food in view, and says a little less.
  const short = useWindowDimensions().height < size.shortScreen;
  const [feeling, setFeeling] = useState<Feeling>(WELCOME_FEELINGS[0]);
  const answer = copy.feelGood.answers[feeling.need];

  return (
    <Screen
      footer={
        <>
          <PrimaryButton testID="welcome-start" label={copy.welcome.start} onPress={() => router.push('/setup/goal')} />
          {session.status === 'ready' ? null : <TextLink testID="have-account" label={copy.signIn.haveAccount} onPress={() => router.push('/sign-in')} />}
        </>
      }
    >
      <View style={[styles.page, short && styles.pageShort]}>
        <View style={styles.words}>
          <AppText variant="bodyLarge" weight="bold" tone="secondary" testID="welcome-name">
            {copy.welcome.name}
          </AppText>
          <AppText variant="headline" weight="bold" accessibilityRole="header">
            {copy.welcome.title}
          </AppText>
        </View>
        <Card testID="welcome-try">
          <AppText variant="bodyLarge" weight="semibold" align="center">
            {copy.feelGood.title}
          </AppText>
          <View style={styles.feelings}>
            {WELCOME_FEELINGS.map((f) => (
              <FeelingButton
                key={f.key}
                feeling={f}
                picked={f.key === feeling.key}
                onPick={() => {
                  playHaptic('select');
                  setFeeling(f);
                }}
              />
            ))}
          </View>
          <View style={[styles.answer, short && styles.answerShort]} accessibilityLiveRegion="polite">
            <FadeIn key={feeling.key} style={[styles.said, !short && styles.saidRoom]}>
              <AppText weight="semibold" align="center" testID="welcome-answer">
                {answer.title}
              </AppText>
              {short ? null : (
                <AppText variant="small" tone="secondary" align="center">
                  {answer.line}
                </AppText>
              )}
            </FadeIn>
            <View style={styles.dishes}>
              {feeling.dishes.map((dish, i) => (
                <FadeIn key={dish} delayMs={(i + 1) * duration.stagger} style={styles.dish}>
                  <Dish dish={dish} short={short} />
                </FadeIn>
              ))}
            </View>
          </View>
        </Card>
        <AppText tone="secondary">{copy.welcome.line}</AppText>
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  // Spread over the room there is, so a tall phone isn't top-heavy.
  page: { flexGrow: 1, justifyContent: 'space-between', gap: spacing.lg },
  pageShort: { gap: spacing.md },
  feelings: { flexDirection: 'row' },
  feeling: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: size.touchMin },
  /** Drawn like the faces beside it: the same circle and the same line. */
  craving: {
    width: size.welcomeCravingRing,
    height: size.welcomeCravingRing,
    margin: (size.feelFace - size.welcomeCravingRing) / 2,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: feelFace.line,
    backgroundColor: feelFace.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cravingOn: { backgroundColor: feelFace.picked },
  answer: { gap: spacing.md, paddingTop: spacing.md, borderTopWidth: size.hairline, borderTopColor: color.border },
  answerShort: { gap: spacing.sm, paddingTop: spacing.sm },
  said: { gap: spacing.xxs },
  /** Room for the longest answer and the longest dish, so the page holds still from one tap to the next. */
  saidRoom: { minHeight: lineHeight.body + spacing.xxs + lineHeight.small * 2 },
  dishName: { minHeight: lineHeight.caption * 3 },
  dishNameShort: { minHeight: lineHeight.caption * 2 },
  dishes: { flexDirection: 'row', gap: spacing.sm },
  dish: { flex: 1, alignItems: 'center', gap: spacing.sm },
  words: { gap: spacing.xs },
}));
