// Stage 49: the way into the cheap protein shelf, from Meal ideas, Cart Run
// and the shopping list. A gold price tag, the name, and what it's for.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function openShelf(): void {
  playHaptic('select');
  router.push('/protein-value');
}

export function ShelfLink({ testID }: { testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${copy.value.openShelf}. ${copy.value.openShelfHint}`}
      onPress={openShelf}
      style={({ pressed }) => [styles.row, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.value} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.disc}>
        <Icon name="pricetag" tint={color.onPrimary} small />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="extrabold">{copy.value.openShelf}</AppText>
        <AppText variant="small" tone="muted">
          {copy.value.openShelfHint}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.valueGreat} small />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.valueGreatSoft,
    backgroundColor: color.surface,
  },
  disc: { width: size.valueMedal, height: size.valueMedal, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: spacing.xxs },
});
