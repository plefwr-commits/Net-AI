// Type it in (Stage 9): a name, calories and protein, for a restaurant menu or a
// label without a barcode. Next goes to the same confirm step as every way in,
// where the one amber button logs it.

import { StyleSheet, TextInput, View } from 'react-native';

import { readTypedNumbers } from '@core/typedMeal.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { copy } from '@/copy/en-US.ts';
import { type ConfirmItem, fromTyped } from '@/log/foods.ts';
import { color, fontSize, radius, size, spacing } from '@/theme/tokens.ts';

export interface TypedDraft {
  name: string;
  calories: string;
  protein: string;
}

export const EMPTY_DRAFT: TypedDraft = { name: '', calories: '', protein: '' };

/** The draft lives with the screen, so Back from the confirm step keeps what was typed. */
export function TypePanel({ draft, onDraft, onPick }: { draft: TypedDraft; onDraft: (draft: TypedDraft) => void; onPick: (item: ConfirmItem) => void }) {
  const { name, calories, protein } = draft;
  const setName = (text: string) => onDraft({ ...draft, name: text });
  const setCalories = (text: string) => onDraft({ ...draft, calories: text });
  const setProtein = (text: string) => onDraft({ ...draft, protein: text });
  const read = readTypedNumbers(calories, protein);
  const note = read.kind === 'tooMuch' ? copy.log.typeTooMuch[read.field] : read.kind === 'ok' && read.proteinLooksHigh ? copy.log.typeProteinHigh : null;

  return (
    <View style={styles.wrap} testID="type-panel">
      <AppText variant="small" tone="secondary">
        {copy.log.typeHint}
      </AppText>
      <TextInput
        testID="type-name"
        value={name}
        onChangeText={setName}
        placeholder={copy.log.typeNamePlaceholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        cursorColor={color.accent}
        maxLength={120}
        returnKeyType="next"
        accessibilityLabel={copy.log.typeNameLabel}
        style={styles.input}
      />
      <View style={styles.row}>
        <View style={styles.field}>
          <AppText variant="small" weight="semibold">
            {copy.log.typeCalories}
          </AppText>
          <NumberField
            testID="type-calories"
            value={calories}
            onChangeText={setCalories}
            placeholder="0"
            suffix={copy.log.typeCaloriesUnit}
            accessibilityLabel={copy.log.typeCalories}
            maxLength={6}
            decimal
          />
        </View>
        <View style={styles.field}>
          <AppText variant="small" weight="semibold">
            {copy.log.typeProtein}
          </AppText>
          <NumberField
            testID="type-protein"
            value={protein}
            onChangeText={setProtein}
            placeholder="0"
            suffix={copy.log.typeProteinUnit}
            accessibilityLabel={copy.log.typeProtein}
            maxLength={5}
            decimal
          />
        </View>
      </View>
      {note ? (
        <AppText variant="small" tone="secondary" testID="type-note">
          {note}
        </AppText>
      ) : null}
      <PrimaryButton
        testID="type-next"
        label={copy.log.typeNext}
        disabled={read.kind !== 'ok'}
        onPress={() => {
          if (read.kind === 'ok') onPick(fromTyped({ name, calories: read.calories, proteinG: read.proteinG }, copy.log.typeDefaultName));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  field: { flex: 1, gap: spacing.xs },
  input: {
    minHeight: size.inputHeight,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
});
