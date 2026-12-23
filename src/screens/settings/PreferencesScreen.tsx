// Settings > Language and units: the app's language, pounds or kilos, how much a
// workout adds to the day, and steps and sleep from the phone's health app.

import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { toAppDay } from '@core/days.ts';
import type { UnitPreference } from '@core/types.ts';
import { BURN_SHARE_OPTIONS, DEFAULT_BURN_SHARE } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { LANGUAGE_CHOICES, recentLanguageSwitch, setLanguageChoice, useLanguage } from '@/copy/language.ts';
import { connectHealth, disconnectHealth, useHealth } from '@/health/health.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useProfile } from '@/profile/profile.ts';
import { sourceName } from '@/screens/health/HealthSync.tsx';
import { useSavePreferences } from '@/settings/useSavePreferences.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { backToSettings } from './settingsNav.ts';

const UNITS: UnitPreference[] = ['imperial', 'metric'];

export function PreferencesScreen() {
  const profile = useProfile();
  const language = useLanguage();
  const justSwitched = recentLanguageSwitch() !== null;
  const { saveFailed, save } = useSavePreferences();
  const health = useHealth();
  const timeZone = useTimeZone();
  const todayDate = toAppDay(useNow(60_000), timeZone).date;
  if (!profile) return <Redirect href="/" />;

  async function setBurnShare(next: number) {
    if (!profile) return;
    const from = profile.burnShare ?? DEFAULT_BURN_SHARE;
    if (next === from) return;
    if (await save({ burnShare: next })) track('burn_share_changed', { from, to: next });
  }

  return (
    <Screen back={backToSettings}>
      <ScreenHeader title={copy.settings.generalRow} />
      <View style={styles.units}>
        <AppText variant="small" weight="semibold">
          {copy.settings.languageLabel}
        </AppText>
        <Segmented
          testID="settings-language"
          options={LANGUAGE_CHOICES.map((choice) => ({ value: choice, label: copy.settings.languages[choice] }))}
          value={language.choice}
          onChange={(choice) => {
            track('language_set', { choice, language: choice === 'auto' ? language.language : choice });
            void setLanguageChoice(choice);
          }}
        />
        {justSwitched ? (
          <FadeIn>
            <AppText variant="caption" tone="accent" weight="semibold" testID="settings-language-switched">
              {copy.settings.languageSwitched}
            </AppText>
          </FadeIn>
        ) : (
          <AppText variant="caption" tone="secondary">
            {copy.settings.languageDetail}
          </AppText>
        )}
      </View>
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
      <View style={styles.units}>
        <AppText variant="small" weight="semibold">
          {copy.settings.burnShareLabel}
        </AppText>
        <Segmented
          testID="burn-share"
          options={BURN_SHARE_OPTIONS.map((v) => ({ value: String(v), label: copy.settings.burnShareOptions[v] }))}
          value={String(BURN_SHARE_OPTIONS.find((v) => v === profile.burnShare) ?? DEFAULT_BURN_SHARE)}
          onChange={(v) => void setBurnShare(Number(v))}
        />
        <AppText variant="caption" tone="secondary">
          {copy.settings.burnShareDetail}
        </AppText>
      </View>
      {health.available ? (
        <Toggle
          testID="health-toggle"
          label={copy.healthSync.settingsTitle}
          detail={health.connected ? `${copy.healthSync.settingsLine(sourceName())} ${copy.healthSync.settingsHint(sourceName())}` : copy.healthSync.connect(sourceName())}
          value={health.connected}
          onChange={(on) => {
            if (on) void connectHealth(todayDate);
            else disconnectHealth();
          }}
        />
      ) : null}
      {saveFailed ? (
        <AppText variant="small" tone="secondary" testID="save-failed">
          {copy.settings.saveFailed}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = sheet(() => ({
  units: { gap: spacing.sm },
}));
