// Home's "I noticed something" card (Stage 21): when the app learns something
// new about you, it says so, once, with a tap through to everything it learned.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { Insight } from '@/screens/learned/LearnedScreen.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function NoticedCard({ insight }: { insight: Insight }) {
  return (
    <Pressable
      testID="noticed-card"
      accessibilityRole="button"
      accessibilityHint={copy.learned.noticedSee}
      onPress={() => {
        playHaptic('select');
        router.push('/learned');
      }}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <IconTile name="bulb-outline" tone="accent" />
      <View style={styles.text}>
        <AppText variant="caption" weight="semibold" tone="accent">
          {copy.learned.noticedTitle}
        </AppText>
        <AppText weight="semibold" testID="noticed-text">
          {insight.text.split('\n')[0]}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.learned.noticedSee}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + spacing.xxs,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  pressed: { backgroundColor: color.surfaceRaised },
  text: { flex: 1, gap: spacing.xxs },
}));
