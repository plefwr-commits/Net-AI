// Chef mode (Stage 15): every recipe in the app cooks here, the same way.
//   1. Gather: tick each ingredient as you grab it (a pop and a tick each; all
//      of them lights "Everything's here").
//   2. Cook: one big step at a time with a progress bar, a cheer after each,
//      and a built-in timer whenever a step names a time ("Bake 8 to 10
//      minutes" is an 8:00 timer with +1 min).
//   3. Plated: confetti, "Chef mode: complete!", the dish number and the chef
//      rank it grows, then one tap logs it the way the screen that opened it
//      does (a flip logs as a flip).
// One amber button per stage. Reduce Motion: no slides, pops or confetti.
// Stage 40: while cooking, the step and its timer also show on the Lock Screen
// (a Live Activity on iPhone, a notification on Android), with a "Live" pill here.

import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { chefRank, formatTimer, stepTimerSeconds } from '@core/chef.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { Screen } from '@/components/Screen.tsx';
import { loadHandsFree, setHandsFree, useHandsFree } from '@/cook/chefStore.ts';
import { cookbookSlug, recordCook, setRecipeSaved, totalCooks, useCookbook } from '@/cook/cookbook.ts';
import { type ChefRecipe, chefSessionStore, useChefSession } from '@/cook/chefSession.ts';
import { type CookTimer, setCookAlong, setCookTimer, useCookAlongLive } from '@/cook/cookAlong.ts';
import { addToShoppingList } from '@/cook/shoppingList.ts';
import { cancelTimerAlert, scheduleTimerAlert } from '@/cook/timerAlert.ts';
import { copy } from '@/copy/en-US.ts';
import { currentLanguage, localeTag } from '@/copy/languageState.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useDishPhoto, useMealPhotos } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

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
      madeLabel={session.madeLabel ?? copy.chef.made}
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
  madeLabel,
  onMade,
  homeAfter = false,
}: {
  recipe: ChefRecipe;
  keep?: ChefRecipe;
  atHome?: readonly number[];
  madeLabel: string;
  onMade: () => void;
  homeAfter?: boolean;
}) {
  const [stage, setStage] = useState<Stage>(recipe.ingredients.length > 0 ? 'gather' : 'cook');
  const [have, setHave] = useState<ReadonlySet<number>>(() => new Set(atHome));
  // Stage 18: how many went on the shopping list from here (null: none yet).
  const [shopped, setShopped] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [plated, setPlated] = useState<{ dish: number; rankUp: boolean } | null>(null);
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

  // Stage 40: the Lock Screen follows the cook: each step (its timer starts fresh), then
  // the plated dish. It's gone while gathering and once Chef mode closes.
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
      timer: null,
      plated: stage === 'plated',
    });
  }, [stage, step, total, recipe.name, recipe.proteinG, recipe.steps]);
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
    setStage('plated');
    playHaptic('stepDone');
    playSound('quests');
    // Into the cookbook: the dish counts toward the chef rank, here and on any phone.
    recordCook(keep);
    const dish = dishes + 1;
    const rankUp = chefRank(dishes).key !== chefRank(dish).key;
    if (rankUp) playSound('badge');
    setPlated({ dish, rankUp });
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

  if (stage === 'gather') {
    const all = have.size === recipe.ingredients.length;
    return (
      <Screen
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
        <Hero recipe={recipe} dishes={dishes} saved={saved} onSave={toggleSaved} />
        <View style={styles.gatherHead}>
          <AppText variant="title" weight="bold" style={styles.flex} accessibilityRole="header">
            {copy.chef.gatherTitle}
          </AppText>
          <AppText weight="semibold" tone={all ? 'gold' : 'protein'} testID="chef-gathered">
            {copy.chef.gathered(have.size, recipe.ingredients.length)}
          </AppText>
        </View>
        <Bar fill={recipe.ingredients.length > 0 ? have.size / recipe.ingredients.length : 0} />
        <AppText variant="small" tone={all ? 'gold' : 'muted'} weight={all ? 'bold' : 'regular'} testID="chef-gather-hint">
          {all ? copy.chef.allGathered : copy.chef.gatherHint}
        </AppText>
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

  if (stage === 'cook') {
    const text = recipe.steps[step];
    const seconds = stepTimerSeconds(text);
    const last = step + 1 >= total;
    const cheer =
      step === 0 ? null : total >= 4 && step === Math.floor(total / 2) ? copy.chef.halfway : copy.chef.cheers[(step - 1) % copy.chef.cheers.length];
    return (
      <Screen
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
        {cheer ? (
          <AppText weight="semibold" tone="gold" testID="chef-cheer">
            {cheer}
          </AppText>
        ) : null}
        <StepCard key={step} number={step + 1} text={text} />
        {seconds !== null ? <StepTimer key={`t-${step}`} seconds={seconds} step={text} readAloud={handsFree} /> : null}
      </Screen>
    );
  }

  const rank = plated ? chefRank(plated.dish) : null;
  return (
    <Screen
      close={leave}
      leaveID="chef-close"
      footer={
        <PrimaryButton
          testID="chef-log"
          label={madeLabel}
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
      <View style={styles.plated} testID="chef-plated">
        <Confetti />
        <PlatedPhoto name={recipe.name} />
        <AppText variant="headline" weight="bold" align="center" accessibilityRole="header" testID="chef-done">
          {copy.chef.doneTitle}
        </AppText>
        <AppText variant="bodyLarge" weight="semibold" align="center">
          {recipe.name}
        </AppText>
        {plated && rank ? (
          <View style={styles.rankCard} testID="chef-rank">
            <View style={styles.rankHead}>
              <Icon name="ribbon" tint={color.gold} />
              <AppText weight="semibold" tone="gold" style={styles.flex}>
                {plated.rankUp ? copy.chef.rankUp(copy.chef.rank[rank.key]) : copy.chef.rank[rank.key]}
              </AppText>
              <AppText variant="small" weight="semibold" tone="secondary" testID="chef-dish-number">
                {copy.chef.dishNumber(plated.dish)}
              </AppText>
            </View>
            <Bar fill={rank.progress} gold />
            <AppText variant="small" tone="secondary">
              {rank.next ? copy.chef.toNext(rank.next.dishesToGo, copy.chef.rank[rank.next.key]) : copy.chef.topRank}
            </AppText>
          </View>
        ) : null}
        <AppText weight="semibold" tone="protein" align="center" testID="chef-protein">
          {copy.chef.proteinOnLog(recipe.proteinG)}
        </AppText>
        <Pressable
          testID="chef-save-plated"
          accessibilityRole="switch"
          accessibilityState={{ checked: saved }}
          aria-checked={saved}
          onPress={toggleSaved}
          style={({ pressed }) => [styles.saveRow, saved && styles.saveRowOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name={saved ? 'heart' : 'heart-outline'} tint={color.protein} />
          <AppText weight="semibold" tone="protein">
            {saved ? copy.cookbook.savedHere : copy.cookbook.saveHere}
          </AppText>
        </Pressable>
      </View>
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
        <Icon name={saved ? 'heart' : 'heart-outline'} tint={saved ? color.protein : color.onPrimary} />
      </Animated.View>
    </Pressable>
  );
}

/** A dish just cooked: your photo of it, or an empty frame waiting for one. */
function PlatedPhoto({ name }: { name: string }) {
  const photo = useDishPhoto(name);
  const { keep } = useMealPhotos();
  const snap = () => router.push({ pathname: '/snap', params: { name } });
  if (photo) {
    return (
      <View style={styles.platedPhoto}>
        <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={size.photoHero} testID="chef-plated-picture" />
        {keep ? <TextLink testID="chef-snap-again" label={copy.photos.another} onPress={snap} /> : null}
      </View>
    );
  }
  if (!keep) return null;
  return (
    <Pressable
      testID="chef-snap"
      accessibilityRole="button"
      accessibilityLabel={`${copy.photos.chefTitle}. ${copy.photos.chefDetail}`}
      onPress={snap}
      style={({ pressed }) => [styles.emptyFrame, pressed ? styles.emptyFramePressed : null]}
    >
      <Icon name="camera-outline" tint={color.accent} big />
      <AppText weight="semibold">{copy.photos.chefTitle}</AppText>
      <AppText variant="small" tone="secondary" align="center">
        {copy.photos.chefDetail}
      </AppText>
    </Pressable>
  );
}

function Hero({ recipe, dishes, saved, onSave }: { recipe: ChefRecipe; dishes: number; saved: boolean; onSave: () => void }) {
  const rank = chefRank(dishes);
  const photo = useDishPhoto(recipe.name);
  const tools = (
    <View style={[styles.heroTools, photo ? styles.heroToolsOver : null]}>
      <View style={styles.rankPill} testID="chef-rank-pill">
        <Icon name="ribbon" tint={color.onPrimary} small />
        <AppText variant="caption" weight="semibold" tone="onPrimary">
          {copy.chef.rank[rank.key]}
        </AppText>
      </View>
      <SaveHeart saved={saved} onPress={onSave} testID="chef-save" />
    </View>
  );
  return (
    <PlateView colors={gradient.protein} style={styles.hero}>
      {photo ? (
        <PhotoFrame uri={photo.uri} label={copy.photos.of(recipe.name)} height={size.photoHero} testID="chef-picture">
          {tools}
        </PhotoFrame>
      ) : (
        tools
      )}
      <AppText variant="title" weight="bold" tone="onPrimary" accessibilityRole="header" testID="chef-name">
        {recipe.name}
      </AppText>
      <View style={styles.chips}>
        <HeroChip text={copy.cook.protein(recipe.proteinG)} />
        {recipe.minutes ? <HeroChip text={copy.cook.minutes(recipe.minutes)} /> : null}
        <HeroChip text={copy.cook.calories(recipe.calories)} />
        <HeroChip text={copy.chef.stepsCount(recipe.steps.length)} />
      </View>
    </PlateView>
  );
}

function HeroChip({ text }: { text: string }) {
  return (
    <View style={styles.heroChip}>
      <AppText variant="caption" weight="semibold">
        {text}
      </AppText>
    </View>
  );
}

function Ingredient({ index, text, checked, onPress }: { index: number; text: string; checked: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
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
      onPress={onPress}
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
      </Animated.View>
      <AppText style={[styles.flex, checked && styles.struck]} tone={checked ? 'muted' : 'default'}>
        {text}
      </AppText>
    </Pressable>
  );
}

function StepCard({ number, text }: { number: number; text: string }) {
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
    <Animated.View style={[styles.stepCard, { opacity: slide, transform: [{ translateX }] }]} testID="chef-step">
      <LinearGradient colors={gradient.protein} style={styles.stepOrb}>
        <AppText variant="title" weight="bold" tone="onPrimary">
          {String(number)}
        </AppText>
      </LinearGradient>
      <AppText variant="title" weight="bold" testID="chef-step-text">
        {text}
      </AppText>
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

type TimerState = { status: 'idle' | 'running' | 'paused' | 'done'; remaining: number; endsAt: number | null };

/** A countdown for a step that names a time. It runs by the clock, so it stays right after a pause in the app. */
function StepTimer({ seconds, step, readAloud }: { seconds: number; step: string; readAloud: boolean }) {
  const [timer, setTimer] = useState<TimerState>({ status: 'idle', remaining: seconds, endsAt: null });

  // Stage 17: while it runs, an alert waits for its end in case the phone is locked or the
  // app is in the background; pausing, resetting, changing it or leaving cancels it.
  useEffect(() => {
    if (timer.status !== 'running' || timer.endsAt === null) return;
    const pending = scheduleTimerAlert((timer.endsAt - Date.now()) / 1000, step);
    return () => cancelTimerAlert(pending);
  }, [timer.status, timer.endsAt, step]);

  useEffect(() => {
    if (timer.status !== 'running' || timer.endsAt === null) return;
    const endsAt = timer.endsAt;
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (remaining === 0) {
        setTimer({ status: 'done', remaining: 0, endsAt: null });
        playHaptic('timerDone');
        playSound('quest');
        if (readAloud) Speech.speak(copy.chef.timerDone, { language: localeTag(currentLanguage()) });
      } else setTimer((t) => (t.remaining === remaining ? t : { ...t, remaining }));
    }, duration.chefTimerTick);
    return () => clearInterval(id);
  }, [timer.status, timer.endsAt, readAloud]);

  const start = (remaining: number) => {
    playHaptic('tick');
    setTimer({ status: 'running', remaining, endsAt: Date.now() + remaining * 1000 });
  };
  const pause = () => {
    playHaptic('tick');
    setTimer((t) => ({ status: 'paused', remaining: t.remaining, endsAt: null }));
  };
  const addMinute = () => {
    playHaptic('tick');
    setTimer((t) =>
      t.status === 'running' && t.endsAt !== null
        ? { ...t, remaining: t.remaining + 60, endsAt: t.endsAt + 60_000 }
        : { status: 'running', remaining: t.remaining + 60, endsAt: Date.now() + (t.remaining + 60) * 1000 },
    );
  };

  // Stage 40: the Lock Screen gets each start, pause, extra minute, reset and end (a running
  // timer counts down there by itself, so the seconds aren't sent).
  const cookTimer: CookTimer | null =
    timer.status === 'running' && timer.endsAt !== null
      ? { status: 'running', seconds, endsAt: timer.endsAt }
      : timer.status === 'paused'
        ? { status: 'paused', seconds, remaining: timer.remaining }
        : timer.status === 'done'
          ? { status: 'done', seconds }
          : null;
  useEffect(() => {
    setCookTimer(step, cookTimer);
  });

  const shown = formatTimer(timer.remaining);
  const done = timer.status === 'done';
  return (
    <View style={[styles.timer, done && styles.timerDone]} testID="chef-timer" accessibilityLabel={copy.chef.timerLabel(shown)}>
      <View style={styles.dial}>
        <TimerRing left={done ? 1 : timer.remaining / Math.max(seconds, timer.remaining, 1)} done={done} />
        <Icon name={done ? 'alarm' : 'timer-outline'} tint={done ? color.gold : color.protein} />
        <AppText variant="headline" weight="bold" tone={done ? 'gold' : 'default'} testID="chef-timer-time">
          {shown}
        </AppText>
      </View>
      {done ? (
        <AppText weight="semibold" tone="gold" align="center" testID="chef-timer-done">
          {copy.chef.timerDone}
        </AppText>
      ) : null}
      <View style={styles.timerButtons}>
        {timer.status === 'idle' ? (
          <SecondaryButton testID="chef-timer-start" label={copy.chef.timerStart(formatTimer(seconds))} onPress={() => start(seconds)} />
        ) : timer.status === 'running' ? (
          <SecondaryButton testID="chef-timer-pause" label={copy.chef.timerPause} onPress={pause} />
        ) : timer.status === 'paused' ? (
          <SecondaryButton testID="chef-timer-resume" label={copy.chef.timerResume} onPress={() => start(timer.remaining)} />
        ) : null}
        <View style={styles.timerLinks}>
          <TextLink inline testID="chef-timer-add" label={copy.chef.timerAdd} onPress={addMinute} />
          {timer.status !== 'idle' ? (
            <TextLink
              inline
              testID="chef-timer-reset"
              label={copy.chef.timerReset}
              onPress={() => setTimer({ status: 'idle', remaining: seconds, endsAt: null })}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** The countdown ring: full when the timer is set, shrinking as it runs, gold when it's done. */
function TimerRing({ left, done }: { left: number; done: boolean }) {
  const d = size.chefTimer;
  const stroke = size.chefRing;
  const r = (d - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <Svg width={d} height={d} style={styles.ring} pointerEvents="none">
      <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
      <Circle
        cx={d / 2}
        cy={d / 2}
        r={r}
        stroke={done ? color.gold : color.protein}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={circumference * (1 - Math.max(0, Math.min(1, left)))}
      />
    </Svg>
  );
}

function Bar({ fill, gold = false }: { fill: number; gold?: boolean }) {
  return (
    <View style={styles.bar}>
      <LinearGradient
        colors={gold ? gradient.flame : gradient.protein}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.barFill, { width: `${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%` }]}
      />
    </View>
  );
}

function Segments({ total, done }: { total: number; done: number }) {
  return (
    <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) =>
        i < done ? (
          <LinearGradient key={i} colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.segment} />
        ) : (
          <View key={i} style={[styles.segment, i === done ? styles.segmentNow : styles.segmentTodo]} />
        ),
      )}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  hero: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm },
  heroTools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroToolsOver: { position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm },
  rankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.glass,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  heroChip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: color.glass },
  shopped: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.touchMin },
  gatherHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
    backgroundColor: color.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    paddingHorizontal: spacing.lg,
  },
  saveRowOn: { backgroundColor: color.proteinSoft },
  segments: { flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: size.chefBar, borderRadius: radius.pill },
  segmentNow: { borderWidth: size.borderWidth, borderColor: color.protein, backgroundColor: color.proteinSoft },
  segmentTodo: { backgroundColor: color.ringTrack },
  stepCard: {
    gap: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    backgroundColor: color.surface,
    padding: spacing.xl,
  },
  stepOrb: { width: size.chefStepOrb, height: size.chefStepOrb, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  timer: {
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg,
  },
  timerDone: { borderColor: color.gold, backgroundColor: color.goldSoft },
  dial: { width: size.chefTimer, height: size.chefTimer, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
  timerButtons: { alignSelf: 'stretch', gap: spacing.sm },
  timerLinks: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  bar: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  plated: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.lg },
  platedPhoto: { alignSelf: 'stretch', gap: spacing.xs },
  emptyFrame: {
    alignSelf: 'stretch',
    height: size.photoCard,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderStyle: 'dashed',
    borderColor: color.borderGold,
    backgroundColor: color.surface,
  },
  emptyFramePressed: { backgroundColor: color.surfaceRaised },
  rankCard: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    padding: spacing.lg,
  },
  rankHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
