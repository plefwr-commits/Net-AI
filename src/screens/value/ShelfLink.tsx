// Stage 49: the way into the cheap protein shelf, from Meal ideas, Cart Run
// and the shopping list: a price tag, the name, and what it's for.

import { router } from 'expo-router';

import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';

export function openShelf(): void {
  playHaptic('select');
  router.push('/protein-value');
}

export function ShelfLink({ testID }: { testID: string }) {
  return (
    <LinkRow
      testID={testID}
      icon="pricetag-outline"
      title={copy.value.openShelf}
      line={copy.value.openShelfHint}
      onPress={() => router.push('/protein-value')}
    />
  );
}
