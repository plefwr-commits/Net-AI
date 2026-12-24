// The ways into "Why do I feel like this?": after a low answer on Today and in
// Foods for today, and from the pages of help for feeling tired and for stress.

import { router } from 'expo-router';

import type { FeelGoodDay, FeelGoodDim } from '@core/feelGood.ts';
import { feelsOff } from '@core/why.ts';

import { SecondaryButton } from '@/components/Buttons.tsx';
import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';

export function openWhy(dim?: FeelGoodDim) {
  router.push(dim ? { pathname: '/why', params: { feel: dim } } : '/why');
}

/** Only on a day with a low answer: on a good one there's nothing to ask. */
export function WhyButton({ day, testID }: { day: FeelGoodDay | null; testID: string }) {
  if (feelsOff(day).length === 0) return null;
  return (
    <SecondaryButton
      testID={testID}
      label={copy.why.open}
      onPress={() => {
        playHaptic('select');
        openWhy();
      }}
    />
  );
}

/** A row for a group of links. */
export function WhyRow({ dim, testID }: { dim: FeelGoodDim; testID: string }) {
  return <LinkRow testID={testID} icon="search-outline" title={copy.why.open} line={copy.why.rowLine} onPress={() => openWhy(dim)} />;
}
