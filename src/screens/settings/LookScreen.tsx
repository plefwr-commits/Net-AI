// Settings > Look and numbers: the look of the app and how it talks, what Home
// shows and in which colors, numbers off (Stage 45), and the home screen widget
// (Stage 37).

import { Redirect } from 'expo-router';
import { useState } from 'react';

import { allXp, levelFor } from '@core/levels.ts';

import { track } from '@/analytics/index.ts';
import { setNumbersOff, useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useSavePreferences } from '@/settings/useSavePreferences.ts';
import type { CalorieView, HomeStyle } from '@/theme/look.ts';
import type { ThemeName } from '@/theme/tokens.ts';

import { AppLookPicker } from './AppLookPicker.tsx';
import { LookPicker } from './LookPicker.tsx';
import { backToSettings } from './settingsNav.ts';
import { VoicePicker } from './VoicePicker.tsx';
import { WidgetCard } from './WidgetCard.tsx';

export function LookScreen() {
  const profile = useProfile();
  const { saveFailed, save } = useSavePreferences();
  const numbersOff = useNumbersOff();
  const [numbersNote, setNumbersNote] = useState<string | null>(null);
  const homeData = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  if (!profile) return <Redirect href="/" />;

  async function setHomeStyle(next: HomeStyle) {
    if (!profile || next === profile.homeStyle) return;
    if (await save({ homeStyle: next })) track('home_style_set', { style: next });
  }

  async function setCalorieView(next: CalorieView) {
    if (!profile || next === profile.calorieView) return;
    if (await save({ calorieView: next })) track('calorie_view_set', { view: next });
  }

  async function setTheme(next: ThemeName) {
    if (!profile || next === profile.theme) return;
    if (await save({ theme: next })) track('theme_set', { theme: next });
  }

  return (
    <Screen back={backToSettings}>
      <ScreenHeader title={copy.settings.lookRow} />
      <AppLookPicker />
      <VoicePicker />
      <LookPicker
        homeStyle={profile.homeStyle}
        calorieView={profile.calorieView}
        onCalorieView={(v) => void setCalorieView(v)}
        theme={profile.theme}
        level={levelFor(allXp(homeNow(profile, homeData.server, ops, timeZone).merged)).level}
        onStyle={(v) => void setHomeStyle(v)}
        onTheme={(v) => void setTheme(v)}
      />
      {/* Stage 45: log with no calories or grams, and a way to find support. */}
      <Toggle
        testID="numbers-off-toggle"
        label={copy.calm.numbersOffTitle}
        detail={`${copy.calm.numbersOffBody} ${copy.calm.numbersOffNote}`}
        value={numbersOff}
        onChange={(on) => {
          void setNumbersOff(on, 'settings');
          setNumbersNote(on ? copy.calm.turnedOff : copy.calm.turnedOn);
        }}
      />
      {numbersNote ? (
        <AppText variant="small" weight="semibold" tone="protein" testID="numbers-off-note">
          {numbersNote}
        </AppText>
      ) : null}
      {saveFailed ? (
        <AppText variant="small" tone="secondary" testID="save-failed">
          {copy.settings.saveFailed}
        </AppText>
      ) : null}
      <WidgetCard />
    </Screen>
  );
}
