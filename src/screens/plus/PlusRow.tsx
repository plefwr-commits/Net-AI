// Stage 50: Net AI Plus at the top of Settings: what month someone's in and
// their price, a price drop to claim, or (not on Plus) that the price drops
// every month. Tap for the Plus screen.
// Stage 57: a month from a friend's invite running shows here too.

import { router } from 'expo-router';

import { giftedUntil } from '@core/invites.ts';

import { useSession } from '@/auth/session.ts';
import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { useNow } from '@/hooks/useNow.ts';
import { inviteStore } from '@/invites/invites.ts';
import { shortDate, usePlus } from '@/plus/plus.ts';
import { useStore } from '@/state/store.ts';

import { PlusBadge } from './PlusScreen.tsx';

const p = copy.plus;

export function PlusRow() {
  const nowMs = useNow(60_000);
  const view = usePlus(nowMs);
  const invites = useStore(inviteStore);
  const userId = useSession().userId;
  const gifted = !view.active && invites.snapshot && invites.userId === userId ? giftedUntil(invites.snapshot.gifts, nowMs) : null;
  const line =
    gifted !== null
      ? `${copy.invites.plusGiftTitle}. ${copy.invites.plusGiftBody(shortDate(gifted))}`
      : view.active && view.claimable !== null
      ? p.settingsClaim(view.labels[view.claimable])
      : view.active
        ? view.trial
          ? p.settingsTrial
          : p.settingsOn(Math.max(1, view.months), view.labels[view.nextStep ?? view.step ?? 1])
        : p.settingsFree;
  return (
    <LinkRow
      testID="settings-plus"
      icon="trending-down-outline"
      iconTone={view.claimable !== null ? 'accent' : 'default'}
      title={p.name}
      badge={view.active || gifted !== null ? <PlusBadge /> : null}
      line={line}
      lineTone={view.claimable !== null ? 'accent' : 'secondary'}
      lineTestID="settings-plus-line"
      onPress={() => router.push({ pathname: '/plus', params: { from: 'settings' } })}
    />
  );
}
