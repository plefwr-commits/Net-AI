// Make it yours (Stage 11), from Settings: change the first name, what matters
// most, how you eat and (Stage 53) the kitchens you love. Saved together with
// one amber button.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Kitchen } from '@core/kitchens.ts';
import { type Avoid, cleanName, type Diet, type Focus, type Practice } from '@core/personal.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useProfile } from '@/profile/profile.ts';
import { KitchensField } from '@/screens/setup/KitchensField.tsx';
import { EatingField, FocusField, NameField } from '@/screens/setup/PersonalFields.tsx';
import { savePreferences } from '@/settings/preferences.ts';
import { spacing } from '@/theme/tokens.ts';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}

export function PersonalScreen() {
  const profile = useProfile();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [focus, setFocus] = useState<Focus | null>(profile?.focus ?? null);
  const [diet, setDiet] = useState<Diet>(profile?.diet ?? 'any');
  const [avoid, setAvoid] = useState<Avoid[]>(profile?.avoid ?? []);
  const [practices, setPractices] = useState<Practice[]>(profile?.practices ?? []);
  const [kitchens, setKitchens] = useState<Kitchen[]>(profile?.kitchens ?? []);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!profile) return <Redirect href="/" />;

  const changed =
    cleanName(name) !== profile.displayName ||
    focus !== profile.focus ||
    diet !== profile.diet ||
    avoid.join(',') !== profile.avoid.join(',') ||
    practices.join(',') !== profile.practices.join(',') ||
    kitchens.join(',') !== profile.kitchens.join(',');

  async function save() {
    setBusy(true);
    setFailed(false);
    const ok = await savePreferences({ displayName: cleanName(name), focus, diet, avoid, practices, kitchens });
    setBusy(false);
    if (!ok) {
      setFailed(true);
      return;
    }
    playHaptic('stepDone');
    track('personal_set', { named: cleanName(name) !== null, focus: focus ?? 'none', diet, avoid: avoid.length, practices: practices.join(',') || 'none', kitchens: kitchens.join(',') || 'none' });
    goBack();
  }

  return (
    <Screen
      footer={
        <>
          {failed ? (
            <AppText variant="small" tone="secondary" align="center" testID="personal-failed">
              {copy.personal.saveFailed}
            </AppText>
          ) : null}
          <PrimaryButton testID="save-personal" label={copy.personal.save} busy={busy} busyLabel={copy.personal.saving} disabled={!changed} onPress={save} />
          <TextLink label={copy.settings.back} onPress={goBack} />
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="headline" weight="bold" accessibilityRole="header">
          {copy.personal.title}
        </AppText>
        <AppText tone="secondary">{copy.personal.subtitle}</AppText>
      </View>
      <View style={styles.section}>
        <SectionLabel>{copy.personal.nameLabel}</SectionLabel>
        <NameField value={name} onChange={setName} />
      </View>
      <View style={styles.section}>
        <SectionLabel>{copy.setup.cards.focus.title}</SectionLabel>
        <FocusField value={focus} onChange={setFocus} />
      </View>
      <View style={styles.section}>
        <SectionLabel>{copy.setup.cards.eating.title}</SectionLabel>
        <EatingField diet={diet} avoid={avoid} practices={practices} onDiet={setDiet} onAvoid={setAvoid} onPractices={setPractices} />
      </View>
      <View style={styles.section}>
        <SectionLabel>{copy.kitchens.label}</SectionLabel>
        <AppText variant="small" tone="secondary">
          {copy.kitchens.hint}
        </AppText>
        <KitchensField kitchens={kitchens} onChange={setKitchens} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  section: { gap: spacing.sm },
});
