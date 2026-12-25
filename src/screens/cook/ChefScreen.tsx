// Chef mode: every recipe in the app cooks here, the same way.
//   1. Gather: tick each ingredient as you grab it, and it drops into the bowl.
//      With all of them in, the bowl jumps.
//   2. Cook: one big step at a time under a small moving picture of it, a cheer
//      after each, and a timer whenever a step names a time ("Bake 8 to 10
//      minutes" is an 8:00 timer with +1 min). Timers keep going on other steps.
//   3. Plated: the dish comes out from under the gold lid, with the chef rank it
//      grows, then one tap logs it the way the screen that opened it does (a flip
//      logs as a flip).
// One gold button per stage. Reduce Motion: everything still.
// While cooking, the step and its timer also show on the Lock Screen (a Live
// Activity on iPhone, a notification on Android), with a "Live" pill here.

import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';

import { chefRank, stepTimerSeconds } from '@core/chef.ts';
import { stepParts } from '@core/cookStep.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { foodArtFor } from '@/art/foodArtFor.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { Screen } from '@/components/Screen.tsx';
import { TickBurst } from '@/components/TickBurst.tsx';
import { loadHandsFree, setHandsFree, useHandsFree } from '@/cook/chefStore.ts';
import { cookbookSlug, recordCook, setRecipeSaved, totalCooks, useCookbook } from '@/cook/cookbook.ts';
import { type ChefRecipe, chefSessionStore, useChefSession } from '@/cook/chefSession.ts';
import { setCookAlong, useCookAlongLive } from '@/cook/cookAlong.ts';
import { addToShoppingList } from '@/cook/shoppingList.ts';
import { forLockScreen, TimerWatch, useStepTimers } from '@/cook/stepTimers.ts';
import { copy } from '@/copy/en-US.ts';
import { currentLanguage, localeTag } from '@/copy/languageState.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { useProfile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

import { GatherBowl } from './GatherBowl.tsx';
import { PlatedDish } from './PlatedDish.tsx';
import { StepScene } from './StepScene.tsx';
import { OtherTimers, StepTimer } from './StepTimer.tsx';

/** A browser may refuse to hold the screen on; letting go of a hold it never gave shouldn't be an error. */
const KEEP_AWAKE = { suppressDeactivateWarnings: true };

type Stage = 'gather' | 'cook' | 'plated';

