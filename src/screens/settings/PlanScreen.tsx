// The Plan editor: what the user wants to do, and the basics their numbers
// come from. Saving recalculates the max (or target) and protein and shows the
// new numbers, counting over from the old ones.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Goal } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Orb } from '@/components/Orb.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { appNow } from '@/lib/time.ts';
import { currentUserId } from '@/auth/session.ts';
import { cacheProfile, useProfile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { BodyFields } from '@/screens/setup/BodyFields.tsx';
import type { SetupDraft } from '@/screens/setup/setupFlow.ts';
import { draftFromProfile, isUnchanged, planFromDraft, type PlanSaveResult, savePlan } from '@/settings/plan.ts';
import { duration, spacing } from '@/theme/tokens.ts';

const GOALS: Goal[] = ['lose', 'maintain', 'gain'];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}

export function PlanScreen() {
  const profile = useProfile();
  const [draft, setDraft] = useState<SetupDraft | null>(() => (profile ? draftFromProfile(profile) : null));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PlanSaveResult | null>(null);

  if (!profile || !draft) return <Redirect href="/" />;

  if (result?.status === 'saved') {
    const { before, after } = result;
    return (
      <Screen footer={<PrimaryButton testID="plan-done" label={copy.plan.done} onPress={goBack} />}>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.plan.savedTitle}
        </AppText>
        <View style={styles.reveal} accessible testID="plan-new-numbers">
          <Orb fill={1}>
            <RollingNumber testID="plan-calories" value={after.calories} from={before.calories} durationMs={duration.countUp} variant="display" weight="bold" align="center" />
            <AppText variant="small" tone="muted" align="center">
              {after.mode === 'max' ? copy.calories.maxLabel : copy.calories.targetLabel}
            </AppText>
          </Orb>
          <AppText variant="bodyLarge" weight="semibold" align="center">
            {copy.setup.revealProtein(after.proteinG)}
          </AppText>
          <AppText tone="muted" align="center">
            {copy.plan.was(before.calories, before.proteinG)}
          </AppText>
          {after.floorApplied ? (
            <AppText tone="muted" align="center">
              {copy.setup.revealWhyFloor}
            </AppText>
          ) : null}
          <AppText variant="small" tone="muted" align="center">
            {copy.setup.estimatesLine}
          </AppText>
        </View>
      </Screen>
    );
  }

  const today = appNow().date;
  const check = planFromDraft(draft, profile, today);
  // Under 18 keeps Save enabled so tapping it explains why nothing can be saved.
  const canSave = check.status === 'blocked_age' || (check.status === 'ok' && !isUnchanged(check.profile, profile));

  const update = (fn: (prev: SetupDraft) => SetupDraft) => {
    setResult(null);
    setDraft((prev) => (prev ? fn(prev) : prev));
  };

  async function onSave() {
    if (!draft || !profile) return;
    setBusy(true);
    const saved = await savePlan(draft, profile, { today, userId: currentUserId(), saveProfile, cacheProfile });
    setBusy(false);
    setResult(saved);
  }

  return (
    <Screen
      footer={
        <>
          {result?.status === 'blocked_age' ? (
            <AppText variant="small" tone="muted" align="center" testID="plan-age-blocked">
              {copy.setup.ageBlocked}
            </AppText>
          ) : null}
          {result?.status === 'failed' ? (
            <AppText variant="small" tone="muted" align="center" testID="plan-failed">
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
        <AppText tone="muted">{copy.plan.subtitle}</AppText>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  group: { gap: spacing.sm },
  reveal: { alignItems: 'center', gap: spacing.md },
});
