// Craving Flip (Stage 12): tap a craving tile or type any craving, watch it
// flip, and get better versions that hit the same craving with more protein.
// Popular cravings flip instantly from the built-in flips (offline, no AI
// action), filtered to how the user eats; anything else asks the AI. A card
// opens its recipe; "Flip it!" logs it, then "Craving flipped!" with
// confetti and the XP. "Just log the original" logs the craving with no
// judgement.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { RecipeResult, SwapOption, SwapOriginal } from '@core/aiSchemas.ts';
import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';
import { ANY_CRAVING_EMOJI, collectionTotals, CRAVINGS, cravingProgress, cravingsInOrder, type LibraryCraving, matchCraving } from '@core/flips.ts';
import { emptyServerSnapshot, type LibrarySwap, mergeLocal } from '@core/homeSnapshot.ts';
import { XP } from '@core/levels.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FoodImage } from '@/components/FoodImage.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { startChef } from '@/cook/chefSession.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { requestRecipe, requestSwap } from '@/swap/api.ts';
import { libraryFlip, saveLibraryFlip } from '@/swap/library.ts';
import { color, duration, fontSize, gradient, radius, size, spacing } from '@/theme/tokens.ts';

import { CravingTiles } from './CravingTiles.tsx';
import { CookItButton } from '../cook/CookItButton.tsx';
import { RecipePreview } from '../cook/RecipePreview.tsx';
import { type FlipCollected, FlipDone } from './FlipDone.tsx';
import { FlipShuffle } from './FlipShuffle.tsx';
import { type CardTag, SwapCard } from './SwapCard.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

