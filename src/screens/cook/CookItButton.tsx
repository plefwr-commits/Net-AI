// The way into Chef mode from anywhere with a recipe (Stage 15): white with a
// gold edge and a flame, so the screen's one gold button stays the one gold button.

import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function CookItButton({ onPress, label = copy.chef.cookIt, detail, testID }: { onPress: () => void; label?: string; detail?: string; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.fill, pressed ? styles.pressed : null]}
    >
        <View style={styles.icon}>
          <Icon name="flame" tint={color.protein} />
        </View>
        <View style={styles.flex}>
          <AppText weight="semibold">
            {label}
          </AppText>
          {detail ? (
            <AppText variant="caption" tone="secondary">
              {detail}
            </AppText>
          ) : null}
        </View>
        <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  fill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
  },
  pressed: { backgroundColor: color.surfaceRaised, transform: [{ scale: size.pressScale }] },
  icon: {
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.pill,
    backgroundColor: color.accentFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
}));
