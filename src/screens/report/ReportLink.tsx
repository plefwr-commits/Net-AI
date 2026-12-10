// Stage 51: a small way into the report, for Progress and the GLP-1 page.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ReportAudience } from '@core/careReport.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function ReportLink({ label, from, audience, testID }: { label: string; from: string; audience?: ReportAudience; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityHint={copy.report.open}
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/report', params: audience ? { from, for: audience } : { from } });
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.printBand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="document-text" tint={color.onPrimary} small />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="bold">{label}</AppText>
        <AppText variant="caption" tone="muted">
          {copy.report.settingsHint}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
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
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  icon: { width: size.touchMin - spacing.xs, height: size.touchMin - spacing.xs, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: spacing.xxs },
});
