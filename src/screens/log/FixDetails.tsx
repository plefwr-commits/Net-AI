// "Make it right": the name and the numbers of a scanned meal, to type over.
// The numbers are for the whole plate, as the confirm step showed it. With
// numbers off, only the name is asked.

import { readTypedNumbers } from '@core/typedMeal.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { chosenPortion, type ConfirmChoice, type ConfirmItem, withDetails } from '@/log/foods.ts';

import { type TypedDraft, TypedFields } from './TypedFields.tsx';

/** What's on the confirm step, ready to type over. */
export function draftOf(item: ConfirmItem, choice: ConfirmChoice): TypedDraft {
  const { caloriesPerServing, proteinGPerServing } = chosenPortion(item, choice);
  return { name: item.name, calories: String(Math.round(caloriesPerServing)), protein: String(Math.round(proteinGPerServing * 10) / 10) };
}

export function FixDetails({
  item,
  choice,
  draft,
  onDraft,
  onBack,
  onDone,
}: {
  item: ConfirmItem;
  choice: ConfirmChoice;
  draft: TypedDraft;
  onDraft: (draft: TypedDraft) => void;
  onBack: () => void;
  onDone: (fixed: { item: ConfirmItem; choice: ConfirmChoice }) => void;
}) {
  const numbersOff = useNumbersOff();
  const asWas = draftOf(item, choice);
  // With numbers off, only the name can change.
  const typed = numbersOff ? { ...asWas, name: draft.name } : draft;
  const read = readTypedNumbers(typed.calories, typed.protein);
  const named = draft.name.trim() !== '';
  // A glass of water has no numbers at all, and that can stay as it is.
  const untouched = typed.calories === asWas.calories && typed.protein === asWas.protein;
  const ok = named && (untouched || read.kind === 'ok');
  function done() {
    const portion = chosenPortion(item, choice);
    const numbers = !untouched && read.kind === 'ok' ? { calories: read.calories, proteinG: read.proteinG } : { calories: portion.caloriesPerServing, proteinG: portion.proteinGPerServing };
    onDone(withDetails(item, choice, { name: draft.name, ...numbers }));
  }
  return (
    <Screen key="fix" back={onBack} footer={<PrimaryButton testID="fix-done" label={copy.scan.fixDone} disabled={!ok} onPress={done} />}>
      <ScreenHeader title={copy.scan.fixTitle} line={numbersOff ? copy.scan.fixLineQuiet : copy.scan.fixLine} testID="fix-title" />
      <TypedFields testID="fix" draft={draft} onDraft={onDraft} nameLabel={copy.scan.fixName} numbers={!numbersOff} />
    </Screen>
  );
}
