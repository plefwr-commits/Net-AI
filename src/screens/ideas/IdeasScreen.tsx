// The Meal ideas deck. Pick the meal (preset from the time of day), deal five
// ideas that fit the day, then swipe: right logs it, the other way skips to the
// next. Tap a card for its recipe. The buttons do the same as the swipes, for
// anyone who'd rather tap (and for screen readers). One amber button per view.

import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { limitMessageKey } from '@core/aiLimits.ts';
import { MEAL_KINDS, type MealKind } from '@core/aiSchemas.ts';
import { toAppDay } from '@core/days.ts';
import { slotName } from '@core/mealSlots.ts';
import { bestValueIndex, dishValue } from '@core/proteinValue.ts';
import { riskyDish } from '@core/safeFoods.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { EmptyState } from '@/components/EmptyState.tsx';
import { loadCoachMemory, memoryPicks, useCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { startChef } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import { useFeelGood } from '@/feelGood/feelGood.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { todayState } from '@/home/today.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { dealHouse } from '@/ideas/house.ts';
import { useTaste } from '@/learn/taste.ts';
import { deal, deckDrag, deckStore, flyAway, justDragged, logTopIdea, noteDrag, resetDeck, settleBack } from '@/ideas/deck.ts';
import { useHerMeals } from '@/meal/herMeals.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useStore } from '@/state/store.ts';
import { usePrices } from '@/value/prices.ts';
import { ShelfLink } from '@/screens/value/ShelfLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { HouseNote } from './HouseNote.tsx';
import { IdeaCard } from './IdeaCard.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** The meal that fits the time of day (the same names as the meal-slot reminders). */
function mealForNow(timeZone: string): MealKind {
  return slotName(toAppDay(Date.now(), timeZone).minutes);
}

const swipe = PanResponder.create({
  onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > size.swipeStartSlop && Math.abs(g.dx) > Math.abs(g.dy),
  onPanResponderMove: (_e, g) => {
    noteDrag();
    deckDrag.setValue(g.dx);
  },
  onPanResponderRelease: (_e, g) => {
    noteDrag();
    if (g.dx > size.ideaSwipeThreshold) flyAway('log');
    else if (g.dx < -size.ideaSwipeThreshold) flyAway('skip');
    else settleBack();
  },
  onPanResponderTerminate: () => settleBack(),
});

const tilt = deckDrag.interpolate({
  inputRange: [-size.ideaFlyDistance, 0, size.ideaFlyDistance],
  outputRange: [`-${size.ideaTiltDeg}deg`, '0deg', `${size.ideaTiltDeg}deg`],
});
const logStamp = deckDrag.interpolate({ inputRange: [0, size.ideaSwipeThreshold], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' });
const skipStamp = deckDrag.interpolate({ inputRange: [-size.ideaSwipeThreshold, 0], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' });

/** The three cards waiting to be dealt. */
const FAN = ['egg', 'salad', 'fish'] as const;

export function IdeasScreen({ inTab = false }: { inTab?: boolean }) {
  useTried('cook');
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const state = useStore(deckStore);
  const prices = usePrices();
  // How tall a card can be here; measured, so the title, the note and the buttons are never covered.
  const [room, setRoom] = useState<number>(size.ideaCard);
  const learning = useTaste();
  const memory = useCoachMemory();
  const { topics } = useFeelGood();
  const { notNow } = useHerMeals();
  const [meal, setMeal] = useState<MealKind>(() => mealForNow(timeZone));
  const [flipped, setFlipped] = useState<number | null>(null);

  useEffect(() => {
    resetDeck();
    void loadCoachMemory();
    track('meal_ideas_opened');
  }, []);

  if (!profile) return <Redirect href="/" />;

  function onDeal(kind: MealKind) {
    if (!profile) return;
    const today = todayState(profile, data.server, ops, timeZone);
    setFlipped(null);
    const prefs = coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : [], memoryPicks(memory), topics, notNow);
    void deal(
      kind,
      { kcal: today.today.calories, proteinG: today.today.proteinG, workoutBonusKcal: today.workoutBonus },
      () => dealHouse(kind, today, prefs),
      (idea) => !(prefs.expecting && riskyDish(idea)),
    );
  }

  // ---- The deck
  if (state.kind === 'deck') {
    const idea = state.ideas[state.index];
    const next = state.ideas[state.index + 1];
    // Stage 49: what 20 g of protein costs in each idea, and the deal's best value.
    const values = state.ideas.map((i) => dishValue({ ingredients: i.ingredients, proteinG: i.protein_g }, prices));
    const best = bestValueIndex(values);
    const mealLabel = copy.ideas.meals[state.meal];
    return (
      <Screen
        tab={inTab}
        close={inTab ? undefined : goHome}
        scroll={false}
        footer={
          // Side by side, the way the card swipes: pass to the left, log to the right.
          <View style={styles.choices}>
            <View style={styles.flex}>
              <SecondaryButton tall testID="idea-skip" label={copy.ideas.skip} onPress={() => flyAway('skip')} />
            </View>
            <View style={styles.log}>
              <PrimaryButton testID="idea-log" label={copy.ideas.logIt} onPress={() => flyAway('log')} leading={<Icon name="checkmark" tint={color.onPrimary} />} />
            </View>
          </View>
        }
      >
        <View style={styles.heading}>
          <View style={styles.deckHeader}>
            <AppText variant="headline" weight="bold" accessibilityRole="header" style={styles.flex}>
              {copy.ideas.title}
            </AppText>
            <AppText variant="small" weight="semibold" tone="secondary" testID="idea-counter">
              {copy.ideas.counter(state.index + 1, state.ideas.length)}
            </AppText>
          </View>
          {state.house ? <HouseNote house={state.house} from="ideas" /> : null}
          {state.atMax ? (
            <AppText variant="small" tone="secondary" testID="ideas-at-max">
              {copy.ideas.atMax}
            </AppText>
          ) : null}
        </View>
        <View style={styles.deck} onLayout={(e) => setRoom(Math.max(0, e.nativeEvent.layout.height - 2 * size.ideaPeekOffset))}>
          {next ? (
            <View style={styles.peek} pointerEvents="none" importantForAccessibility="no-hide-descendants">
              <IdeaCard idea={next} mealLabel={mealLabel} room={room} flipped={false} value={values[state.index + 1]} best={best === state.index + 1} />
            </View>
          ) : null}
          <Animated.View
            key={state.index}
            {...swipe.panHandlers}
            style={{ transform: [{ translateX: deckDrag }, { rotate: tilt }] }}
          >
            <IdeaCard
              testID="idea-card"
              idea={idea}
              mealLabel={mealLabel}
              room={room}
              value={values[state.index]}
              best={best === state.index}
              flipped={flipped === state.index}
              onFlip={() => {
                if (!justDragged()) setFlipped(flipped === state.index ? null : state.index);
              }}
              onCook={() => {
                if (justDragged()) return;
                startChef({
                  recipe: { name: idea.name, proteinG: idea.protein_g, calories: idea.calories, minutes: idea.minutes, ingredients: idea.ingredients, steps: idea.steps },
                  onMade: () => void logTopIdea('chef'),
                  homeAfter: true,
                });
              }}
            />
            <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampLog, { opacity: logStamp }]}>
              <AppText variant="bodyLarge" weight="semibold" tone="energy" style={styles.stampText}>
                {copy.ideas.stampLog}
              </AppText>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampSkip, { opacity: skipStamp }]}>
              <AppText variant="bodyLarge" weight="semibold" tone="secondary" style={styles.stampText}>
                {copy.ideas.stampSkip}
              </AppText>
            </Animated.View>
          </Animated.View>
        </View>
      </Screen>
    );
  }

  // ---- Pick a meal, deal, and every way it can end
  const done = state.kind === 'done';
  return (
    <Screen
      tab={inTab}
      close={inTab ? undefined : goHome}
      footer={
        state.kind === 'limit' ? undefined : (
          <PrimaryButton
            testID="deal-ideas"
            label={done ? copy.ideas.dealAgain : state.kind === 'fallback' ? copy.ideas.tryAgain : copy.ideas.deal}
            busy={state.kind === 'loading'}
            busyLabel={copy.ideas.dealing}
            onPress={() => onDeal(meal)}
            leading={<Icon name="albums" tint={color.onPrimary} />}
          />
        )
      }
    >
      <ScreenHeader title={done ? copy.ideas.done : copy.ideas.title} line={done ? copy.ideas.doneDetail : copy.ideas.subtitle} />
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.ideas.mealLabel}
        </AppText>
        <Segmented testID="idea-meal" options={MEAL_KINDS.map((k) => ({ value: k, label: copy.ideas.meals[k] }))} value={meal} onChange={setMeal} />
      </View>
      {state.kind === 'fallback' ? (
        <AppText tone="secondary" testID="ideas-fallback">
          {copy.ideas.noneRightNow}
        </AppText>
      ) : null}
      {state.kind === 'limit' ? (
        <View style={styles.group}>
          <AppText testID="ideas-limit">{copy.ai[limitMessageKey(state.scope)]}</AppText>
          {state.scope === 'guest_lifetime' ? (
            <TextLink inline testID="ideas-sign-up" label={copy.signIn.signUpLink} onPress={() => router.push('/sign-in')} />
          ) : null}
          <PlusLimitLink inline scope={state.scope} from="ideas" />
        </View>
      ) : null}
      <ShelfLink testID="ideas-value-shelf" />
      <EmptyState art={FAN} />
    </Screen>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm, alignItems: 'stretch' },
  heading: { gap: spacing.xs },
  deckHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  deck: { flex: 1, justifyContent: 'center' },
  choices: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  log: { flex: 2 },
  peek: { ...StyleSheet.absoluteFill, justifyContent: 'center', transform: [{ translateY: size.ideaPeekOffset }, { scale: size.ideaPeekScale }], opacity: opacity.muted },
  stamp: {
    position: 'absolute',
    top: spacing.lg,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: color.surfaceRaised,
  },
  stampLog: { left: spacing.lg, borderColor: color.energy, transform: [{ rotate: `-${size.ideaTiltDeg}deg` }] },
  stampSkip: { right: spacing.lg, borderColor: color.textMuted, transform: [{ rotate: `${size.ideaTiltDeg}deg` }] },
  stampText: { textTransform: 'uppercase' },
  flex: { flex: 1 },
}));
