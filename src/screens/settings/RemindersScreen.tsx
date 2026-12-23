// Settings > Reminders and sounds: the meal reminder with its times, the
// coach's nudges, welcome-back notes, and the app's sounds.

import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import { slotKeys } from '@core/mealSlots.ts';

import { currentUserId } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy, formatClock } from '@/copy/en-US.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playSound, setSoundsOn, useSoundsOn } from '@/lib/sounds.ts';
import { useProfile } from '@/profile/profile.ts';
import { nextNudgeStore, useCoachNudgesOn } from '@/reminders/coachNudgePrefs.ts';
import { useComebackNotesOn } from '@/reminders/comebackNotePrefs.ts';
import { expoNotifier, openPhoneSettings, resyncReminders, setCoachNudges, setComebackNotes, turnOnReminders } from '@/reminders/index.ts';
import { setSlotReminder, useReminderSlots, useSlotsOff } from '@/reminders/slotPrefs.ts';
import { useSavePreferences } from '@/settings/useSavePreferences.ts';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { backToSettings } from './settingsNav.ts';

/** When the next nudge comes: "12:30pm", or "Tuesday 8am" on another day. */
function nudgeWhen(at: Date, timeZone: string, today: string): string {
  const when = toAppDay(at.getTime(), timeZone);
  const clock = formatClock(when.minutes);
  if (when.date === today) return clock;
  if (when.date === addDays(today, 1)) return copy.settings.nudgeTomorrow(clock);
  return copy.settings.nudgeDay(copy.weekdays[isoWeekday(when.date) - 1], clock);
}

export function RemindersScreen() {
  const profile = useProfile();
  const { saveFailed, save } = useSavePreferences();
  const [remindersBlocked, setRemindersBlocked] = useState(false);
  const remindersOn = profile?.reminderEnabled === true;
  const slots = useReminderSlots();
  const soundsOn = useSoundsOn();
  const timeZone = useTimeZone();
  const nowMs = useNow(60_000);
  const slotsOff = useSlotsOff();
  const coachNudgesOn = useCoachNudgesOn();
  const comebackNotesOn = useComebackNotesOn();
  const nextNudge = useStore(nextNudgeStore);
  const todayDate = toAppDay(nowMs, timeZone).date;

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

  async function setReminders(on: boolean) {
    if (!(await save({ reminderEnabled: on }))) return;
    if (on) setRemindersBlocked((await turnOnReminders()) === 'blocked');
    else {
      setRemindersBlocked(false);
      void resyncReminders();
    }
  }

  async function setSlot(key: string, on: boolean) {
    await setSlotReminder(currentUserId(), key, on);
    void resyncReminders();
  }

  return (
    <Screen back={backToSettings}>
      <ScreenHeader title={copy.settings.remindersRow} />
      <Toggle
        testID="reminder-toggle"
        label={copy.settings.reminderLabel}
        detail={copy.settings.reminderDetail}
        value={profile.reminderEnabled}
        onChange={(on) => void setReminders(on)}
      />
      {remindersOn && slots.length > 0 ? (
        <View style={styles.slots} testID="reminder-slots">
          <AppText variant="caption" tone="secondary">
            {copy.settings.slotsCaption}
          </AppText>
          {slotKeys(slots).map((key, i) => (
            <Toggle
              key={key}
              testID={`slot-toggle-${key}`}
              label={copy.settings.slotToggle(copy.settings.slotNames[slots[i].name], formatClock(slots[i].start))}
              value={!slotsOff.includes(key)}
              onChange={(on) => void setSlot(key, on)}
            />
          ))}
        </View>
      ) : null}
      {remindersOn ? (
        <View style={styles.slots}>
          <Toggle
            testID="coach-nudges-toggle"
            label={copy.settings.coachNudgesLabel}
            detail={copy.settings.coachNudgesDetail}
            value={coachNudgesOn}
            onChange={(on) => void setCoachNudges(on)}
          />
          {coachNudgesOn && nextNudge ? (
            <AppText variant="small" tone="secondary" testID="next-nudge">
              {copy.settings.nextNudge(nudgeWhen(nextNudge.at, timeZone, todayDate), nextNudge.title, nextNudge.body)}
            </AppText>
          ) : null}
          <Toggle
            testID="comeback-notes-toggle"
            label={copy.comeback.notesLabel}
            detail={copy.comeback.notesDetail}
            value={comebackNotesOn}
            onChange={(on) => void setComebackNotes(on)}
          />
        </View>
      ) : null}
      {remindersOn && remindersBlocked ? (
        <View style={styles.group}>
          <AppText variant="small" tone="secondary" testID="reminders-blocked">
            {copy.settings.remindersBlocked}
          </AppText>
          <TextLink inline testID="open-phone-settings" label={copy.settings.openPhoneSettings} onPress={openPhoneSettings} />
        </View>
      ) : null}
      <Toggle
        testID="sounds-toggle"
        label={copy.settings.soundsLabel}
        detail={copy.settings.soundsDetail}
        value={soundsOn}
        onChange={(on) => {
          void setSoundsOn(on);
          if (on) playSound('quest');
        }}
      />
      {saveFailed ? (
        <AppText variant="small" tone="secondary" testID="save-failed">
          {copy.settings.saveFailed}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm, alignItems: 'flex-start' },
  slots: { gap: spacing.md, paddingLeft: spacing.md, borderLeftWidth: size.borderWidth, borderLeftColor: color.accentSoft, borderRadius: radius.sm },
}));
