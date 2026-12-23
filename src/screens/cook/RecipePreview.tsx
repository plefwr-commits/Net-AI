// A recipe at a glance (Stage 15): what you'll need and the steps, numbered.
// Chef mode cooks it one step at a time; this is for reading it first.

import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function RecipePreview({ ingredients, steps, testID }: { ingredients: readonly string[]; steps: readonly string[]; testID?: string }) {
  return (
    <View style={styles.card} testID={testID}>
      <AppText variant="small" weight="semibold" tone="protein">
        {copy.cook.ingredients}
      </AppText>
      {ingredients.map((line, i) => (
        <View key={`i-${i}`} style={styles.line}>
          <View style={styles.dot} />
          <AppText variant="small" style={styles.flex}>
            {line}
          </AppText>
        </View>
      ))}
      <AppText variant="small" weight="semibold" tone="protein" style={styles.gap}>
        {copy.cook.steps}
      </AppText>
      {steps.map((line, i) => (
        <View key={`s-${i}`} style={styles.line}>
          <AppText variant="small" weight="semibold" tone="protein" style={styles.number}>
            {String(i + 1)}
          </AppText>
          <AppText variant="small" style={styles.flex}>
            {line}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.xs, borderRadius: radius.lg, backgroundColor: color.surface, padding: spacing.lg },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dot: { width: size.flipDot, height: size.flipDot, borderRadius: radius.pill, backgroundColor: color.protein, marginTop: spacing.sm },
  number: { minWidth: size.iconSm },
  gap: { paddingTop: spacing.sm },
  flex: { flex: 1 },
}));
