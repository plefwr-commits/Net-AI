// Settings: the plan (with its numbers), units, the meal reminder, the account,
// the privacy policy, and Delete account (asks once, then deletes everything).

import { Redirect, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { computeTargets } from '@core/nutrition.ts';
import { paceApplies } from '@core/pace.ts';
import type { UnitPreference } from '@core/types.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { config } from '@/config.ts';
import { copy } from '@/copy/en-US.ts';
import { appNow } from '@/lib/time.ts';
import { useProfile } from '@/profile/profile.ts';
import { deleteAccount, signOut } from '@/settings/account.ts';
import { expoNotifier, openPhoneSettings, resyncReminders, turnOnReminders } from '@/reminders/index.ts';
import { formatTarget } from '@/settings/plan.ts';
import { savePreferences } from '@/settings/preferences.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

const UNITS: UnitPreference[] = ['imperial', 'metric'];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function SettingsScreen() {
  const profile = useProfile();
  const session = useSession();
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [remindersBlocked, setRemindersBlocked] = useState(false);
  const remindersOn = profile?.reminderEnabled === true;

  // Reminders are on here but the phone blocks them: say so.
  useEffect(() => {
    if (!remindersOn) return;
    let active = true;
    void expoNotifier
      .permission()
      .then((p) => {
        if (active) setRemindersBlocked(p === 'denied');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [remindersOn]);

  if (!profile) return <Redirect href="/" />;
  const targets = computeTargets(profile, appNow().date);
  const isGuest = session.isGuest;

  async function save(patch: Parameters<typeof savePreferences>[0]): Promise<boolean> {
    setSaveFailed(false);
    const ok = await savePreferences(patch);
    if (!ok) setSaveFailed(true);
    return ok;
  }

  async function setReminders(on: boolean) {
    if (!(await save({ reminderEnabled: on }))) return;
    if (on) setRemindersBlocked((await turnOnReminders()) === 'blocked');
    else {
      setRemindersBlocked(false);
      void resyncReminders();
    }
  }

  async function onDelete() {
    setDeleting(true);
    setDeleteFailed(false);
    const result = await deleteAccount();
    setDeleting(false);
    if (result === 'deleted') router.replace('/setup/goal');
    else setDeleteFailed(true);
  }

  async function onSignOut() {
    setSigningOut(true);
    await signOut();
    router.replace('/setup/goal');
  }

  if (confirmDelete) {
    return (
      <Screen
        center
        footer={
          <>
            {deleteFailed ? (
              <AppText variant="small" tone="muted" align="center" testID="delete-failed">
                {copy.settings.deleteFailed}
              </AppText>
            ) : null}
            <SecondaryButton
              testID="delete-confirm"
              label={deleting ? copy.settings.deleting : copy.settings.deleteConfirm}
              disabled={deleting}
              onPress={() => void onDelete()}
            />
            <TextLink testID="delete-cancel" label={copy.settings.cancel} disabled={deleting} onPress={() => setConfirmDelete(false)} />
          </>
        }
      >
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.settings.deleteTitle}
        </AppText>
        <AppText tone="muted">{copy.settings.deleteBody}</AppText>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          {isGuest ? <PrimaryButton testID="sign-up" label={copy.settings.signUp} onPress={() => router.push('/sign-in')} /> : null}
          <TextLink label={copy.settings.back} onPress={goBack} />
        </>
      }
    >
      <AppText variant="headline" weight="bold" accessibilityRole="header">
        {copy.settings.title}
      </AppText>

      <View style={styles.section}>
        <AppText variant="small" weight="semibold" tone="muted">
          {copy.settings.planSection}
        </AppText>
        <View style={styles.card} testID="plan-summary">
          <AppText variant="bodyLarge" weight="semibold">
            {copy.setup.goals[profile.goal].label}
          </AppText>
          <AppText>{targets.mode === 'max' ? copy.settings.maxLine(targets.calories) : copy.settings.targetLine(targets.calories)}</AppText>
          <AppText>{copy.settings.proteinLine(targets.proteinG)}</AppText>
          {paceApplies(profile) && profile.targetWeightKg !== null ? (
            <>
              <AppText testID="summary-target">
                {copy.pace.summaryTarget(formatTarget(profile.targetWeightKg, profile.unitPreference), profile.unitPreference === 'imperial' ? copy.setup.unitLb : copy.setup.unitKg)}
              </AppText>
              <AppText>{copy.pace.summaryPace(copy.pace.names[profile.pace])}</AppText>
            </>
          ) : null}
          <TextLink inline testID="edit-plan" label={copy.settings.editPlan} onPress={() => router.push('/settings/plan')} />
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="small" weight="semibold" tone="muted">
          {copy.settings.preferencesSection}
        </AppText>
        <View style={styles.units}>
          <AppText variant="small" weight="semibold">
            {copy.setup.unitsLabel}
          </AppText>
          <Segmented
            testID="settings-units"
            options={UNITS.map((u) => ({ value: u, label: copy.setup.units[u] }))}
            value={profile.unitPreference}
            onChange={(unitPreference) => void save({ unitPreference })}
          />
        </View>
        <Toggle
          testID="reminder-toggle"
          label={copy.settings.reminderLabel}
          detail={copy.settings.reminderDetail}
          value={profile.reminderEnabled}
          onChange={(on) => void setReminders(on)}
        />
        {remindersOn && remindersBlocked ? (
          <View style={styles.group}>
            <AppText variant="small" tone="muted" testID="reminders-blocked">
              {copy.settings.remindersBlocked}
            </AppText>
            <TextLink inline testID="open-phone-settings" label={copy.settings.openPhoneSettings} onPress={openPhoneSettings} />
          </View>
        ) : null}
        {saveFailed ? (
          <AppText variant="small" tone="muted" testID="save-failed">
            {copy.settings.saveFailed}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="small" weight="semibold" tone="muted">
          {copy.settings.accountSection}
        </AppText>
        {isGuest ? (
          <AppText>{copy.settings.guestLine}</AppText>
        ) : (
          <View style={styles.group}>
            <AppText testID="signed-in-as">{session.email ? copy.settings.signedInAs(session.email) : copy.settings.signedIn}</AppText>
            <TextLink inline testID="sign-out" label={copy.settings.signOut} disabled={signingOut} onPress={() => void onSignOut()} />
          </View>
        )}
        <TextLink inline testID="privacy" label={copy.settings.privacy} onPress={() => void WebBrowser.openBrowserAsync(config.privacyPolicyUrl)} />
        <TextLink inline tone="muted" testID="delete-account" label={copy.settings.deleteAccount} onPress={() => setConfirmDelete(true)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  group: { gap: spacing.sm, alignItems: 'flex-start' },
  units: { gap: spacing.sm },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.lg,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
});
