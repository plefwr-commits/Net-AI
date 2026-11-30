// Setup step 2: sex, birth date, weight and height on one screen, with the
// unit toggle. The age check runs on Continue, before any user record exists.

import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { track } from '@/analytics/index.ts';
import { ensureGuest } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { appNow } from '@/lib/time.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { spacing } from '@/theme/tokens.ts';

import { BodyFields } from './BodyFields.tsx';
import { setupDraftStore, useSetupDraft } from './draftStore.ts';
import { canContinue, completeAboutYou } from './setupFlow.ts';

export function AboutYouStep() {
  const draft = useSetupDraft();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const today = appNow().date;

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
        <AppText variant="headline" weight="extrabold" accessibilityRole="header">
          {copy.setup.aboutTitle}
        </AppText>
        <AppText tone="muted">{copy.setup.aboutSubtitle}</AppText>
      </View>

      <BodyFields draft={draft} today={today} onChange={(update) => setupDraftStore.set(update)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
});
