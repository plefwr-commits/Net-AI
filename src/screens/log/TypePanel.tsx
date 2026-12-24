// Type it in (Stage 9): a name, calories and protein, for a restaurant menu or a
// label without a barcode. Next goes to the same confirm step as every way in,
// where the one amber button logs it.

import { View } from 'react-native';

import { readTypedNumbers } from '@core/typedMeal.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import { type ConfirmItem, fromTyped } from '@/log/foods.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { type TypedDraft, TypedFields } from './TypedFields.tsx';

/** The draft lives with the screen, so Back from the confirm step keeps what was typed. */
export function TypePanel({ draft, onDraft, onPick }: { draft: TypedDraft; onDraft: (draft: TypedDraft) => void; onPick: (item: ConfirmItem) => void }) {
  const read = readTypedNumbers(draft.calories, draft.protein);
  return (
    <View style={styles.wrap} testID="type-panel">
      <AppText variant="small" tone="secondary">
        {copy.log.typeHint}
      </AppText>
      <TypedFields testID="type" draft={draft} onDraft={onDraft} />
      <PrimaryButton
        testID="type-next"
        label={copy.log.typeNext}
        disabled={read.kind !== 'ok'}
        onPress={() => {
          if (read.kind === 'ok') onPick(fromTyped({ name: draft.name, calories: read.calories, proteinG: read.proteinG }, copy.log.typeDefaultName));
        }}
      />
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
}));
