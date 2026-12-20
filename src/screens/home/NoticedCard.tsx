// Home's "I noticed something" card (Stage 21): when the app learns something
// new about you, it says so, once, with a tap through to everything it learned.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import type { Insight } from '@/screens/learned/LearnedScreen.tsx';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function NoticedCard({ insight }: { insight: Insight }) {
  return (
    <Pressable
      testID="noticed-card"
      accessibilityRole="button"
      accessibilityHint={copy.learned.noticedSee}
      onPress={() => router.push('/learned')}
      style={({ pressed }) => [styles.card, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.swap} style={styles.icon}>
        <Icon name="bulb" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText variant="small" weight="semibold" tone="swap">
          {copy.learned.noticedTitle}
        </AppText>
        <AppText weight="semibold" testID="noticed-text">
          {insight.text.split('\n')[0]}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.learned.noticedSee}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.swap} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.swap,
    backgroundColor: color.swapSoft,
    padding: spacing.md,
  },
  icon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
