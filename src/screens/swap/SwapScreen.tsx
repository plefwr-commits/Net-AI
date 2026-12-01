// Craving Flip (Swap It before Stage 10): type a craving, get three better versions that hit the same craving.
// The cards load first; a recipe loads only when a card is tapped. One tap logs
// a swap (the counter on Home ticks up). "Just log the original" logs the
// craving as typed, with no judgement.

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { RecipeResult, SwapOption, SwapOriginal } from '@core/aiSchemas.ts';
import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { requestRecipe, requestSwap } from '@/swap/api.ts';
import { color, fontSize, radius, size, spacing } from '@/theme/tokens.ts';

import { RecipeSteps } from './RecipeSteps.tsx';
import { SwapCard } from './SwapCard.tsx';

type SwapState =
  | { kind: 'input' }
  | { kind: 'loading' }
  | { kind: 'cards'; swapId: string; craving: string; original: SwapOriginal; options: SwapOption[] }
  | { kind: 'fallback' }
  | { kind: 'limit'; scope: AiLimitScope };

type RecipeState = { option: number; status: 'loading' } | { option: number; status: 'ok'; recipe: RecipeResult } | { option: number; status: 'fallback' };

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function SwapScreen() {
  const [craving, setCraving] = useState('');
  const [state, setState] = useState<SwapState>({ kind: 'input' });
  const [recipe, setRecipe] = useState<RecipeState | null>(null);

  useEffect(() => {
    track('swap_opened');
  }, []);

  async function swap() {
    const typed = craving.trim();
    if (typed.length < 2) return;
    setRecipe(null);
    setState({ kind: 'loading' });
    const result = await requestSwap(typed);
    if (result.status === 'ok') setState({ kind: 'cards', swapId: result.swapId, craving: typed, original: result.original, options: result.options });
    else if (result.status === 'limit') setState({ kind: 'limit', scope: result.scope });
    else setState({ kind: 'fallback' });
  }

  /** "Just log the original": the craving as typed, with the estimate that came with the swaps. Not a swap made. */
  function logOriginal() {
    if (state.kind !== 'cards') return;
    const meal = logMeal({
      foodName: state.craving,
      portion: state.original.portion,
      servings: 1,
      caloriesPerServing: state.original.calories,
      proteinGPerServing: state.original.protein_g,
      isEstimate: true,
      source: 'swap',
      swapId: state.swapId,
      swapOption: null,
    });
    if (meal) goHome();
  }

  async function openRecipe(option: number) {
    if (state.kind !== 'cards') return;
    setRecipe({ option, status: 'loading' });
    const result = await requestRecipe(state.swapId, option);
    setRecipe(result.status === 'ok' ? { option, status: 'ok', recipe: result.recipe } : { option, status: 'fallback' });
  }

  // The recipe view: swipeable steps, then one tap to log.
  if (state.kind === 'cards' && recipe) {
    const option = state.options[recipe.option];
    return (
      <Screen
        glow="swap"
        footer={
          <>
            <PrimaryButton
              testID="log-swap"
              label={copy.swap.logIt}
              onPress={() => {
                const meal = logMeal({
                  foodName: option.name,
                  portion: option.portion,
                  servings: 1,
                  caloriesPerServing: option.calories,
                  proteinGPerServing: option.protein_g,
                  isEstimate: true,
                  source: 'swap',
                  swapId: state.swapId,
                  swapOption: recipe.option,
                });
                if (meal) goHome();
              }}
            />
            <TextLink label={copy.swap.back} onPress={() => setRecipe(null)} />
          </>
        }
      >
        <AppText variant="title" weight="bold">
          {option.name}
        </AppText>
        <AppText weight="semibold" tone="accent">
          {option.gain_line}
        </AppText>
        <AppText variant="small" tone="muted">
          {`${option.portion}, ${copy.swap.cardNumbers(option.calories, option.protein_g)}`}
        </AppText>
        {recipe.status === 'loading' ? <AppText tone="muted">{copy.swap.recipeLoading}</AppText> : null}
        {recipe.status === 'fallback' ? (
          <View style={styles.row}>
            <AppText tone="muted">{copy.swap.recipeFailed}</AppText>
            <TextLink label={copy.common.tryAgain} onPress={() => void openRecipe(recipe.option)} testID="recipe-retry" />
          </View>
        ) : null}
        {recipe.status === 'ok' ? <RecipeSteps recipe={recipe.recipe} /> : null}
      </Screen>
    );
  }

  // With cards up, picking one is the next step: "Swap it" comes back only
  // when the craving is changed.
  const typed = craving.trim();
  const cardsForTyped = state.kind === 'cards' && state.craving === typed;

  return (
    <Screen
      glow="swap"
      footer={
        <>
          {cardsForTyped ? (
            <TextLink testID="log-original" label={copy.swap.logOriginal} onPress={logOriginal} />
          ) : (
            <PrimaryButton
              testID="swap-button"
              label={copy.swap.swapIt}
              busy={state.kind === 'loading'}
              busyLabel={copy.swap.finding}
              disabled={typed.length < 2}
              onPress={() => void swap()}
            />
          )}
          <TextLink label={copy.swap.back} onPress={goHome} />
        </>
      }
    >
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.swap.title}
      </AppText>
      <AppText tone="muted">{copy.swap.prompt}</AppText>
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
        onSubmitEditing={() => void swap()}
        accessibilityLabel={copy.swap.prompt}
        style={styles.input}
      />

      {state.kind === 'cards' ? (
        <View style={styles.cards}>
          <AppText variant="small" tone="muted">
            {copy.swap.pickOne}
          </AppText>
          {state.options.map((option, i) => (
            <SwapCard key={`${state.swapId}-${i}`} option={option} index={i} onPress={() => void openRecipe(i)} />
          ))}
        </View>
      ) : null}

      {state.kind === 'fallback' ? (
        <View style={styles.row}>
          <AppText tone="muted">{copy.swap.noneRightNow}</AppText>
          <TextLink
            testID="try-another"
            label={copy.swap.tryAnother}
            onPress={() => {
              setCraving('');
              setState({ kind: 'input' });
            }}
          />
        </View>
      ) : null}

      {state.kind === 'limit' ? (
        <View style={styles.row}>
          <AppText testID="swap-limit">{copy.ai[limitMessageKey(state.scope)]}</AppText>
          {state.scope === 'guest_lifetime' ? (
            <TextLink testID="swap-sign-up" label={copy.signIn.signUpLink} onPress={() => router.push('/sign-in')} />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  cards: { gap: spacing.md },
  row: { gap: spacing.xs, alignItems: 'flex-start' },
});
