// The Plan editor: what the user wants to do, the basics their numbers come
// from, and (Lose and Gain) the target weight and the Pace Dial. Saving
// recalculates the max (or target) and protein and shows the new numbers,
// counting over from the old ones. One amber button: "Save my plan".

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Goal } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { EnergyRings } from '@/components/EnergyRings.tsx';
import { LiquidOrb } from '@/components/LiquidOrb.tsx';
import { PaceDial } from '@/components/PaceDial.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { arrivalWhen, copy } from '@/copy/en-US.ts';
import { appNow } from '@/lib/time.ts';
import { cacheProfile, type Profile, useProfile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { BodyFields } from '@/screens/setup/BodyFields.tsx';
import type { SetupDraft } from '@/screens/setup/setupFlow.ts';
import {
  draftFromProfile,
  isUnchanged,
  nextPlan,
  type PaceDraft,
  paceDraftFromProfile,
  paceSection,
  planFromDraft,
  type PlanSaveResult,
  savePlan,
  switchTargetUnits,
} from '@/settings/plan.ts';
import { duration, spacing, themes } from '@/theme/tokens.ts';

const GOALS: Goal[] = ['lose', 'maintain', 'gain'];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}

export function PlanScreen() {
  const profile = useProfile();
  const [draft, setDraft] = useState<SetupDraft | null>(() => (profile ? draftFromProfile(profile) : null));
  const [paceDraft, setPaceDraft] = useState<PaceDraft | null>(() => (profile ? paceDraftFromProfile(profile) : null));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PlanSaveResult | null>(null);
  const [rejectedShown, setRejectedShown] = useState<string | null>(null);

  if (!profile || !draft || !paceDraft) return <Redirect href="/" />;

  if (result?.status === 'saved') return <Saved result={result} />;

  const today = appNow().date;
  const body = planFromDraft(draft, profile, today);
  // While a field is mid-edit, the dial keeps working from the saved body.
  const bodyForPace: Profile =
    body.status === 'ok' ? body.profile : { ...profile, goal: draft.goal ?? profile.goal, pregnantOrBreastfeeding: draft.pregnantOrBreastfeeding };
  const section = paceSection(bodyForPace, paceDraft, draft.unit, today, profile.targetWeightKg);
  const next = nextPlan(draft, paceDraft, profile, today);
  // Under 18 keeps Save enabled so tapping it explains why nothing can be saved.
  const canSave = next.status === 'blocked_age' || (next.status === 'ok' && !isUnchanged(next.profile, profile));
  const unitLabel = draft.unit === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg;

  // Edits come one at a time from taps and typing, so the values from this render are current.
  const update = (fn: (prev: SetupDraft) => SetupDraft) => {
    setResult(null);
    const updated = fn(draft);
    if (updated.unit !== draft.unit) setPaceDraft({ ...paceDraft, target: switchTargetUnits(paceDraft.target, draft.unit, updated.unit) });
    setDraft(updated);
  };
  const updatePace = (patch: Partial<PaceDraft>) => {
    setResult(null);
    setPaceDraft({ ...paceDraft, ...patch });
  };

  async function onSave() {
    if (!draft || !paceDraft || !profile) return;
    setBusy(true);
    const saved = await savePlan(draft, paceDraft, profile, { today, userId: currentUserId(), saveProfile, cacheProfile, track });
    setBusy(false);
    setResult(saved);
  }

  /** An out-of-range target the user finished typing: recorded once per value. */
  function onTargetDone() {
    if (section.kind === 'open' && section.target === 'out_of_range' && rejectedShown !== paceDraft?.target) {
      setRejectedShown(paceDraft?.target ?? null);
      track('target_weight_rejected');
    }
  }

  return (
    <Screen
      footer={
        <>
          {result?.status === 'blocked_age' ? (
            <AppText variant="small" tone="secondary" align="center" testID="plan-age-blocked">
              {copy.setup.ageBlocked}
            </AppText>
          ) : null}
          {result?.status === 'failed' ? (
            <AppText variant="small" tone="secondary" align="center" testID="plan-failed">
              {copy.setup.connectError}
            </AppText>
          ) : null}
          <PrimaryButton testID="save-plan" label={copy.plan.save} busy={busy} busyLabel={copy.plan.saving} disabled={!canSave} onPress={() => void onSave()} />
          <TextLink label={copy.settings.back} onPress={goBack} />
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.plan.title}
        </AppText>
        <AppText tone="secondary">{copy.plan.subtitle}</AppText>
      </View>
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.plan.whatToDo}
        </AppText>
        <Segmented
          testID="plan-goal"
          options={GOALS.map((g) => ({ value: g, label: copy.setup.goals[g].label }))}
          value={draft.goal}
          onChange={(goal) => update((prev) => ({ ...prev, goal }))}
        />
      </View>
      <BodyFields draft={draft} today={today} onChange={update} />

      {section.kind === 'no_range' ? (
        <AppText tone="secondary" testID="no-target">
          {copy.pace.noTarget}
        </AppText>
      ) : null}

      {section.kind === 'open' ? (
        <View style={styles.pace} testID="pace-section">
          <AppText variant="bodyLarge" weight="semibold">
            {copy.pace.sectionTitle}
          </AppText>
          <View style={styles.group}>
            <AppText variant="small" weight="semibold">
              {copy.pace.targetLabel}
            </AppText>
            <NumberField
              testID="target-weight"
              value={paceDraft.target}
              onChangeText={(target) => updatePace({ target })}
              onDone={onTargetDone}
              placeholder={copy.pace.placeholders[draft.unit]}
              suffix={unitLabel}
              accessibilityLabel={copy.pace.targetLabel}
              decimal
              maxLength={5}
            />
            {section.target === 'out_of_range' ? (
              <AppText variant="caption" tone="secondary" testID="target-range">
                {copy.pace.pickBetween(String(section.range.min), String(section.range.max), unitLabel)}
              </AppText>
            ) : null}
          </View>

          {section.target === 'ok' || section.target === 'reached' ? (
            <>
              <View style={styles.group}>
                <AppText variant="small" weight="semibold">
                  {copy.pace.paceLabel}
                </AppText>
                <PaceDial testID="pace-dial" value={paceDraft.pace} onChange={(pace) => updatePace({ pace })} />
              </View>
              <View style={styles.result} accessible accessibilityLiveRegion="polite" testID="pace-result">
                <View style={styles.number}>
                  <RollingNumber testID="pace-calories" value={section.selected.calories} durationMs={duration.countUp} variant="title" weight="bold" />
                  <AppText tone="secondary">{copy.pace.calUnit}</AppText>
                </View>
                <AppText variant="small" tone="secondary">
                  {bodyForPace.goal === 'gain' ? copy.calories.targetLabel : copy.calories.maxLabel}
                </AppText>
                {section.arrival ? (
                  <AppText weight="semibold" testID="pace-arrival">
                    {copy.pace.arrives(arrivalWhen(section.arrival.part, section.arrival.month, section.arrival.year, Number(today.slice(0, 4))))}
                  </AppText>
                ) : null}
                {section.flattened ? (
                  <AppText variant="small" tone="secondary" testID="pace-floor">
                    {copy.pace.floorSetsPace}
                  </AppText>
                ) : null}
                {section.arrival ? (
                  <AppText variant="caption" tone="secondary">
                    {copy.pace.estimate}
                  </AppText>
                ) : null}
              </View>
            </>
          ) : (
            <AppText variant="small" tone="secondary">
              {copy.pace.enterTarget}
            </AppText>
          )}
        </View>
      ) : null}
    </Screen>
  );
}

