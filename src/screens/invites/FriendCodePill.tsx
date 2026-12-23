// Stage 57: on the first setup screen, a small golden pill. "Got a code from a
// friend?" opens the ticket-opening screen; once a code is waiting on the phone
// it says so, and the month opens when setup is done.

import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';

import { spacedCode } from '@core/invites.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { pendingInvite } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function FriendCodePill() {
  const focused = useIsFocused();
  const [waiting, setWaiting] = useState<string | null>(null);
  useEffect(() => {
    if (!focused) return;
    let live = true;
    void pendingInvite().then((code) => {
      if (live) setWaiting(code);
    });
    return () => {
      live = false;
    };
  }, [focused]);

  return (
    <Pressable
      testID={waiting ? 'friend-code-saved' : 'friend-code'}
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/redeem', params: { from: 'setup-start' } });
      }}
      style={({ pressed }) => [styles.pill, waiting ? styles.saved : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={waiting ? 'checkmark-circle' : 'ticket'} tint={color.ticket} small />
      <AppText variant="small" weight="semibold" tone="gold" style={styles.flex}>
        {waiting ? copy.invites.pendingSaved(spacedCode(waiting)) : copy.invites.haveCode}
      </AppText>
    </Pressable>
  );
}

const styles = sheet(() => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderStyle: 'dashed',
    borderColor: color.ticketSoft,
  },
  saved: { borderStyle: 'solid', backgroundColor: color.ticketFaint },
  flex: { flex: 1 },
}));
