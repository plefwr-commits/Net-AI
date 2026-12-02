// Chef mode's timers keep watch when the phone is locked or the app is in the
// background (Stage 17): starting a timer schedules a local notification for
// when it ends ("Time's up! Bake at 425°F..."), and pausing, resetting or
// leaving the step cancels it. Phones only; the first timer asks for
// notification permission if it hasn't been asked yet. A tap just opens the
// app, back in Chef mode (reminder taps are told apart by their ids).

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { copy } from '@/copy/en-US.ts';

/** Schedules the alert; resolves to its id, or null (web, no permission, or it failed). */
export async function scheduleTimerAlert(seconds: number, step: string): Promise<string | null> {
  if (Platform.OS === 'web' || seconds < 1) return null;
  try {
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title: copy.chef.timerAlertTitle, body: step },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(seconds) },
    });
  } catch {
    return null;
  }
}

/** Cancels an alert scheduled by scheduleTimerAlert (waits for it if it's still being scheduled). */
export function cancelTimerAlert(pending: Promise<string | null> | null): void {
  if (!pending) return;
  void pending.then((id) => (id ? Notifications.cancelScheduledNotificationAsync(id).catch(() => {}) : undefined));
}
