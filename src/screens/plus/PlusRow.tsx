// Stage 50: Net AI Plus at the top of Settings: what month someone's in and
// their price, a price drop to claim, or (not on Plus) that the price drops
// every month. Tap for the Plus screen.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useNow } from '@/hooks/useNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { usePlus } from '@/plus/plus.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { PlusBadge } from './PlusScreen.tsx';

const p = copy.plus;

export function PlusRow() {
  const view = usePlus(useNow(60_000));
  const line =
    view.active && view.claimable !== null
      ? p.settingsClaim(view.labels[view.claimable])
      : view.active
        ? view.trial
          ? p.settingsTrial
          : p.settingsOn(Math.max(1, view.months), view.labels[view.nextStep ?? view.step ?? 1])
        : p.settingsFree;
  return (
    <Pressable
      testID="settings-plus"
      accessibilityRole="button"
      accessibilityLabel={`${p.name}. ${line}`}
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/plus', params: { from: 'settings' } });
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.plus} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="trending-down" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <View style={styles.title}>
          <AppText weight="extrabold">{p.name}</AppText>
          {view.active ? <PlusBadge /> : null}
        </View>
        <AppText variant="small" tone={view.claimable !== null ? 'energy' : 'muted'} weight={view.claimable !== null ? 'bold' : 'regular'} testID="settings-plus-line">
          {line}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.plus} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchMin,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.plusSoft,
    backgroundColor: color.plusFaint,
    padding: spacing.md,
  },
  icon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: spacing.xxs },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
