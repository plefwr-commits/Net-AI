// The fun way to give the basics (Stage 10): spin wheels for the birthday, drag
// rulers for height and weight. Each writes the same draft strings the typed
// fields did, so the Stage 1 rules (setupFlow.ts) are unchanged. Used one per
// card in Setup and all together in the Plan editor.

import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { checkAge } from '@core/eligibility.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { RulerPicker } from '@/components/RulerPicker.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { WheelPicker } from '@/components/WheelPicker.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, readable, size, spacing } from '@/theme/tokens.ts';

import { birthDateOf, INPUT_LIMITS, type SetupDraft, switchUnits } from './setupFlow.ts';

type Update = (update: (prev: SetupDraft) => SetupDraft) => void;

const START = { month: '6', day: '15', yearsAgo: 30, heightIn: 67, heightCm: 170, weightLb: 160, weightKg: 72 } as const;

function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function UnitsField({ draft, onChange }: { draft: SetupDraft; onChange: Update }) {
  return (
    <Segmented
      testID="units"
      options={(['imperial', 'metric'] as const).map((u) => ({ value: u, label: copy.setup.units[u] }))}
      value={draft.unit}
      onChange={(unit) => onChange((prev) => switchUnits(prev, unit))}
    />
  );
}

export function BirthField({ draft, today, onChange }: { draft: SetupDraft; today: LocalDate; onChange: Update }) {
  const thisYear = Number(today.slice(0, 4));
  const picked = draft.birthYear !== '';
  const shown = {
    month: draft.birthMonth || START.month,
    day: draft.birthDay || START.day,
    year: draft.birthYear || String(thisYear - START.yearsAgo),
  };
  const months = copy.monthsLong.map((name, i) => ({ value: String(i + 1), label: name.slice(0, 3) }));
  const days = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
  const years = Array.from({ length: 101 }, (_, i) => String(thisYear - 100 + i)).map((y) => ({ value: y, label: y }));

  // Any wheel picks all three, and the day never runs past the month's end.
  function pick(part: 'month' | 'day' | 'year', value: string) {
    const next = { ...shown, [part]: value };
    const last = daysIn(Number(next.year), Number(next.month));
    if (Number(next.day) > last) next.day = String(last);
    onChange((prev) => ({ ...prev, birthMonth: next.month, birthDay: next.day, birthYear: next.year }));
  }

  const birthDate = picked ? birthDateOf(draft) : null;
  const age = birthDate ? checkAge(birthDate, today) : null;

  return (
    <View style={styles.group}>
      <View style={styles.wheels}>
        <WheelPicker testID="birth-month" items={months} value={shown.month} picked={picked} onChange={(v) => pick('month', v)} accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthMonth}`} />
        <WheelPicker testID="birth-day" items={days} value={shown.day} picked={picked} onChange={(v) => pick('day', v)} accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthDay}`} />
        <WheelPicker testID="birth-year" items={years} value={shown.year} picked={picked} onChange={(v) => pick('year', v)} accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthYear}`} />
      </View>
      <AppText variant="bodyLarge" weight="semibold" tone={age?.ok ? 'accent' : 'muted'} align="center" testID="age-line">
        {age?.ok ? copy.setup.ageLine(age.age) : picked ? ' ' : copy.setup.spinHint}
      </AppText>
    </View>
  );
}

function inchesOf(draft: SetupDraft): number | null {
  if (draft.heightFt.trim() === '') return null;
  return Number(draft.heightFt) * 12 + (Number(draft.heightIn) || 0);
}

export function HeightField({ draft, onChange }: { draft: SetupDraft; onChange: Update }) {
  const imperial = draft.unit === 'imperial';
  const limits = imperial ? INPUT_LIMITS.imperial.heightIn : INPUT_LIMITS.metric.heightCm;
  const value = imperial ? inchesOf(draft) : draft.heightCm.trim() === '' ? null : Math.round(Number(draft.heightCm));
  const shown = value ?? (imperial ? START.heightIn : START.heightCm);
  // A figure that grows with the ruler.
  const grow = (shown - limits.min) / (limits.max - limits.min);
  return (
    <View style={styles.group}>
      <View style={styles.figure}>
        <Ionicons name="body" size={size.stepIcon * (0.5 + grow * 0.5)} color={value === null ? color.textMuted : readable(color.accent)} />
      </View>
      <RulerPicker
        testID={imperial ? 'height-in' : 'height-cm'}
        value={value}
        min={limits.min}
        max={limits.max}
        start={imperial ? START.heightIn : START.heightCm}
        labelEvery={imperial ? 12 : 10}
        format={imperial ? (n) => `${Math.floor(n / 12)}'${n % 12}"` : String}
        tickLabel={imperial ? (n) => `${n / 12}'` : String}
        unit={imperial ? undefined : copy.setup.unitCm}
        hint={copy.setup.slideHint}
        accessibilityLabel={copy.setup.heightLabel}
        onChange={(n) =>
          onChange((prev) =>
            imperial ? { ...prev, heightFt: String(Math.floor(n / 12)), heightIn: String(n % 12) } : { ...prev, heightCm: String(n) },
          )
        }
      />
    </View>
  );
}

export function WeightField({ draft, onChange }: { draft: SetupDraft; onChange: Update }) {
  const imperial = draft.unit === 'imperial';
  const limits = INPUT_LIMITS[draft.unit].weight;
  const typed = Number(draft.weight.replace(',', '.'));
  const value = draft.weight.trim() === '' || !Number.isFinite(typed) ? null : Math.round(typed);
  return (
    <RulerPicker
      testID="weight"
      value={value}
      min={limits.min}
      max={limits.max}
      start={imperial ? START.weightLb : START.weightKg}
      format={String}
      unit={imperial ? copy.setup.unitLb : copy.setup.unitKg}
      hint={copy.setup.slideHint}
      accessibilityLabel={copy.setup.weightLabel}
      onChange={(n) => onChange((prev) => ({ ...prev, weight: String(n) }))}
    />
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.md },
  wheels: { flexDirection: 'row', gap: spacing.sm },
  figure: { height: size.stepIcon, alignItems: 'center', justifyContent: 'flex-end' },
}));
