// Home's way into the Meal ideas deck: a little fan of cards that says what's
// inside. Not an amber button: What fits next keeps the one on Home.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function IdeasEntry({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      testID="open-ideas"
      accessibilityRole="button"
      accessibilityLabel={`${copy.ideas.homeTitle}. ${copy.ideas.homeDetail}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.fan}>
        <View style={[styles.mini, styles.back]} />
        <View style={styles.mini}>
          <Icon name="restaurant" tint={color.protein} />
        </View>
      </View>
      <View style={styles.text}>
        <AppText variant="bodyLarge" weight="extrabold">
          {copy.ideas.homeTitle}
        </AppText>
        <AppText variant="small" tone="muted">
          {copy.ideas.homeDetail}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.protein} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.proteinSoft,
    overflow: 'hidden',
  },
  fan: { width: size.sourceDot + spacing.sm, height: size.sourceDot + spacing.sm, justifyContent: 'center', alignItems: 'center' },
  mini: {
    position: 'absolute',
    width: size.sourceDot,
    height: size.sourceDot,
    borderRadius: radius.md,
    backgroundColor: color.proteinSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  back: { transform: [{ rotate: `${size.ideaTiltDeg}deg` }, { translateX: spacing.xs }], backgroundColor: color.surfaceHigh },
  text: { flex: 1, gap: spacing.xxs },
});