function leave() {
  chefSessionStore.set(null);
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function ChefScreen() {
  useTried('cook');
  const session = useChefSession();
  if (!session) return <Redirect href="/home" />;
  return (
    <ChefMode
      recipe={session.recipe}
      keep={session.keep}
      atHome={session.have}
      art={session.art}
      onMade={session.onMade}
      homeAfter={session.homeAfter === true}
    />
  );
}

const NONE: readonly number[] = [];

export function ChefMode({
  recipe,
  keep = recipe,
  atHome = NONE,
  art: known,
  onMade,
  homeAfter = false,
}: {
  recipe: ChefRecipe;
  keep?: ChefRecipe;
  atHome?: readonly number[];
  art?: FoodArtName;
  onMade: () => void;
  homeAfter?: boolean;
}) {
  const [stage, setStage] = useState<Stage>(recipe.ingredients.length > 0 ? 'gather' : 'cook');
  const [have, setHave] = useState<ReadonlySet<number>>(() => new Set(atHome));
  // Stage 18: how many went on the shopping list from here (null: none yet).
  const [shopped, setShopped] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  /** Which dish this one was, once it's plated. */
  const [plated, setPlated] = useState(0);
  const art = known ?? foodArtFor(recipe.name);
  // Stage 17: dishes cooked and the heart come from the cookbook (they follow you to any phone).
  const cookbook = useCookbook();
  const dishes = totalCooks(cookbook);
  const slug = cookbookSlug(recipe.name);
  const saved = cookbook.some((e) => e.slug === slug && e.saved);
  const toggleSaved = () => {
    playHaptic(saved ? 'tick' : 'stepDone');
    setRecipeSaved(keep, !saved);
  };
  const handsFree = useHandsFree();
  const total = recipe.steps.length;
  const timers = useStepTimers(recipe.steps, () => {
    playHaptic('timerDone');
    playSound('quest');
    if (handsFree) Speech.speak(copy.chef.timerDone, { language: localeTag(currentLanguage()) });
  });
  // Stage 17: the screen stays on while cooking (hands busy, phone on the counter).
  useKeepAwake(undefined, KEEP_AWAKE);

  useEffect(() => {
    void loadHandsFree();
  }, []);

  // Read aloud: each step is read as it comes up (and stops when it changes or Chef mode closes).
  useEffect(() => {
    if (stage !== 'cook' || !handsFree) return;
    Speech.speak(recipe.steps[step], { language: localeTag(currentLanguage()), rate: 0.95 });
    return () => {
      void Speech.stop();
    };
  }, [stage, step, handsFree, recipe.steps]);

  // Stage 40: the Lock Screen follows the cook: each step with its timer, then the plated
  // dish. It's gone while gathering and once Chef mode closes. Only a change is written.
  useEffect(() => {
    if (stage === 'gather') {
      setCookAlong(null);
      return;
    }
    setCookAlong({
      dish: recipe.name,
      proteinG: recipe.proteinG,
      step,
      total,
      stepText: recipe.steps[step] ?? '',
      timer: stage === 'cook' ? forLockScreen(timers.timers[step]) : null,
      plated: stage === 'plated',
    });
  });
  useEffect(() => () => setCookAlong(null), []);

  function tick(i: number) {
    const next = new Set(have);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setHave(next);
    if (next.size === recipe.ingredients.length && have.size !== recipe.ingredients.length) playHaptic('stepDone');
    else playHaptic('tick');
  }

  async function shopMissing() {
    const missing = recipe.ingredients.filter((_, i) => !have.has(i));
    playHaptic('stepDone');
    setShopped(await addToShoppingList(missing, recipe.name, 'chef'));
  }

  function plate() {
    timers.stopAll();
    setStage('plated');
    // Into the cookbook: the dish counts toward the chef rank, here and on any phone.
    recordCook(keep);
    setPlated(dishes + 1);
  }

  function next() {
    if (step + 1 >= total) {
      plate();
      return;
    }
    playHaptic('stepDone');
    setStep(step + 1);
  }

  function back() {
    playHaptic('tick');
    if (step > 0) setStep(step - 1);
    else if (recipe.ingredients.length > 0) setStage('gather');
  }

  // The timers that are going, on any step. They stay while the page around them changes.
  const watches = Object.entries(timers.timers).map(([key, timer]) =>
    timer.status === 'running' ? <TimerWatch key={key} endsAt={timer.endsAt} text={recipe.steps[Number(key)]} onTick={() => timers.tick(Number(key))} /> : null,
  );

  function gather() {
    const all = have.size === recipe.ingredients.length;
    return (
      <Screen
        page="gather"
        close={leave}
        leaveID="chef-close"
        footer={
          <PrimaryButton
            testID="chef-start"
            label={copy.chef.start}
            onPress={() => setStage('cook')}
            leading={<Icon name="flame" tint={color.onPrimary} />}
          />
        }
      >
        <Hero recipe={recipe} art={art} have={have} dishes={dishes} saved={saved} onSave={toggleSaved} />
        <View style={styles.names}>
          <AppText variant="title" weight="bold" accessibilityRole="header">
            {copy.chef.gatherTitle}
          </AppText>
          <View style={styles.gatherLine}>
            <AppText variant="small" tone={all ? 'gold' : 'secondary'} weight={all ? 'bold' : 'regular'} style={styles.flex} testID="chef-gather-hint">
              {all ? copy.chef.allGathered : copy.chef.gatherHint}
            </AppText>
            <AppText variant="small" weight="semibold" tone={all ? 'gold' : 'protein'} testID="chef-gathered">
              {copy.chef.gathered(have.size, recipe.ingredients.length)}
            </AppText>
          </View>
        </View>
        <View style={styles.list}>
          {recipe.ingredients.map((item, i) => (
            <Ingredient key={`${i}-${item}`} index={i} text={item} checked={have.has(i)} onPress={() => tick(i)} />
          ))}
        </View>
        {shopped !== null ? (
          <View style={styles.shopped} testID="chef-shopped">
            <Icon name="cart" tint={color.protein} />
            <AppText weight="semibold" tone="protein" style={styles.flex}>
              {copy.shopping.added(shopped)}
            </AppText>
            <TextLink inline testID="chef-shop-open" label={copy.shopping.openList} onPress={() => router.push('/shopping')} />
          </View>
        ) : !all ? (
          <SecondaryButton
            testID="chef-shop"
            label={have.size === 0 ? copy.shopping.addAll : copy.shopping.addMissing(recipe.ingredients.length - have.size)}
            onPress={() => void shopMissing()}
            leading={<Icon name="cart-outline" tint={color.accent} />}
          />
        ) : null}
      </Screen>
    );
  }

  function cook() {
    const text = recipe.steps[step];
    const seconds = stepTimerSeconds(text);
    const last = step + 1 >= total;
    const cheer =
      step === 0 ? null : total >= 4 && step === Math.floor(total / 2) ? copy.chef.halfway : copy.chef.cheers[(step - 1) % copy.chef.cheers.length];
    return (
      <Screen
        page={`step-${step}`}
        close={leave}
        leaveID="chef-close"
        footer={
          <>
            <PrimaryButton
              testID="chef-next"
              label={last ? copy.chef.plate : copy.chef.next}
              onPress={next}
              leading={<Icon name={last ? 'restaurant' : 'checkmark'} tint={color.onPrimary} />}
            />
            {step > 0 || recipe.ingredients.length > 0 ? (
              <TextLink testID="chef-back" label={step > 0 ? copy.chef.backStep : copy.chef.backToIngredients} onPress={back} />
            ) : null}
          </>
        }
      >
        <View style={styles.cookHead}>
          <AppText variant="small" weight="semibold" tone="protein" testID="chef-step-of">
            {copy.chef.stepOf(step + 1, total)}
          </AppText>
          <View style={styles.flex} />
          <Pressable
            testID="chef-hands-free"
            accessibilityRole="switch"
            accessibilityState={{ checked: handsFree }}
            aria-checked={handsFree}
            accessibilityHint={copy.chef.handsFreeHint}
            onPress={() => {
              playHaptic('tick');
              void setHandsFree(!handsFree);
            }}
            style={({ pressed }) => [styles.readAloud, handsFree && styles.readAloudOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name={handsFree ? 'volume-high' : 'volume-mute'} tint={handsFree ? color.onPrimary : color.protein} small />
            <AppText variant="caption" weight="semibold" tone={handsFree ? 'onPrimary' : 'protein'}>
              {copy.chef.handsFree}
            </AppText>
          </Pressable>
        </View>
        <Segments total={total} done={step} />
        <LivePill />
        <OtherTimers
          now={step}
          timers={timers.timers}
          onOpen={(other) => {
            playHaptic('tick');
            setStep(other);
          }}
        />
        {cheer ? (
          <PopIn key={`cheer-${step}`}>
            <AppText weight="semibold" tone="gold" testID="chef-cheer">
              {cheer}
            </AppText>
          </PopIn>
        ) : null}
        <StepCard key={step} text={text} next={last ? null : recipe.steps[step + 1]} art={art} />
        {seconds !== null ? <StepTimer step={step} seconds={seconds} timers={timers} /> : null}
      </Screen>
    );
  }

  if (stage !== 'plated') {
    return (
      <>
        {watches}
        {stage === 'gather' ? gather() : cook()}
      </>
    );
  }
  return (
    <Screen
      page="plated"
      close={leave}
      leaveID="chef-close"
      footer={
        <PrimaryButton
          testID="chef-log"
          label={copy.chef.made}
          onPress={() => {
            playHaptic('log');
            // Log it the way the screen that opened Chef mode does, then hand back to it (or Home).
            onMade();
            if (homeAfter) {
              chefSessionStore.set(null);
              router.dismissTo('/home');
            } else leave();
          }}
          leading={<Icon name="restaurant" tint={color.onPrimary} />}
        />
      }
    >
      <PlatedDish recipe={recipe} art={art} dish={plated} saved={saved} onSave={toggleSaved} />
    </Screen>
  );
}

/** The heart over a dish's picture: saves it to the cookbook (a pop, and a tick to take it out). */
function SaveHeart({ saved, onPress, testID }: { saved: boolean; onPress: () => void; testID: string }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!saved || reduceMotion) return;
    pop.setValue(0.5);
    const anim = Animated.spring(pop, { toValue: 1, friction: 3, tension: 180, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [saved, pop, reduceMotion]);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={copy.cookbook.save}
      accessibilityState={{ checked: saved }}
      aria-checked={saved}
      onPress={onPress}
      hitSlop={size.hitSlop}
      style={styles.heart}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Icon name={saved ? 'heart' : 'heart-outline'} tint={color.accent} />
      </Animated.View>
    </Pressable>
  );
}

function Hero({ recipe, art, have, dishes, saved, onSave }: { recipe: ChefRecipe; art: FoodArtName; have: ReadonlySet<number>; dishes: number; saved: boolean; onSave: () => void }) {
  const rank = chefRank(dishes);
  const photo = useDishPhoto(recipe.name);
  const profile = useProfile();
  const numbersOff = useNumbersOff();
  const showCalories = profile?.calorieView !== 'protein_only' && !numbersOff;
  const tools = (
    <View style={styles.heroTools}>
      <View style={styles.rankPill} testID="chef-rank-pill">
        <Icon name="ribbon" tint={color.gold} small />
        <AppText variant="caption" weight="semibold" tone="gold">
          {copy.chef.rank[rank.key]}
        </AppText>
      </View>
      <SaveHeart saved={saved} onPress={onSave} testID="chef-save" />
    </View>
  );
  const facts = [
    copy.cook.protein(recipe.proteinG),
    ...(recipe.minutes ? [copy.cook.minutes(recipe.minutes)] : []),
    ...(showCalories ? [copy.cook.calories(recipe.calories)] : []),
    copy.chef.stepsCount(recipe.steps.length),
  ];
  return (
    <View style={styles.hero}>
      {photo ? (
        <PhotoFrame uri={photo.uri} label={copy.photos.of(recipe.name)} height={size.photoHero} testID="chef-picture">
          {tools}
        </PhotoFrame>
      ) : (
        <View style={[styles.heroPanel, { backgroundColor: tileFor(art) }]}>
          <GatherBowl lines={recipe.ingredients} ticked={have} />
          {tools}
        </View>
      )}
      <View style={styles.names}>
        <AppText variant="title" weight="bold" accessibilityRole="header" testID="chef-name">
          {recipe.name}
        </AppText>
        <AppText variant="small" weight="semibold" tone="protein" testID="chef-facts">
          {facts.join(', ')}
        </AppText>
      </View>
    </View>
  );
}

function Ingredient({ index, text, checked, onPress }: { index: number; text: string; checked: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  // Ticked here, not at home from the start.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!checked || reduceMotion) return;
    pop.setValue(0.6);
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [checked, pop, reduceMotion]);
  return (
    <Pressable
      testID={`chef-ingredient-${index}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={() => {
        setTouched(true);
        onPress();
      }}
      style={({ pressed }) => [styles.row, checked && styles.rowOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        {checked ? (
          <LinearGradient colors={gradient.protein} style={styles.check}>
            <Icon name="checkmark" tint={color.onPrimary} small />
          </LinearGradient>
        ) : (
          <View style={[styles.check, styles.checkOpen]} />
        )}
        {checked && touched ? <TickBurst /> : null}
      </Animated.View>
      <AppText style={[styles.flex, checked && styles.struck]} tone={checked ? 'muted' : 'default'}>
        {text}
      </AppText>
    </Pressable>
  );
}

/** The step under its moving picture, with its times and heats in gold, and what comes after it. */
function StepCard({ text, next, art }: { text: string; next: string | null; art: FoodArtName }) {
  const reduceMotion = useReduceMotion();
  const [slide] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.timing(slide, { toValue: 1, duration: duration.chefStepIn, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [slide, reduceMotion]);
  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [size.sheetSlide / 8, 0] });
  return (
    <Animated.View style={{ opacity: slide, transform: [{ translateX }] }} testID="chef-step">
      <Card>
        <StepScene step={text} dish={art} />
        <AppText variant="title" weight="bold" testID="chef-step-text">
          {stepParts(text).map((part, i) =>
            part.mark ? (
              <AppText key={i} variant="title" weight="bold" tone="accent">
                {part.text}
              </AppText>
            ) : (
              part.text
            ),
          )}
        </AppText>
        {next ? (
          <AppText variant="small" tone="secondary" numberOfLines={1} testID="chef-step-next">
            {copy.chef.nextUp(next)}
          </AppText>
        ) : null}
      </Card>
    </Animated.View>
  );
}

/** Stage 40: shows while the Lock Screen has Chef mode on it, with a dot that breathes (still with Reduce Motion). */
function LivePill() {
  const live = useCookAlongLive();
  const reduceMotion = useReduceMotion();
  const [breath] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!live || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: opacity.muted, duration: duration.cookLive / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: opacity.full, duration: duration.cookLive / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, live, reduceMotion]);
  if (!live) return null;
  return (
    <View style={styles.live} testID="chef-live" accessible accessibilityLabel={Platform.OS === 'android' ? copy.cookAlong.liveAndroid : copy.cookAlong.liveIos} accessibilityHint={copy.cookAlong.liveHint}>
      <Animated.View style={[styles.liveDot, { opacity: breath }]} />
      <Icon name={Platform.OS === 'android' ? 'notifications' : 'lock-closed'} tint={color.gold} small />
      <AppText variant="caption" weight="semibold" tone="gold">
        {Platform.OS === 'android' ? copy.cookAlong.liveAndroid : copy.cookAlong.liveIos}
      </AppText>
    </View>
  );
}

/** The piece of the bar for the step just done, filling up. */
function DoneSegment() {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const grow = Animated.timing(fill, { toValue: 1, duration: duration.slow, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    grow.start();
    return () => grow.stop();
  }, [fill, reduceMotion]);
  return (
    <View style={[styles.segment, styles.segmentTodo]}>
      <Animated.View style={[styles.segmentFill, { transform: [{ scaleX: fill }] }]}>
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
      </Animated.View>
    </View>
  );
}

function Segments({ total, done }: { total: number; done: number }) {
  return (
    <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) =>
        i < done ? (
          <DoneSegment key={i} />
        ) : (
          <View key={i} style={[styles.segment, i === done ? styles.segmentNow : styles.segmentTodo]} />
        ),
      )}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  hero: { gap: spacing.md },
  heroPanel: { alignItems: 'center', borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.borderGold, paddingTop: spacing.xxxl, paddingBottom: spacing.md, overflow: 'hidden' },
  heroTools: { position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  names: { gap: spacing.xxs },
  rankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  shopped: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.touchMin },
  gatherLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowOn: { borderColor: color.protein, backgroundColor: color.proteinSoft },
  check: { width: size.chefCheck, height: size.chefCheck, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  checkOpen: { borderWidth: size.borderWidth, borderColor: color.protein },
  struck: { textDecorationLine: 'line-through' },
  cookHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  readAloud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    paddingHorizontal: spacing.md,
  },
  readAloudOn: { backgroundColor: color.chosen },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  liveDot: { width: size.cookLiveDot, height: size.cookLiveDot, borderRadius: radius.pill, backgroundColor: color.gold },
  heart: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentFill: { flex: 1, borderRadius: radius.pill, overflow: 'hidden', transformOrigin: 'left' },
  segments: { flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: size.chefBar, borderRadius: radius.pill },
  segmentNow: { borderWidth: size.borderWidth, borderColor: color.protein, backgroundColor: color.proteinSoft },
  segmentTodo: { backgroundColor: color.ringTrack },
}));
