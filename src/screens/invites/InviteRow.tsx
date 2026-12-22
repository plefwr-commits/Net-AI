// Stage 57: "Invite friends" under Plus at the top of Settings, which opens the
// invite screen. Once the invite screen has loaded, it says how many months
// inviting has earned.

import { router } from 'expo-router';

import { rewardsEarned } from '@core/invites.ts';

import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { inviteStore } from '@/invites/invites.ts';
import { useStore } from '@/state/store.ts';

const iv = copy.invites;

export function InviteRow() {
  const { snapshot, status } = useStore(inviteStore);
  if (status === 'soon') return null;
  const earned = snapshot ? rewardsEarned(snapshot) : 0;
  return (
    <LinkRow
      testID="settings-invite"
      icon="ticket-outline"
      iconTone={earned > 0 ? 'accent' : 'default'}
      title={iv.settingsTitle}
      line={earned > 0 ? iv.settingsEarned(earned) : iv.settingsLine}
      lineTone={earned > 0 ? 'accent' : 'secondary'}
      lineTestID="settings-invite-line"
      onPress={() => router.push({ pathname: '/invite', params: { from: 'settings' } })}
    />
  );
}
