// Stage 57: a friend's invite link (netai://invite/CODE, or the web link's
// /invite/CODE) opens their golden ticket.

import { useLocalSearchParams } from 'expo-router';

import { RedeemScreen } from '@/screens/invites/RedeemScreen.tsx';

export default function InviteCodeRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  return <RedeemScreen linkCode={typeof code === 'string' ? code : null} />;
}
