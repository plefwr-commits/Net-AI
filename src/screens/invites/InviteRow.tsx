// Stage 57: "Invite friends" under Plus at the top of Settings, a small golden
// ticket that opens the invite screen. Once the invite screen has loaded, it
// says how many months inviting has earned.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { rewardsEarned } from '@core/invites.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { inviteStore } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useStore } from '@/state/store.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const iv = copy.invites;

export function InviteRow() {
  const snapshot = useStore(inviteStore).snapshot;
  const earned = snapshot ? rewardsEarned(snapshot) : 0;
  const line = earned > 0 ? iv.settingsEarned(earned) : iv.settingsLine;
  return (
    <Pressable
      testID="settings-invite"
      accessibilityRole="button"
      accessibilityLabel={`${iv.settingsTitle}. ${line}`}
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/invite', params: { from: 'settings' } });
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.inviteTicket} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="ticket" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="extrabold">{iv.settingsTitle}</AppText>
        <AppText variant="small" tone={earned > 0 ? 'gold' : 'muted'} weight={earned > 0 ? 'bold' : 'regular'} testID="settings-invite-line">
          {line}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.ticket} />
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
    borderColor: color.ticketSoft,
    backgroundColor: color.ticketFaint,
    padding: spacing.md,
  },
  icon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: spacing.xxs },
});
