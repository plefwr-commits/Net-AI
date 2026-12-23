// The first screen of all. Before it asks for anything, the app shows what it
// does: three meals land one after another and the gold ring closes. It plays
// once and then holds still. With Reduce Motion the day is already full.

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';

import type { FoodArtName } from '@/art/foodArt.ts';
import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { EnergyRings } from '@/components/EnergyRings.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy, formatGrams } from '@/copy/en-US.ts';
import { heroDiameter } from '@/home/heroSize.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

/** An ordinary day: enough protein for most people, from ordinary food. */
const MEALS: { kind: 'breakfast' | 'lunch' | 'dinner'; art: FoodArtName; grams: number; energy: number }[] = [
  { kind: 'breakfast', art: 'yogurt', grams: 28, energy: 0.24 },
  { kind: 'lunch', art: 'taco', grams: 38, energy: 0.57 },
  { kind: 'dinner', art: 'fish', grams: 46, energy: 0.92 },
];
const DAY_GRAMS = MEALS.reduce((sum, m) => sum + m.grams, 0);

function MealTile({ meal, landed }: { meal: (typeof MEALS)[number]; landed: boolean }) {
  const reduceMotion = useReduceMotion();
  const [land] = useState(() => new Animated.Value(landed ? 1 : 0));
  useEffect(() => {
    if (!landed) return;
    if (reduceMotion) {
      land.setValue(1);
      return;
    }
    const anim = Animated.spring(land, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [landed, land, reduceMotion]);
  return (
    <View style={styles.meal}>
      <View style={styles.tile}>
        <Animated.View style={{ opacity: land, transform: [{ scale: land.interpolate({ inputRange: [0, 1], outputRange: [size.pressScale / 2, 1] }) }] }}>
          <FoodArt name={meal.art} />
        </Animated.View>
      </View>
      <AppText variant="caption" tone="secondary" align="center">
        {copy.ideas.meals[meal.kind]}
      </AppText>
      <Animated.View style={{ opacity: land }}>
        <AppText variant="small" weight="semibold" tone="protein" align="center">
          {`+${formatGrams(meal.grams)}`}
        </AppText>
      </Animated.View>
    </View>
  );
}

export function WelcomeScreen() {
  const session = useSession();
  const reduceMotion = useReduceMotion();
  const diameter = heroDiameter(useWindowDimensions().height);
  const [landed, setLanded] = useState(0);
  const shown = reduceMotion ? MEALS.length : landed;
  useEffect(() => {
    if (shown >= MEALS.length) return;
    const timer = setTimeout(() => setLanded((n) => n + 1), shown === 0 ? duration.welcomeFirst : duration.welcomeMeal);
    return () => clearTimeout(timer);
  }, [shown]);
  const grams = MEALS.slice(0, shown).reduce((sum, m) => sum + m.grams, 0);
  const energy = shown === 0 ? 0 : MEALS[shown - 1].energy;

  return (
    <Screen
      footer={
        <>
          <PrimaryButton testID="welcome-start" label={copy.welcome.start} onPress={() => router.push('/setup/goal')} />
          {session.status === 'ready' ? null : <TextLink testID="have-account" label={copy.signIn.haveAccount} onPress={() => router.push('/sign-in')} />}
        </>
      }
    >
      <View style={styles.page}>
        <AppText variant="title" weight="bold" align="center" testID="welcome-name">
          {copy.welcome.name}
        </AppText>
        <View style={styles.day} accessible accessibilityRole="image" accessibilityLabel={copy.welcome.demo(DAY_GRAMS)} testID="welcome-day">
          <EnergyRings energy={energy} protein={grams / DAY_GRAMS} diameter={diameter} lead="protein">
            <RollingNumber testID="welcome-grams" value={grams} format={formatGrams} variant="hero" weight="bold" tone="protein" align="center" durationMs={duration.ringSweep} />
            <AppText variant="small" tone="secondary" align="center">
              {copy.welcome.protein}
            </AppText>
          </EnergyRings>
          <View style={styles.meals}>
            {MEALS.map((meal, i) => (
              <MealTile key={meal.kind} meal={meal} landed={i < shown} />
            ))}
          </View>
        </View>
        <View style={styles.words}>
          <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
            {copy.welcome.title}
          </AppText>
          <AppText tone="secondary" align="center">
            {copy.welcome.line}
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  // Spread over the room there is, so a tall phone isn't top-heavy.
  page: { flexGrow: 1, justifyContent: 'space-between', gap: spacing.lg },
  day: { alignItems: 'center', gap: spacing.xl },
  meals: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  meal: { alignItems: 'center', gap: spacing.xxs },
  tile: {
    width: size.welcomeTile,
    height: size.welcomeTile,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  words: { gap: spacing.sm },
}));
