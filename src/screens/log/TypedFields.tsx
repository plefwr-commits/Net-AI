// A name, calories and protein to type in: on Type it in, and to make a scan
// right. With `numbers` off only the name is there.

import { View } from 'react-native';

import { readTypedNumbers } from '@core/typedMeal.ts';

import { AppText } from '@/components/AppText.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

export interface TypedDraft {
  name: string;
  calories: string;
  protein: string;
}

export const EMPTY_DRAFT: TypedDraft = { name: '', calories: '', protein: '' };

export function TypedFields({ draft, onDraft, testID, nameLabel, numbers = true }: { draft: TypedDraft; onDraft: (draft: TypedDraft) => void; testID: string; nameLabel?: string; numbers?: boolean }) {
  const { name, calories, protein } = draft;
  const read = readTypedNumbers(calories, protein);
  const note = !numbers ? null : read.kind === 'tooMuch' ? copy.log.typeTooMuch[read.field] : read.kind === 'ok' && read.proteinLooksHigh ? copy.log.typeProteinHigh : null;
  return (
    <>
      <View style={styles.field}>
        {nameLabel ? (
          <AppText variant="small" weight="semibold">
            {nameLabel}
          </AppText>
        ) : null}
        <TextField
          testID={`${testID}-name`}
          value={name}
          onChangeText={(text) => onDraft({ ...draft, name: text })}
          placeholder={nameLabel ? copy.log.typeNameLabel : copy.log.typeNamePlaceholder}
          maxLength={120}
          returnKeyType="next"
          accessibilityLabel={nameLabel ?? copy.log.typeNameLabel}
        />
      </View>
      {numbers ? (
        <View style={styles.row}>
          <View style={styles.half}>
            <AppText variant="small" weight="semibold">
              {copy.log.typeCalories}
            </AppText>
            <NumberField
              testID={`${testID}-calories`}
              value={calories}
              onChangeText={(text) => onDraft({ ...draft, calories: text })}
              placeholder="0"
              suffix={copy.log.typeCaloriesUnit}
              accessibilityLabel={copy.log.typeCalories}
              maxLength={6}
              decimal
            />
          </View>
          <View style={styles.half}>
            <AppText variant="small" weight="semibold">
              {copy.log.typeProtein}
            </AppText>
            <NumberField
              testID={`${testID}-protein`}
              value={protein}
              onChangeText={(text) => onDraft({ ...draft, protein: text })}
              placeholder="0"
              suffix={copy.log.typeProteinUnit}
              accessibilityLabel={copy.log.typeProtein}
              maxLength={5}
              decimal
            />
          </View>
        </View>
      ) : null}
      {note ? (
        <AppText variant="small" tone="secondary" testID={`${testID}-note`}>
          {note}
        </AppText>
      ) : null}
    </>
  );
}

const styles = sheet(() => ({
  field: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, gap: spacing.xs },
}));
