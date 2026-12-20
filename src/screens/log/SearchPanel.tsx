// Text search over the foods table. Unlimited (not an AI action).

import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { searchFoods } from '@/log/api.ts';
import type { FoodSearchResult } from '@/log/foods.ts';
import { color, fontSize, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const DEBOUNCE_MS = 250;
const MIN_QUERY = 2;

export function SearchPanel({ onPick, autoFocus = false, initialQuery = '' }: { onPick: (food: FoodSearchResult) => void; autoFocus?: boolean; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  // The latest answer and the words it answers. Results stay up while the next search runs.
  const [answer, setAnswer] = useState<{ q: string; foods: FoodSearchResult[] } | null>(null);
  const q = query.trim();
  const active = q.length >= MIN_QUERY;
  const results = active ? (answer?.foods ?? []) : [];
  const status: 'idle' | 'searching' | 'done' = !active ? 'idle' : answer?.q === q ? 'done' : 'searching';

  useEffect(() => {
    if (q.length < MIN_QUERY) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const foods = await searchFoods(q);
      if (!stale) setAnswer({ q, foods }); // a newer search replaces this one
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q]);

  return (
    <View style={styles.wrap}>
      <TextInput
        testID="search-input"
        value={query}
        onChangeText={setQuery}
        placeholder={copy.log.searchPlaceholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        cursorColor={color.accent}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={copy.log.modes.search}
        style={styles.input}
      />
      {status === 'searching' && results.length === 0 ? (
        <AppText variant="small" tone="secondary">
          {copy.log.searching}
        </AppText>
      ) : null}
      {status === 'done' && results.length === 0 ? (
        <AppText variant="small" tone="secondary" testID="search-empty">
          {copy.log.noMatches}
        </AppText>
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
              {copy.log.perPortion(kcal, protein, first.label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  input: {
    minHeight: size.inputHeight,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
  row: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xxs,
  },
});
