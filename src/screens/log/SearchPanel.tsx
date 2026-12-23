// Text search over the foods table. Unlimited (not an AI action). What they've
// logged before comes first, straight from the phone, so it's there at once and
// with no signal. When nothing matches, the same words can be typed in by hand.

import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { searchPast, type Usual } from '@core/usuals.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { searchFoods } from '@/log/api.ts';
import type { FoodSearchResult } from '@/log/foods.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, spacing } from '@/theme/tokens.ts';

const DEBOUNCE_MS = 250;
const MIN_QUERY = 2;

/** What every search on Log food shares: their past foods, and typing one in by hand. */
export interface SearchExtras {
  past: readonly Usual[];
  onPast: (food: Usual) => void;
  onType: (name: string) => void;
}

export function SearchPanel({
  onPick,
  past,
  onPast,
  onType,
  autoFocus = false,
  initialQuery = '',
}: SearchExtras & { onPick: (food: FoodSearchResult) => void; autoFocus?: boolean; initialQuery?: string }) {
  const numbersOff = useNumbersOff();
  const [query, setQuery] = useState(initialQuery);
  const [tries, setTries] = useState(0);
  // The latest answer and the words it answers. Results stay up while the next search runs.
  const [answer, setAnswer] = useState<{ q: string; foods: FoodSearchResult[]; offline: boolean } | null>(null);
  const q = query.trim();
  const active = q.length >= MIN_QUERY;
  const results = active ? (answer?.foods ?? []) : [];
  const mine = active ? searchPast(past, q) : [];
  const status: 'idle' | 'searching' | 'done' = !active ? 'idle' : answer?.q === q ? 'done' : 'searching';

  useEffect(() => {
    if (q.length < MIN_QUERY) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const foods = await searchFoods(q);
      if (!stale) setAnswer({ q, foods: foods ?? [], offline: foods === null }); // a newer search replaces this one
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q, tries]);

  return (
    <View style={styles.wrap}>
      <TextField
        testID="search-input"
        value={query}
        onChangeText={setQuery}
        placeholder={copy.log.searchPlaceholder}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={copy.log.modes.search}
      />
      {mine.map((food) => (
        <Pressable
          key={food.key}
          testID={`search-past-${food.key}`}
          accessibilityRole="button"
          accessibilityHint={copy.log.loggedBefore}
          onPress={() => onPast(food)}
          style={({ pressed }) => [styles.row, styles.past, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <View style={styles.words}>
            <AppText variant="body" weight="semibold">
              {food.foodName}
            </AppText>
            <AppText variant="small" tone="secondary">
              {numbersOff ? food.portion : copy.log.perPortion(food.caloriesPerServing, food.proteinGPerServing, food.portion)}
            </AppText>
            <AppText variant="caption" weight="semibold" tone="accent">
              {copy.log.loggedBefore}
            </AppText>
          </View>
          <Icon name="repeat" tint={color.accent} />
        </Pressable>
      ))}
      {status === 'searching' && results.length === 0 ? (
        <AppText variant="small" tone="secondary">
          {copy.log.searching}
        </AppText>
      ) : null}
      {status === 'done' && results.length === 0 ? (
        <View style={styles.none}>
          {answer?.offline ? (
            <>
              <AppText variant="small" tone="secondary" testID="search-offline">
                {copy.log.searchOffline}
              </AppText>
              <TextLink
                inline
                testID="search-retry"
                label={copy.common.tryAgain}
                onPress={() => {
                  setAnswer(null);
                  setTries((n) => n + 1);
                }}
              />
            </>
          ) : mine.length === 0 ? (
            <AppText variant="small" tone="secondary" testID="search-empty">
              {copy.log.noMatches}
            </AppText>
          ) : null}
          <TextLink inline testID="search-type" label={copy.log.addYourself(q)} onPress={() => onType(q)} />
        </View>
      ) : null}
      {results.map((food) => {
        const first = food.portions[0] ?? { label: '100 g', grams: 100 };
        const kcal = Math.round((food.kcalPer100g * first.grams) / 100);
        const protein = Math.round((food.proteinGPer100g * first.grams) / 10) / 10;
        return (
          <Pressable
            key={food.id}
            testID={`search-result-${food.id}`}
            accessibilityRole="button"
            onPress={() => onPick(food)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <AppText variant="body" weight="semibold">
              {food.name}
            </AppText>
            <AppText variant="small" tone="secondary">
              {numbersOff ? first.label : copy.log.perPortion(kcal, protein, first.label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  none: { gap: spacing.xs, alignItems: 'flex-start' },
  past: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.xxs },
  row: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xxs,
  },
}));
