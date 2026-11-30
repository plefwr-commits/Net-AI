// Setup step 2: sex, birth date, weight and height on one screen, with the
// unit toggle. The age check runs on Continue, before any user record exists.

import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pregnancyQuestionApplies } from '@core/eligibility.ts';
import type { Sex, UnitPreference } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { ensureGuest } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { appNow } from '@/lib/time.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { spacing } from '@/theme/tokens.ts';

import { setupDraftStore, updateDraft, useSetupDraft } from './draftStore.ts';
import { canContinue, completeAboutYou, INPUT_LIMITS, needsGoalChange, parseDraft, switchUnits } from './setupFlow.ts';

const SEXES: Sex[] = ['female', 'male', 'prefer_not_to_say'];
const UNITS: UnitPreference[] = ['imperial', 'metric'];

export function AboutYouStep() {
  const draft = useSetupDraft();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const today = appNow().date;
  const parsed = parseDraft(draft, today);
  const askPregnancy = draft.sex !== null && pregnancyQuestionApplies(draft.sex);
  const mustPickGoal = needsGoalChange(draft);

  const showBirthHint = parsed.issues.includes('birth') && draft.birthYear.length === 4;
  const showWeightHint = parsed.issues.includes('weight') && draft.weight.length > 0;
  const showHeightHint =
    parsed.issues.includes('height') && (draft.unit === 'metric' ? draft.heightCm.length >= 3 : draft.heightFt.length > 0);

  async function onContinue() {
    setBusy(true);
    setFailed(false);
    const result = await completeAboutYou(setupDraftStore.get(), {
      today,
      ensureGuest: async () => ({ userId: (await ensureGuest()).userId }),
      saveProfile,
      cacheProfile,
      track,
    });
    setBusy(false);
    if (result.status === 'blocked_age') router.replace('/setup/not-available');
    else if (result.status === 'done') router.replace('/setup/reveal');
    else if (result.status === 'failed') setFailed(true);
  }

  const limits = INPUT_LIMITS[draft.unit];

  return (
    <Screen
      footer={
        <>
          {failed ? (
            <AppText variant="small" tone="muted" align="center">
              {copy.setup.connectError}
            </AppText>
          ) : null}
          <PrimaryButton
            testID="about-continue"
            label={copy.setup.continue}
            busyLabel={copy.setup.saving}
            busy={busy}
            disabled={!canContinue(draft, today)}
            onPress={onContinue}
          />
          <TextLink label={copy.setup.back} onPress={() => router.back()} />
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="caption" tone="muted">
          {copy.setup.stepCount(2)}
        </AppText>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.setup.aboutTitle}
        </AppText>
        <AppText tone="muted">{copy.setup.aboutSubtitle}</AppText>
      </View>

      <Segmented
        testID="units"
        options={UNITS.map((u) => ({ value: u, label: copy.setup.units[u] }))}
        value={draft.unit}
        onChange={(unit) => setupDraftStore.set((prev) => switchUnits(prev, unit))}
      />

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.setup.sexLabel}
        </AppText>
        <Segmented
          testID="sex"
          options={SEXES.map((s) => ({ value: s, label: copy.setup.sexOptions[s] }))}
          value={draft.sex}
          onChange={(sex) =>
            updateDraft({ sex, pregnantOrBreastfeeding: pregnancyQuestionApplies(sex) ? draft.pregnantOrBreastfeeding : false })
          }
        />
      </View>

      {askPregnancy ? (
        <View style={styles.group}>
          <Toggle
            testID="pregnant"
            label={copy.setup.pregnancyQuestion}
            value={draft.pregnantOrBreastfeeding}
            onChange={(pregnantOrBreastfeeding) => updateDraft({ pregnantOrBreastfeeding })}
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
                  <SecondaryButton testID="pick-maintain" label={copy.setup.pickMaintain} onPress={() => updateDraft({ goal: 'maintain' })} />
                </View>
                <View style={styles.flex}>
                  <SecondaryButton testID="pick-gain" label={copy.setup.pickGain} onPress={() => updateDraft({ goal: 'gain' })} />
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
            onChangeText={(birthMonth) => updateDraft({ birthMonth })}
            placeholder={copy.setup.birthMonth}
            accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthMonth}`}
            maxLength={2}
          />
          <NumberField
            testID="birth-day"
            width="narrow"
            value={draft.birthDay}
            onChangeText={(birthDay) => updateDraft({ birthDay })}
            placeholder={copy.setup.birthDay}
            accessibilityLabel={`${copy.setup.birthLabel} ${copy.setup.birthDay}`}
            maxLength={2}
          />
          <NumberField
            testID="birth-year"
            width="year"
            value={draft.birthYear}
            onChangeText={(birthYear) => updateDraft({ birthYear })}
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
          onChangeText={(weight) => updateDraft({ weight })}
          placeholder={draft.unit === 'imperial' ? copy.setup.placeholders.weightLb : copy.setup.placeholders.weightKg}
          suffix={draft.unit === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg}
          accessibilityLabel={copy.setup.weightLabel}
          decimal
          maxLength={5}
        />
        {showWeightHint ? (
          <AppText variant="caption" tone="muted">
            {copy.setup.weightHint(
              limits.weight.min,
              limits.weight.max,
              draft.unit === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg,
            )}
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
              onChangeText={(heightFt) => updateDraft({ heightFt })}
              placeholder={copy.setup.placeholders.heightFt}
              suffix={copy.setup.unitFt}
              accessibilityLabel={`${copy.setup.heightLabel} ${copy.setup.unitFt}`}
              maxLength={1}
            />
            <NumberField
              testID="height-in"
              value={draft.heightIn}
              onChangeText={(heightIn) => updateDraft({ heightIn })}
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
            onChangeText={(heightCm) => updateDraft({ heightCm })}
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

    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
