// The way to her gentle week from the pages of her moves and her plates.

import { router } from 'expo-router';

import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';

export function GentleWeekRow({ testID }: { testID: string }) {
  return <LinkRow testID={testID} icon="calendar-clear-outline" title={copy.gentleWeek.title} line={copy.gentleWeek.rowLine} onPress={() => router.push('/gentle-week')} />;
}
