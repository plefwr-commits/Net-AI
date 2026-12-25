// Craving Flip: tap a craving, type any craving, or let "Surprise me" land on
// one, and its card turns over to a better version of it that hits the same with
// more protein. It keeps turning, one version after another, with a coin for
// each. Popular cravings flip from the built-in flips (offline, no AI action),
// filtered to how they eat; anything else asks the AI. "Make this" opens the
// recipe and Chef mode; logging it, cooked or not, is the flip made: its coin is
// stamped. "Log the original" logs the craving with no judgement.

import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { RecipeResult, SwapOption, SwapOriginal } from '@core/aiSchemas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';
import { ANY_CRAVING_EMOJI, collectionTotals, CRAVINGS, cravingProgress, cravingsInOrder, type LibraryCraving, matchCraving, suitableFlips } from '@core/flips.ts';
import { riskyDish } from '@core/safeFoods.ts';
import { emptyServerSnapshot, type LibrarySwap, mergeLocal } from '@core/homeSnapshot.ts';
import { XP } from '@core/levels.ts';

import { track } from '@/analytics/index.ts';
import type { FoodArtName } from '@/art/foodArt.ts';
import { cravingArt, foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { DishPanel } from '@/components/DishPanel.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { TextField } from '@/components/TextField.tsx';
import { TurnOver } from '@/components/TurnOver.tsx';
import { useNumbersOff } from '@/calm/calm.ts';
import { copy } from '@/copy/en-US.ts';
import { startChef } from '@/cook/chefSession.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { carefulFood, useFeelGood } from '@/feelGood/feelGood.ts';
import { requestRecipe, requestSwap } from '@/swap/api.ts';
import { closestCravings } from '@/swap/closest.ts';
import { libraryFlip, saveLibraryFlip } from '@/swap/library.ts';
import { surpriseBeat, surprisePath, surprisePick } from '@/swap/surprise.ts';
import { tasteOf } from '@/swap/taste.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

import { CravingTiles } from './CravingTiles.tsx';
import { RecipePreview } from '../cook/RecipePreview.tsx';
import { CravingSide, flipArt, FlipSide, type FlipTag } from './FlipCard.tsx';
import { type FlipCoin, FlipCoins } from './FlipCoins.tsx';
import { type FlipCollected, FlipDone } from './FlipDone.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

interface Flip {
  swapId: string;
  /** The craving as typed, or the tile's name. */
  craving: string;
  /** Goes with the recipe into the cookbook; the screens show the drawing instead. */
  emoji: string;
  original: SwapOriginal;
  options: SwapOption[];
  /** The options shown, by index (built-in flips skip the ones that don't suit the eating style). */
  shown: number[];
  /** A built-in flip: saved when something is logged from it, with its recipes. Null for AI flips. */
  library: LibrarySwap | null;
  /** Typed rather than tapped: a built-in flip of a typed craving offers AI ideas for the exact words. */
  typed: boolean;
}

/** The card's side: the craving, or a flip by its index. */
type Side = 'craving' | number;

type SwapState =
  | { kind: 'input' }
  /** The card: the craving first (for as long as the AI takes), then its flips. */
  | { kind: 'card'; craving: string; art: FoodArtName; flip: Flip | null; side: Side }
  /** The AI couldn't answer: the built-in cravings nearest to what they typed are offered instead. */
  | { kind: 'fallback'; craving: string }
  | { kind: 'limit'; craving: string; scope: AiLimitScope }
  | { kind: 'done'; flip: Flip; art: FoodArtName; option: number; collection: FlipCollected | null };

type RecipeState =
  | { option: number; status: 'loading' }
  | { option: number; status: 'ok'; recipe: RecipeResult }
  | { option: number; status: 'fallback' };

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** The card with the most protein gets a tag, and the one with the most fiber when that's another card. */
function tagsFor(options: SwapOption[], shown: number[]): Map<number, FlipTag> {
  const tags = new Map<number, FlipTag>();
  if (shown.length < 2) return tags;
  const best = (key: 'protein_g' | 'fiber_g') => shown.reduce((a, b) => (options[b][key] > options[a][key] ? b : a), shown[0]);
  const protein = best('protein_g');
  const fiber = best('fiber_g');
  tags.set(protein, 'protein');
  if (fiber !== protein && options[fiber].fiber_g > 0) tags.set(fiber, 'fiber');
  return tags;
}

export function SwapScreen() {
  useTried('power');
  const reduceMotion = useReduceMotion();
  const profile = useProfile();
  const diet = profile?.diet ?? 'any';
  const numbersOff = useNumbersOff();
  const showCalories = profile?.calorieView !== 'protein_only' && !numbersOff;
  const avoid = profile?.avoid ?? [];
  const practices = profile?.practices ?? [];
  const { topics } = useFeelGood();
  // Better help 3: while pregnant, a flip is only ever food that's safe then.
  const careful = profile !== null && carefulFood(profile, topics);
  const data = useHomeData();
  const ops = useOutboxOps();
  const [craving, setCraving] = useState('');
  const [state, setState] = useState<SwapState>({ kind: 'input' });
  const [recipe, setRecipe] = useState<RecipeState | null>(null);
  // Bumped whenever the user moves on, so an AI answer that arrives late is dropped.
  const flipRequest = useRef(0);
  const recipeRequest = useRef(0);
  // Every flip so far (Home's counter, once Home's data is here), and the built-in flips made.
  const merged = mergeLocal(data.server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, deviceTimeZone());
  const flipCount = data.server ? merged.swapCount : null;
  const collected = merged.flipsCollected;
  const progress = new Map(CRAVINGS.map((c) => [c.key, cravingProgress(c, collected.get(c.key), diet, avoid, practices, careful)]));
  const totals = collectionTotals(collected, diet, avoid, practices, careful);

  useEffect(() => {
    track('swap_opened');
  }, []);

  /** The flips of it they've made, when it's a built-in craving. */
  const madeOf = (flip: Flip) => (flip.library?.key ? (collected.get(flip.library.key) ?? new Set<number>()) : null);
  /** The card starts with the first flip they haven't made. */
  const firstSide = (flip: Flip): number => flip.shown.find((i) => !madeOf(flip)?.has(i)) ?? flip.shown[0];

  // The craving shows for a moment, then the card turns by itself.
  const turnUp = useEffectEvent((flip: Flip) => setState((now) => (now.kind === 'card' && now.flip === flip ? { ...now, side: firstSide(flip) } : now)));
  const waiting = state.kind === 'card' && state.side === 'craving' ? state.flip : null;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => turnUp(waiting), waiting.library ? duration.flipHold : 0);
    return () => clearTimeout(timer);
  }, [waiting]);

  const [spin, setSpin] = useState<{ path: readonly LibraryCraving[]; at: number } | null>(null);

  function flipBuiltIn(c: LibraryCraving, typed: string) {
    setSpin(null);
    flipRequest.current += 1;
    const made = libraryFlip(c, typed || c.label.toLowerCase(), diet, avoid, practices, careful);
    if (!made) {
      // None of its flips suit the eating style: the AI follows it instead.
      void flipWithAi(typed || c.label.toLowerCase(), c.emoji);
      return;
    }
    playHaptic('flipStart');
    setRecipe(null);
    const flip: Flip = {
      swapId: made.swap.id,
      craving: made.swap.craving,
      emoji: c.emoji,
      original: made.swap.original,
      options: made.swap.options,
      shown: made.shown,
      library: made.swap,
      typed: typed !== '',
    };
    setState({ kind: 'card', craving: flip.original.name, art: cravingArt(c.key), flip, side: reduceMotion ? firstSide(flip) : 'craving' });
  }

  async function flipWithAi(typed: string, emoji: string) {
    playHaptic('flipStart');
    setRecipe(null);
    setSpin(null);
    const art = foodArtFor(typed);
    setState({ kind: 'card', craving: typed, art, flip: null, side: 'craving' });
    const request = ++flipRequest.current;
    const result = await requestSwap(typed);
    if (request !== flipRequest.current) return;
    const shown = result.status === 'ok' ? result.options.flatMap((o, i) => (careful && riskyDish(o) ? [] : [i])) : [];
    if (result.status === 'ok' && shown.length > 0) {
      const flip: Flip = { swapId: result.swapId, craving: typed, emoji, original: result.original, options: result.options, shown, library: null, typed: true };
      setState({ kind: 'card', craving: typed, art, flip, side: reduceMotion ? shown[0] : 'craving' });
    } else if (result.status === 'limit') setState({ kind: 'limit', craving: typed, scope: result.scope });
    else setState({ kind: 'fallback', craving: typed });
  }

  // "Surprise me": the light hops from tile to tile, slower and slower, and the one it lands on flips.
  const lastSurprise = useRef<string | null>(null);
  const hop = useEffectEvent((now: { path: readonly LibraryCraving[]; at: number }) => {
    if (now.at + 1 === now.path.length) {
      setSpin(null);
      flipBuiltIn(now.path[now.at], '');
      return;
    }
    playHaptic(now.at + 2 === now.path.length ? 'stepDone' : 'tick');
    setSpin({ ...now, at: now.at + 1 });
  });
  useEffect(() => {
    if (!spin) return;
    const timer = setTimeout(() => hop(spin), spin.at + 1 === spin.path.length ? duration.surpriseLand : surpriseBeat(spin.at));
    return () => clearTimeout(timer);
  }, [spin]);

  function surprise() {
    const tiles = cravingsInOrder(profile?.kitchens ?? []);
    const pick = surprisePick(tiles, progress, lastSurprise.current, Math.random);
    if (!pick) return;
    lastSurprise.current = pick.key;
    if (reduceMotion) flipBuiltIn(pick, '');
    else {
      playHaptic('flipStart');
      setSpin({ path: surprisePath(tiles, pick, Math.random), at: 0 });
    }
  }

  function flipTyped() {
    const typed = craving.trim();
    if (typed.length < 2) return;
    const match = matchCraving(typed);
    if (match) flipBuiltIn(match, typed);
    else void flipWithAi(typed, ANY_CRAVING_EMOJI);
  }

  function startOver() {
    setSpin(null);
    flipRequest.current += 1;
    recipeRequest.current += 1;
    setRecipe(null);
    setCraving('');
    setState({ kind: 'input' });
  }

  /** "Just log the original": the craving with its estimate. Not a flip made. */
  function logOriginal(flip: Flip) {
    const meal = logMeal({
      // A built-in craving's numbers are for its own dish, so it logs under that name.
      foodName: flip.library ? flip.original.name : flip.craving,
      portion: flip.original.portion,
      servings: 1,
      caloriesPerServing: flip.original.calories,
      proteinGPerServing: flip.original.protein_g,
      fiberGPerServing: typeof flip.original.fiber_g === 'number' ? flip.original.fiber_g : null,
      isEstimate: true,
      source: 'swap',
      // A built-in flip is only saved once a flip is logged from it.
      swapId: flip.library ? null : flip.swapId,
      swapOption: null,
    });
    if (meal) goHome();
  }

  function logFlip(flip: Flip, option: number, art: FoodArtName) {
    const chosen = flip.options[option];
    // Where this leaves the craving's collection, worked out before the log lands.
    const craving = flip.library?.key ? CRAVINGS.find((c) => c.key === flip.library?.key) : undefined;
    let collection: FlipCollected | null = null;
    if (craving) {
      const before = cravingProgress(craving, collected.get(craving.key), diet, avoid, practices, careful);
      const isNew = !(collected.get(craving.key)?.has(option) ?? false);
      const have = new Set([...(collected.get(craving.key) ?? []), option]);
      collection = {
        craving: craving.label.toLowerCase(),
        label: craving.label,
        made: before.made + (isNew ? 1 : 0),
        total: before.total,
        isNew,
        coins: flip.shown.map((i) => ({ option: i, name: flip.options[i].name, made: have.has(i) })),
      };
    }
    if (flip.library) saveLibraryFlip(flip.library);
    const meal = logMeal({
      foodName: chosen.name,
      portion: chosen.portion,
      servings: 1,
      caloriesPerServing: chosen.calories,
      proteinGPerServing: chosen.protein_g,
      fiberGPerServing: typeof chosen.fiber_g === 'number' ? chosen.fiber_g : null,
      isEstimate: true,
      source: 'swap',
      swapId: flip.swapId,
      swapOption: option,
    });
    if (!meal) return;
    playHaptic('flipDone');
    if (collection?.isNew && collection.made === collection.total) playSound('badge');
    setRecipe(null);
    setState({ kind: 'done', flip, art, option, collection });
  }

  async function openRecipe(flip: Flip, option: number) {
    const cached = flip.library?.recipes[String(option)];
    if (cached) {
      setRecipe({ option, status: 'ok', recipe: cached });
      return;
    }
    setRecipe({ option, status: 'loading' });
    const request = ++recipeRequest.current;
    const result = await requestRecipe(flip.swapId, option);
    if (request !== recipeRequest.current) return;
    setRecipe(result.status === 'ok' ? { option, status: 'ok', recipe: result.recipe } : { option, status: 'fallback' });
  }

  if (state.kind === 'done') {
    const chosen = state.flip.options[state.option];
    return (
      <FlipDone
        art={flipArt(chosen.name, state.art)}
        name={chosen.name}
        ingredients={state.flip.library?.recipes[String(state.option)]?.ingredients}
        xp={XP.swap}
        proteinGain={Math.round(chosen.protein_g - state.flip.original.protein_g)}
        flipNumber={flipCount}
        option={state.option}
        collection={state.collection}
        onHome={goHome}
        onAgain={startOver}
      />
    );
  }

  // The recipe: what it takes, then Chef mode, or straight to the log.
  if (state.kind === 'card' && state.flip && recipe) {
    const { flip, art } = state;
    const option = flip.options[recipe.option];
    const taste = tasteOf(option.gain_line);
    const ready = recipe.status === 'ok' ? recipe.recipe : null;
    const facts = [
      copy.swap.proteinChip(option.protein_g),
      ...(showCalories ? [copy.swap.caloriesChip(option.calories)] : []),
      ...(option.fiber_g > 0 ? [copy.swap.fiberChip(option.fiber_g)] : []),
      ...(ready ? [copy.chef.stepsCount(ready.steps.length)] : []),
    ];
    const cook = () => {
      if (!ready) return;
      const cooked = recipe.option;
      startChef({
        recipe: { name: option.name, emoji: flip.emoji, proteinG: option.protein_g, calories: option.calories, ingredients: ready.ingredients, steps: ready.steps },
        art: flipArt(option.name, art),
        // Cooked it: logging it is the flip itself, with the "Craving flipped!" payoff.
        onMade: () => logFlip(flip, cooked, art),
      });
    };
    return (
      <Screen
        page="recipe"
        back={() => {
          recipeRequest.current += 1;
          setRecipe(null);
        }}
        footer={
          recipe.status === 'fallback' ? (
            <PrimaryButton testID="log-swap" label={copy.swap.logIt} onPress={() => logFlip(flip, recipe.option, art)} />
          ) : (
            <>
              <PrimaryButton
                testID="flip-cook"
                label={copy.chef.cookIt}
                disabled={!ready}
                onPress={cook}
                leading={<Icon name="flame" tint={ready ? color.onPrimary : color.textMuted} />}
              />
              <TextLink testID="log-swap" label={copy.swap.logIt} onPress={() => logFlip(flip, recipe.option, art)} />
            </>
          )
        }
      >
        <DishPanel name={option.name} art={flipArt(option.name, art)} ingredients={ready?.ingredients} />
        <View style={styles.words}>
          <AppText variant="title" weight="bold" accessibilityRole="header">
            {option.name}
          </AppText>
          {taste ? <AppText tone="secondary">{taste}</AppText> : null}
          <AppText variant="small" weight="semibold" tone="protein" testID="flip-facts">
            {facts.join(', ')}
          </AppText>
        </View>
        {recipe.status === 'loading' ? <AppText tone="secondary">{copy.swap.recipeLoading}</AppText> : null}
        {recipe.status === 'fallback' ? (
          <View style={styles.row}>
            <AppText tone="secondary">{copy.swap.recipeFailed}</AppText>
            <TextLink label={copy.common.tryAgain} onPress={() => void openRecipe(flip, recipe.option)} testID="recipe-retry" />
          </View>
        ) : null}
        {ready ? <RecipePreview ingredients={ready.ingredients} steps={ready.steps} testID="flip-recipe" /> : null}
      </Screen>
    );
  }

  // The card.
  if (state.kind === 'card') {
    const { flip, art, side } = state;
    const up = flip !== null && side !== 'craving';
    const tags = flip ? tagsFor(flip.options, flip.shown) : new Map<number, FlipTag>();
    const made = flip ? madeOf(flip) : null;
    const most = flip ? Math.max(flip.original.protein_g, ...flip.shown.map((i) => flip.options[i].protein_g)) : 0;
    const tailored = flip !== null && flip.library !== null && (diet !== 'any' || avoid.length > 0);
    const coins: FlipCoin[] = flip ? flip.shown.map((i) => ({ option: i, name: flip.options[i].name, made: made ? made.has(i) : null })) : [];
    const turnTo = (option: number) => {
      playHaptic('tick');
      setState({ ...state, side: option });
    };
    const another = () => {
      if (!flip || side === 'craving') return;
      turnTo(flip.shown[(flip.shown.indexOf(side) + 1) % flip.shown.length]);
    };
    const many = coins.length > 1;
    return (
      <Screen
        page="card"
        back={startOver}
        leaveID="another-craving"
        footer={
          up ? (
            <FadeIn>
              <PrimaryButton testID="flip-make" label={copy.swap.make} onPress={() => void openRecipe(flip, side)} leading={<Icon name="restaurant" tint={color.onPrimary} />} />
              <TextLink testID="log-original" label={copy.swap.logOriginal} onPress={() => logOriginal(flip)} />
            </FadeIn>
          ) : null
        }
      >
        <View style={styles.words}>
          <AppText variant="title" weight="bold" accessibilityRole="header">
            {up ? copy.swap.flipsHeader(coins.length) : copy.swap.flippingNow}
          </AppText>
          <AppText tone="secondary">{up ? copy.swap.insteadOf(flip.library ? flip.original.name : flip.craving) : copy.swap.shuffleHint}</AppText>
          {tailored ? (
            <AppText variant="small" weight="semibold" tone="accent" testID="flip-tailored">
              {copy.swap.tailored}
            </AppText>
          ) : null}
        </View>
        <TurnOver key={state.craving} side={side} style={styles.card}>
          {(shown: Side) =>
            shown === 'craving' || !flip ? (
              <CravingSide
                art={art}
                name={state.craving}
                line={flip ? `${flip.original.portion}, ${copy.swap.proteinChip(flip.original.protein_g)}` : null}
              />
            ) : (
              <Pressable onPress={many ? another : undefined} accessible={false} style={styles.flex}>
                <FlipSide
                  testID={`flip-side-${shown}`}
                  option={flip.options[shown]}
                  art={flipArt(flip.options[shown].name, art)}
                  ingredients={flip.library?.recipes[String(shown)]?.ingredients}
                  original={flip.original}
                  most={most}
                  tag={tags.get(shown) ?? null}
                  made={made ? made.has(shown) : null}
                  showCalories={showCalories}
                />
              </Pressable>
            )
          }
        </TurnOver>
        {up && many ? (
          <FadeIn style={styles.turning}>
            <FlipCoins coins={coins} showing={side} onPick={turnTo} />
            <SecondaryButton testID="flip-again" label={copy.swap.flipAgain} onPress={another} leading={<Icon name="sync" tint={color.accent} />} />
          </FadeIn>
        ) : null}
        {up && flip.library && flip.typed ? (
          <TextLink testID="ai-more" label={copy.swap.aiMore(flip.craving)} onPress={() => void flipWithAi(flip.craving, flip.emoji)} />
        ) : null}
      </Screen>
    );
  }

  // Pick a craving: tiles for the popular ones, or type any.
  const typed = craving.trim();
  return (
    <Screen
      page="pick"
      close={goHome}
      footer={
        <PrimaryButton
          testID="swap-surprise"
          label={copy.swap.surprise}
          busy={spin !== null}
          busyLabel={copy.swap.surprising}
          onPress={surprise}
          leading={spin ? null : <Icon name="sparkles" tint={color.onPrimary} />}
        />
      }
    >
      <ScreenHeader title={copy.swap.title} line={copy.swap.tagline} />
      {state.kind === 'fallback' || state.kind === 'limit' ? (
        // At the top, where the screen opens again after the shuffle.
        <Card testID="swap-near">
          {state.kind === 'limit' ? (
            <>
              <AppText variant="bodyLarge" weight="semibold" testID="swap-limit">
                {state.scope === 'guest_lifetime' ? copy.swap.limitGuest : copy.swap.limit}
              </AppText>
              {state.scope === 'guest_lifetime' ? (
                <TextLink inline testID="swap-sign-up" label={copy.signIn.signUpLink} onPress={() => router.push('/sign-in')} />
              ) : null}
              <PlusLimitLink inline scope={state.scope} from="swap" />
            </>
          ) : (
            <AppText variant="bodyLarge" weight="semibold" testID="swap-fallback">
              {copy.swap.noneRightNow(state.craving)}
            </AppText>
          )}
          <AppText tone="secondary">{copy.swap.closeTo}</AppText>
          <CravingTiles
            near
            cravings={closestCravings(
              state.craving,
              cravingsInOrder(profile?.kitchens ?? []).filter((c) => suitableFlips(c, diet, avoid, practices, careful).length > 0),
            )}
            progress={progress}
            started={totals.made > 0}
            onPick={(c) => flipBuiltIn(c, '')}
          />
          <TextLink inline testID="try-another" label={copy.swap.tryAnother} onPress={startOver} />
        </Card>
      ) : null}
      <View style={styles.typing}>
        <View style={styles.flex}>
          <TextField
            testID="craving-input"
            value={craving}
            onChangeText={setCraving}
            placeholder={copy.swap.placeholder}
            maxLength={120}
            returnKeyType="go"
            onSubmitEditing={flipTyped}
            accessibilityLabel={copy.swap.prompt}
          />
        </View>
        <Pressable
          testID="swap-button"
          accessibilityRole="button"
          accessibilityLabel={copy.swap.swapIt}
          accessibilityState={{ disabled: typed.length < 2 }}
          aria-disabled={typed.length < 2}
          disabled={typed.length < 2}
          onPress={flipTyped}
          style={[styles.go, typed.length < 2 ? styles.goOff : null]}
        >
          <Icon name="arrow-forward" tint={color.onPrimary} />
        </Pressable>
      </View>
      {totals.made > 0 ? (
        <View style={styles.collection} testID="flip-collection">
          <Icon name="albums" tint={color.accent} small />
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.swap.collectionChip(totals.made, totals.total)}
          </AppText>
        </View>
      ) : null}

      <CravingTiles cravings={cravingsInOrder(profile?.kitchens ?? [])} progress={progress} started={totals.made > 0} loved={profile?.kitchens ?? []} lit={spin ? spin.path[spin.at].key : null} onPick={(c) => flipBuiltIn(c, '')} />

    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  words: { gap: spacing.xxs },
  typing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  go: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: size.borderWidth, borderColor: color.borderGold, backgroundColor: color.chosen },
  goOff: { backgroundColor: color.proteinSoft },
  collection: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  card: { borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface, padding: spacing.md },
  turning: { gap: spacing.md },
  row: { gap: spacing.xs, alignItems: 'flex-start' },
}));
