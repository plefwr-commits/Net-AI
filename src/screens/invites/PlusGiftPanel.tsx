// Stage 57: on the Plus screen, a month of Plus from an invite. Running: when
// it's on until. Waiting: how many, and a button to start one. Neither: a
// golden link to the invite screen (Plus free for each friend who gets going).

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { giftedUntil, INVITE_GIFT_DAYS, type InviteSnapshot, waitingGifts } from '@core/invites.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { inviteStore, startGift } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { shortDate } from '@/plus/plus.ts';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const iv = copy.invites;

export function PlusGiftPanel({ snapshot, nowMs, paid, busy }: { snapshot: InviteSnapshot | null; nowMs: number; paid: boolean; busy: boolean }) {
  const [started, setStarted] = useState(false);
  const soon = useStore(inviteStore).status === 'soon';
  const until = snapshot ? giftedUntil(snapshot.gifts, nowMs) : null;
  const waiting = snapshot ? waitingGifts(snapshot) : [];
  const first = waiting[0];

  if (until !== null || (first && !paid)) {
    return (
      <FadeIn>
        <View style={styles.panel} testID="plus-gift">
          {started ? <Confetti /> : null}
          <View style={styles.head}>
            <LinearGradient colors={gradient.inviteTicket} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
              <Icon name="gift" tint={color.onPrimary} small />
            </LinearGradient>
            <View style={styles.flex}>
              <AppText weight="semibold" tone="gold">
                {until !== null ? iv.plusGiftTitle : iv.waiting(waiting.length)}
              </AppText>
              <AppText variant="small" tone="secondary" testID="plus-gift-line">
                {until !== null ? (started ? iv.started(shortDate(until)) : iv.plusGiftBody(shortDate(until))) : iv.waitingBody(INVITE_GIFT_DAYS)}
              </AppText>
            </View>
          </View>
          {until === null && first ? (
            <SecondaryButton
              testID="plus-gift-start"
              label={iv.startGift}
              disabled={busy}
              leading={<Icon name="play" tint={color.accent} small />}
              onPress={() =>
                void startGift(first).then((ok) => {
                  if (!ok) return;
                  playHaptic('milestone');
                  setStarted(true);
                })
              }
            />
          ) : null}
        </View>
      </FadeIn>
    );
  }

  if (soon) return null;
  return (
    <Pressable
      testID="plus-invite"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/invite', params: { from: 'plus' } });
      }}
      style={({ pressed }) => [styles.link, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name="ticket" tint={color.ticket} small />
      <AppText variant="small" weight="semibold" tone="gold" style={styles.flex}>
        {iv.plusInvite}
      </AppText>
      <Icon name="chevron-forward" tint={color.ticket} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  panel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.ticketSoft,
    backgroundColor: color.ticketFaint,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: size.inviteAvatar, height: size.inviteAvatar, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderStyle: 'dashed',
    borderColor: color.ticketSoft,
  },
}));
