// A few heavy days in a row: a kind word and people to talk to, always free. In
// Foods for today and on "Why do I feel like this?".

import { router } from 'expo-router';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { copy } from '@/copy/en-US.ts';

export function RoughPatchCard({ testID }: { /** The page it's on. */ testID: string }) {
  return (
    <Card testID={`${testID}-rough`}>
      <AppText variant="bodyLarge" weight="semibold">
        {copy.feelGood.roughTitle}
      </AppText>
      <AppText tone="secondary">{copy.feelGood.roughLine}</AppText>
      {/* No "from" here: that these days were hard is never part of a usage event. */}
      <SecondaryButton testID={`${testID}-support`} label={copy.feelGood.roughAction} onPress={() => router.push('/support')} />
    </Card>
  );
}