interface Flip {
  swapId: string;
  /** The craving as typed, or the tile's name. */
  craving: string;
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

type SwapState =
  | { kind: 'input' }
  | { kind: 'shuffling'; craving: string; emoji: string; ready: Flip | null }
  | { kind: 'cards'; flip: Flip }
  | { kind: 'fallback' }
  | { kind: 'limit'; scope: AiLimitScope }
  | { kind: 'done'; flip: Flip; option: number; collection: FlipCollected | null };

type RecipeState =
  | { option: number; status: 'loading' }
  | { option: number; status: 'ok'; recipe: RecipeResult }
  | { option: number; status: 'fallback' };

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** The card with the most protein gets a tag, and the one with the most fiber when that's another card. */
function tagsFor(options: SwapOption[], shown: number[]): Map<number, CardTag> {
  const tags = new Map<number, CardTag>();
  if (shown.length < 2) return tags;
  const best = (key: 'protein_g' | 'fiber_g') => shown.reduce((a, b) => (options[b][key] > options[a][key] ? b : a), shown[0]);
  const protein = best('protein_g');
  const fiber = best('fiber_g');
  tags.set(protein, 'protein');
  if (fiber !== protein && options[fiber].fiber_g > 0) tags.set(fiber, 'fiber');
  return tags;
}

export function SwapScreen() {
  const reduceMotion = useReduceMotion();
  const profile = useProfile();
  const diet = profile?.diet ?? 'any';
  const avoid = profile?.avoid ?? [];
  const practices = profile?.practices ?? [];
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
  const progress = new Map(CRAVINGS.map((c) => [c.key, cravingProgress(c, collected.get(c.key), diet, avoid, practices)]));
  const totals = collectionTotals(collected, diet, avoid, practices);

  useEffect(() => {
    track('swap_opened');
  }, []);

  // A built-in flip is ready at once; the shuffle plays for a beat first.
  useEffect(() => {
    if (state.kind !== 'shuffling' || !state.ready) return;
    const ready = state.ready;
    const timer = setTimeout(() => setState({ kind: 'cards', flip: ready }), duration.flipShuffle);
    return () => clearTimeout(timer);
  }, [state]);

  // "Craving flipped!" heads home on its own.
  useEffect(() => {
    if (state.kind !== 'done') return;
    const mastered = state.collection !== null && state.collection.isNew && state.collection.made === state.collection.total;
    const timer = setTimeout(goHome, mastered ? duration.flipMasteredHold : duration.flipDoneHold);
    return () => clearTimeout(timer);
  }, [state]);

  function flipBuiltIn(c: LibraryCraving, typed: string) {
    flipRequest.current += 1;
    const made = libraryFlip(c, typed || c.label.toLowerCase(), diet, avoid, practices);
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
    setState(reduceMotion ? { kind: 'cards', flip } : { kind: 'shuffling', craving: flip.craving, emoji: c.emoji, ready: flip });
  }

  async function flipWithAi(typed: string, emoji: string) {
    playHaptic('flipStart');
    setRecipe(null);
    setState({ kind: 'shuffling', craving: typed, emoji, ready: null });
    const request = ++flipRequest.current;
    const result = await requestSwap(typed);
    if (request !== flipRequest.current) return;
    if (result.status === 'ok') {
      setState({
        kind: 'cards',
        flip: {
          swapId: result.swapId,
          craving: typed,
          emoji,
          original: result.original,
          options: result.options,
          shown: result.options.map((_, i) => i),
          library: null,
          typed: true,
        },
      });
    } else if (result.status === 'limit') setState({ kind: 'limit', scope: result.scope });
    else setState({ kind: 'fallback' });
  }

  function flipTyped() {
    const typed = craving.trim();
    if (typed.length < 2 || state.kind === 'shuffling') return;
    const match = matchCraving(typed);
    if (match) flipBuiltIn(match, typed);
    else void flipWithAi(typed, ANY_CRAVING_EMOJI);
  }

  function startOver() {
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

  function logFlip(flip: Flip, option: number) {
    const chosen = flip.options[option];
    // Where this leaves the craving's collection, worked out before the log lands.
    const craving = flip.library?.key ? CRAVINGS.find((c) => c.key === flip.library?.key) : undefined;
    let collection: FlipCollected | null = null;
    if (craving) {
      const before = cravingProgress(craving, collected.get(craving.key), diet, avoid, practices);
      const isNew = !(collected.get(craving.key)?.has(option) ?? false);
      collection = { craving: craving.label.toLowerCase(), label: craving.label, made: before.made + (isNew ? 1 : 0), total: before.total, isNew };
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
    setState({ kind: 'done', flip, option, collection });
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
        emoji={state.flip.emoji}
        name={chosen.name}
        xp={XP.swap}
        proteinGain={Math.round(chosen.protein_g - state.flip.original.protein_g)}
        flipNumber={flipCount}
        collection={state.collection}
        onHome={goHome}
      />
    );
  }

  // The recipe view: the flip up top, swipeable steps, then one tap to log.
  if (state.kind === 'cards' && recipe) {
    const flip = state.flip;
    const option = flip.options[recipe.option];
    return (
      <Screen
        glow="swap"
        footer={
          <>
            <PrimaryButton testID="log-swap" label={copy.swap.logIt} onPress={() => logFlip(flip, recipe.option)} />
            <TextLink
              label={copy.swap.back}
              onPress={() => {
                recipeRequest.current += 1;
                setRecipe(null);
              }}
            />
          </>
        }
      >
        <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <FoodImage name={option.name} emoji={flip.emoji} tone="swap" testID="flip-picture" />
          <AppText variant="title" weight="extrabold" tone="onPrimary" accessibilityRole="header">
            {option.name}
          </AppText>
          <AppText weight="bold" tone="onPrimary">
            {option.gain_line}
          </AppText>
          <View style={styles.heroChips}>
            <HeroChip text={copy.swap.proteinChip(option.protein_g)} />
            <HeroChip text={copy.swap.caloriesChip(option.calories)} />
            {option.fiber_g > 0 ? <HeroChip text={copy.swap.fiberChip(option.fiber_g)} /> : null}
          </View>
        </LinearGradient>
        <AppText variant="small" tone="muted">
          {`${copy.swap.versus(flip.library ? flip.original.name : flip.craving)}: ${copy.swap.boost(flip.original.protein_g, option.protein_g)}`}
        </AppText>
        {recipe.status === 'loading' ? <AppText tone="muted">{copy.swap.recipeLoading}</AppText> : null}
        {recipe.status === 'fallback' ? (
          <View style={styles.row}>
            <AppText tone="muted">{copy.swap.recipeFailed}</AppText>
            <TextLink label={copy.common.tryAgain} onPress={() => void openRecipe(flip, recipe.option)} testID="recipe-retry" />
          </View>
        ) : null}
        {recipe.status === 'ok' ? (
          <>
            <CookItButton
              testID="flip-cook"
              detail={copy.chef.stepsCount(recipe.recipe.steps.length)}
              onPress={() => {
                const cooked = recipe.option;
                startChef({
                  recipe: {
                    name: option.name,
                    emoji: flip.emoji,
                    proteinG: option.protein_g,
                    calories: option.calories,
                    ingredients: recipe.recipe.ingredients,
                    steps: recipe.recipe.steps,
                  },
                  // Cooked it: logging it is the flip itself, with the "Craving flipped!" payoff.
                  madeLabel: copy.swap.logIt,
                  onMade: () => logFlip(flip, cooked),
                });
              }}
            />
            <RecipePreview ingredients={recipe.recipe.ingredients} steps={recipe.recipe.steps} testID="flip-recipe" />
          </>
        ) : null}
      </Screen>
    );
  }

  if (state.kind === 'shuffling') {
    return (
      <Screen glow="swap" footer={<TextLink label={copy.swap.back} onPress={startOver} />}>
        <FlipShuffle craving={state.craving} emoji={state.emoji} />
      </Screen>
    );
  }

  // The flips: the craving itself, then a card for each flip.
  if (state.kind === 'cards') {
    const flip = state.flip;
    const tags = tagsFor(flip.options, flip.shown);
    const topProtein = Math.max(flip.original.protein_g, ...flip.shown.map((i) => flip.options[i].protein_g));
    const tailored = flip.library !== null && (diet !== 'any' || avoid.length > 0);
    return (
      <Screen
        glow="swap"
        footer={
          <>
            <TextLink testID="log-original" label={copy.swap.logOriginal} onPress={() => logOriginal(flip)} />
            <TextLink testID="another-craving" label={copy.swap.anotherCraving} onPress={startOver} />
          </>
        }
      >
        <View style={styles.versus} testID="your-craving">
          <View style={styles.versusEmoji}>
            <AppText variant="title" accessibilityElementsHidden importantForAccessibility="no">
              {flip.emoji}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText variant="caption" weight="extrabold" tone="muted">
              {copy.swap.yourCraving.toUpperCase()}
            </AppText>
            <AppText variant="bodyLarge" weight="extrabold">
              {flip.library ? flip.original.name : flip.craving}
            </AppText>
            <AppText variant="small" tone="muted">
              {`${flip.original.portion}, ${copy.swap.cardNumbers(flip.original.calories, flip.original.protein_g)}`}
            </AppText>
          </View>
        </View>
        <View style={styles.flipsHead}>
          <Icon name="sync" tint={color.swap} />
          <AppText variant="title" weight="extrabold" style={styles.flex} accessibilityRole="header">
            {copy.swap.flipsHeader(flip.shown.length)}
          </AppText>
        </View>
        {tailored ? (
          <AppText variant="small" weight="bold" tone="swap" testID="flip-tailored">
            {copy.swap.tailored}
          </AppText>
        ) : null}
        <View style={styles.cards}>
          {flip.shown.map((i, position) => (
            <SwapCard
              key={`${flip.swapId}-${i}`}
              testID={`swap-card-${i}`}
              option={flip.options[i]}
              position={position}
              tag={tags.get(i) ?? null}
              made={flip.library?.key ? (collected.get(flip.library.key)?.has(i) ?? false) : null}
              emoji={flip.emoji}
              baseProtein={flip.original.protein_g}
              topProtein={topProtein}
              onPress={() => void openRecipe(flip, i)}
            />
          ))}
        </View>
        <AppText variant="small" tone="muted" align="center">
          {copy.swap.pickOne}
        </AppText>
        {flip.library && flip.typed ? (
          <View style={styles.center}>
            <TextLink testID="ai-more" label={copy.swap.aiMore(flip.craving)} onPress={() => void flipWithAi(flip.craving, flip.emoji)} />
          </View>
        ) : null}
      </Screen>
    );
  }

  // Pick a craving: tiles for the popular ones, or type any.
  const typed = craving.trim();
  return (
    <Screen
      glow="swap"
      footer={
        <>
          <PrimaryButton testID="swap-button" label={copy.swap.swapIt} disabled={typed.length < 2} onPress={flipTyped} />
          <TextLink label={copy.swap.back} onPress={goHome} />
        </>
      }
    >
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.swap.title}
      </AppText>
      <AppText tone="muted">{copy.swap.tagline}</AppText>
      <View style={styles.chips}>
        <View style={[styles.chip, styles.xpChip]}>
          <Icon name="flash" tint={color.gold} />
          <AppText variant="small" weight="extrabold" tone="gold">
            {copy.swap.xpChip(XP.swap)}
          </AppText>
        </View>
        <View style={[styles.chip, styles.collectionChip]} testID="flip-collection">
          <Icon name="albums" tint={color.accent} />
          <AppText variant="small" weight="extrabold" tone="accent">
            {copy.swap.collectionChip(totals.made, totals.total)}
          </AppText>
        </View>
        {flipCount !== null && flipCount > 0 ? (
          <View style={[styles.chip, styles.countChip]} testID="flip-count">
            <Icon name="sync" tint={color.swap} />
            <AppText variant="small" weight="extrabold" tone="swap">
              {copy.swap.flipsChip(flipCount)}
            </AppText>
          </View>
        ) : null}
      </View>

      <CravingTiles cravings={cravingsInOrder(profile?.kitchens ?? [])} progress={progress} loved={profile?.kitchens ?? []} onPick={(c) => flipBuiltIn(c, '')} />

      <TextInput
        testID="craving-input"
        value={craving}
        onChangeText={setCraving}
        placeholder={copy.swap.placeholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        cursorColor={color.accent}
        maxLength={120}
        returnKeyType="go"
        onSubmitEditing={flipTyped}
        accessibilityLabel={copy.swap.prompt}
        style={styles.input}
      />

      {state.kind === 'fallback' ? (
        <View style={styles.row}>
          <AppText tone="muted">{copy.swap.noneRightNow}</AppText>
          <TextLink testID="try-another" label={copy.swap.tryAnother} onPress={startOver} />
        </View>
      ) : null}

      {state.kind === 'limit' ? (
        <View style={styles.row}>
          <AppText testID="swap-limit">{copy.ai[limitMessageKey(state.scope)]}</AppText>
          {state.scope === 'guest_lifetime' ? (
            <TextLink testID="swap-sign-up" label={copy.signIn.signUpLink} onPress={() => router.push('/sign-in')} />
          ) : null}
          <PlusLimitLink scope={state.scope} from="swap" />
        </View>
      ) : null}
    </Screen>
  );
}

function HeroChip({ text }: { text: string }) {
  return (
    <View style={styles.heroChip}>
      <AppText variant="small" weight="extrabold">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center' },
  input: {
    minHeight: size.inputHeight,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.bodyLarge,
    paddingHorizontal: spacing.md,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  xpChip: { backgroundColor: color.proteinSoft },
  countChip: { backgroundColor: color.swapSoft },
  collectionChip: { backgroundColor: color.accentSoft },
  versus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  versusEmoji: {
    width: size.versusEmoji,
    height: size.versusEmoji,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flipsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cards: { gap: spacing.md },
  row: { gap: spacing.xs, alignItems: 'flex-start' },
  hero: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingTop: spacing.sm },
  heroChip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: color.glass },
});
