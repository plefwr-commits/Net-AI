// Units, sex, the pregnancy question, birth date, weight and height. Shared by
// Setup step 2 and the Plan editor in Settings, so both apply the same rules.

import { StyleSheet, View } from 'react-native';

import { ACTIVITY_LEVELS } from '@core/activity.ts';
import { pregnancyQuestionApplies } from '@core/eligibility.ts';
import type { ActivityLevel, LocalDate, Sex, UnitPreference } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { type IconName } from '@/components/Icon.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { spacing } from '@/theme/tokens.ts';

import { INPUT_LIMITS, needsGoalChange, parseDraft, type SetupDraft, switchUnits } from './setupFlow.ts';

const SEXES: Sex[] = ['female', 'male', 'prefer_not_to_say'];
const UNITS: UnitPreference[] = ['imperial', 'metric'];
const ACTIVITY_ICON: Record<ActivityLevel, IconName> = {
  sitting: 'desktop-outline',
  light: 'walk-outline',
  active: 'footsteps-outline',
  very_active: 'construct-outline',
};

export interface BodyFieldsProps {
  draft: SetupDraft;
  today: LocalDate;
  onChange: (update: (prev: SetupDraft) => SetupDraft) => void;
}

export function BodyFields({ draft, today, onChange }: BodyFieldsProps) {
  const parsed = parseDraft(draft, today);
  const askPregnancy = draft.sex !== null && pregnancyQuestionApplies(draft.sex);
  const mustPickGoal = needsGoalChange(draft);
  const patch = (fields: Partial<SetupDraft>) => onChange((prev) => ({ ...prev, ...fields }));

  const showBirthHint = parsed.issues.includes('birth') && draft.birthYear.length === 4;
  const showWeightHint = parsed.issues.includes('weight') && draft.weight.length > 0;
  const showHeightHint =
    parsed.issues.includes('height') && (draft.unit === 'metric' ? draft.heightCm.length >= 3 : draft.heightFt.length > 0);
  const limits = INPUT_LIMITS[draft.unit];

  return (
    <>
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.setup.unitsLabel}
        </AppText>
        <Segmented
          testID="units"
          options={UNITS.map((u) => ({ value: u, label: copy.setup.units[u] }))}
          value={draft.unit}
          onChange={(unit) => onChange((prev) => switchUnits(prev, unit))}
        />
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.setup.sexLabel}
        </AppText>
        <Segmented
          testID="sex"
          options={SEXES.map((s) => ({ value: s, label: copy.setup.sexOptions[s] }))}
          value={draft.sex}
          onChange={(sex) => patch({ sex, pregnantOrBreastfeeding: pregnancyQuestionApplies(sex) ? draft.pregnantOrBreastfeeding : false })}
        />
      </View>

      {askPregnancy ? (
        <View style={styles.group}>
          <Toggle
            testID="pregnant"
            label={copy.setup.pregnancyQuestion}
            value={draft.pregnantOrBreastfeeding}
            onChange={(pregnantOrBreastfeeding) => patch({ pregnantOrBreastfeeding })}
          />
          {draft.pregnantOrBreastfeeding ? (
            <AppText variant="small" tone="muted">
              {copy.setup.pregnancyDoctorLine}
            </AppText>
          ) : null}
          {mustPickGoal ? (
            <View style={styles.group}>
              <AppText variant="small">{copy.setup.pregnancyPickAnother}</AppText>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SecondaryButton testID="pick-maintain" label={copy.setup.pickMaintain} onPress={() => patch({ goal: 'maintain' })} />
                </View>
                <View style={styles.flex}>
                  <SecondaryButton testID="pick-gain" label={copy.setup.pickGain} onPress={() => patch({ goal: 'gain' })} />
                </View>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.setup.birthLabel}
        </AppText>
        <View style={styles.row}>
          <NumberField
            testID="birth-month"
            width="narrow"
            value={draft.birthMonth}
            onChangeText={(birthMonth) => patch({ birthMonth })}
            placeholder={copy.setup.birthMonth}
            accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthMonth}`}
            maxLength={2}
          />
          <NumberField
            testID="birth-day"
            width="narrow"
            value={draft.birthDay}
            onChangeText={(birthDay) => patch({ birthDay })}
            placeholder={copy.setup.birthDay}
            accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthDay}`}
            maxLength={2}
          />
          <NumberField
            testID="birth-year"
            width="year"
            value={draft.birthYear}
            onChangeText={(birthYear) => patch({ birthYear })}
            placeholder={copy.setup.birthYear}
            accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthYear}`}
            maxLength={4}
          />
        </View>
        {showBirthHint ? (
          <AppText variant="caption" tone="muted">
            {copy.setup.birthHint}
          </AppText>
        ) : null}
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.setup.weightLabel}
        </AppText>
        <NumberField
          testID="weight"
          value={draft.weight}
          onChangeText={(weight) => patch({ weight })}
          placeholder={draft.unit === 'imperial' ? copy.setup.placeholders.weightLb : copy.setup.placeholders.weightKg}
          suffix={draft.unit === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg}
          accessibilityLabel={copy.setup.weightLabel}
          decimal
          maxLength={5}
        />
        {showWeightHint ? (
          <AppText variant="caption" tone="muted">
            {copy.setup.weightHint(limits.weight.min, limits.weight.max, draft.unit === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg)}
          </AppText>
        ) : null}
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.setup.heightLabel}
        </AppText>
        {draft.unit === 'imperial' ? (
          <View style={styles.row}>
            <NumberField
              testID="height-ft"
              value={draft.heightFt}
              onChangeText={(heightFt) => patch({ heightFt })}
              placeholder={copy.setup.placeholders.heightFt}
              suffix={copy.setup.unitFt}
              accessibilityLabel={`${copy.setup.heightLabel} ${copy.setup.unitFt}`}
              maxLength={1}
            />
            <NumberField
              testID="height-in"
              value={draft.heightIn}
              onChangeText={(heightIn) => patch({ heightIn })}
              placeholder={copy.setup.placeholders.heightIn}
              suffix={copy.setup.unitIn}
              accessibilityLabel={`${copy.setup.heightLabel} ${copy.setup.unitIn}`}
              maxLength={2}
            />
          </View>
        ) : (
          <NumberField
            testID="height-cm"
            value={draft.heightCm}
            onChangeText={(heightCm) => patch({ heightCm })}
            placeholder={copy.setup.placeholders.heightCm}
            suffix={copy.setup.unitCm}
            accessibilityLabel={copy.setup.heightLabel}
            maxLength={3}
          />
        )}
        {showHeightHint ? (
          <AppText variant="caption" tone="muted">
            {draft.unit === 'imperial'
              ? copy.setup.heightHintImperial
              : copy.setup.heightHintMetric(INPUT_LIMITS.metric.heightCm.min, INPUT_LIMITS.metric.heightCm.max)}
          </AppText>
        ) : null}
      </View>

      {/* Hidden while pregnant or breastfeeding: their number keeps the Stage 1 factor. */}
      {draft.pregnantOrBreastfeeding && askPregnancy ? null : (
        <View style={styles.group} testID="activity">
          <AppText variant="small" weight="semibold">
            {copy.setup.activityLabel}
          </AppText>
          <AppText variant="caption" tone="muted">
            {copy.setup.activityHint}
          </AppText>
          {ACTIVITY_LEVELS.map((level) => (
            <OptionCard
              key={level}
              testID={`activity-${level}`}
              icon={ACTIVITY_ICON[level]}
              title={copy.setup.activityLevels[level].label}
              detail={copy.setup.activityLevels[level].detail}
              selected={draft.activity === level}
              onPress={() => patch({ activity: level })}
            />
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