function Saved({ result }: { result: Extract<PlanSaveResult, { status: 'saved' }> }) {
  const { before, after } = result;
  const look = themes[result.profile.theme] ?? themes.lime;
  const Visual = result.profile.homeStyle === 'orb' ? LiquidOrb : EnergyRings;
  return (
    <Screen footer={<PrimaryButton testID="plan-done" label={copy.plan.done} onPress={goBack} />}>
      <AppText variant="headline" weight="bold" accessibilityRole="header">
        {copy.plan.savedTitle}
      </AppText>
      {result.change === 'target_reached' ? (
        <AppText testID="target-reached">{copy.pace.reached}</AppText>
      ) : null}
      <View style={styles.reveal} accessible testID="plan-new-numbers">
        <Visual energy={1} protein={1} theme={look}>
          <RollingNumber testID="plan-calories" value={after.calories} from={before.calories} durationMs={duration.countUp} variant="display" weight="bold" align="center" />
          <AppText variant="small" tone="secondary" align="center">
            {after.mode === 'max' ? copy.calories.maxLabel : copy.calories.targetLabel}
          </AppText>
        </Visual>
        <AppText variant="title" weight="bold" tone="protein" align="center">
          {copy.setup.revealProtein(after.proteinG)}
        </AppText>
        <AppText tone="secondary" align="center">
          {copy.plan.was(before.calories, before.proteinG)}
        </AppText>
        {after.floorApplied ? (
          <AppText tone="secondary" align="center">
            {copy.setup.revealWhyFloor}
          </AppText>
        ) : null}
        <AppText variant="small" tone="secondary" align="center">
          {copy.setup.estimatesLine}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  group: { gap: spacing.sm },
  pace: { gap: spacing.lg },
  result: { gap: spacing.xs },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  reveal: { alignItems: 'center', gap: spacing.md },
});
