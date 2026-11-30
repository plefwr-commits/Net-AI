// A swap's recipe as swipeable steps: ingredients first, then one step per card.

import { useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import type { RecipeResult } from '@core/aiSchemas.ts';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, duration, gutter, radius, size, spacing } from '@/theme/tokens.ts';

export function RecipeSteps({ recipe }: { recipe: RecipeResult }) {
  // Start from the screen width less the gutters, then use the measured width.
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const width = measured > 0 ? measured : Math.max(0, window.width - 2 * gutter);
  const [page, setPage] = useState(0);
  const pages = 1 + recipe.steps.length;

  const onLayout = (e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.width);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View onLayout={onLayout} style={styles.wrap} testID="recipe-steps">
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={duration.scrollThrottle}>
        <View style={[styles.page, { width }]}>
          <View style={styles.card}>
            <AppText variant="small" weight="semibold" tone="accent">
              {copy.swap.ingredients}
            </AppText>
            {recipe.ingredients.map((line, i) => (
              <AppText key={`i-${i}`} variant="body">
                {line}
              </AppText>
            ))}
          </View>
        </View>
        {recipe.steps.map((step, i) => (
          <View key={`s-${i}`} style={[styles.page, { width }]}>
            <View style={styles.card}>
              <AppText variant="small" weight="semibold" tone="accent">
                {copy.swap.step(i + 1, recipe.steps.length)}
              </AppText>
              <AppText variant="bodyLarge">{step}</AppText>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: pages }, (_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i === page ? color.accent : color.border }]} />
        ))}
      </View>
      <AppText variant="caption" tone="muted" align="center">
        {copy.swap.swipeHint}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  page: { paddingRight: spacing.xs },
  card: {
    minHeight: size.recipeCardHeight,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { width: size.pageDot, height: size.pageDot, borderRadius: radius.pill },
});
