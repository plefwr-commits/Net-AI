// The way into Chef mode from anywhere with a recipe (Stage 15): a glowing
// protein-gradient button, never the amber one (each screen keeps its one).

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function CookItButton({ onPress, label = copy.chef.cookIt, detail, testID }: { onPress: () => void; label?: string; detail?: string; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, { opacity: pressed ? opacity.pressed : opacity.full, transform: [{ scale: pressed ? size.pressScale : 1 }] }]}
    >
      <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fill}>
        <View style={styles.icon}>
          <Icon name="flame" tint={color.protein} />
        </View>
        <View style={styles.flex}>
          <AppText weight="extrabold" tone="onPrimary">
            {label}
          </AppText>
          {detail ? (
            <AppText variant="caption" weight="semibold" tone="onPrimary">
              {detail}
            </AppText>
          ) : null}
        </View>
        <Icon name="chevron-forward" tint={color.onPrimary} />
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.pill,
    shadowColor: color.protein,
    shadowOpacity: opacity.muted,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: 0 },
  },
  fill: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.pill, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  icon: {
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
