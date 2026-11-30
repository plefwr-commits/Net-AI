// Wires reminders into the app: expo-notifications, the stores they read, and
// the moments that resync them (start, each app open, each Home load, each log,
// the Settings switch). Tapping a reminder opens Log food.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';

import { toAppDay } from '@core/days.ts';
import { emptyServerSnapshot, mergeLocal } from '@core/homeSnapshot.ts';
import { mealsOnDay } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { bootStore, startBoot } from '@/boot/boot.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { onMealLogged } from '@/meals/mealActions.ts';
import { getOutbox } from '@/offline/index.ts';
import { profileStore } from '@/profile/profile.ts';

import {
  askAfterFirstMeal,
  cancelTodaysReminder,
  type NotificationPermission,
  type Notifier,
  reminderDateFromId,
  type ReminderDeps,
  syncReminders,
} from './reminders.ts';

const CHANNEL_ID = 'reminders';
const ASKED_KEY = 'net-ai/reminders/asked/v1';
/** Lets the log's ripple and haptic play before the permission prompt. */
const ASK_DELAY_MS = 1500;

let channelReady: Promise<unknown> | null = null;
function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelReady) {
    channelReady = Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: copy.settings.reminderLabel,
      importance: AndroidImportance.DEFAULT,
    }).catch(() => null);
  }
  return channelReady;
}

export const expoNotifier: Notifier = {
  async permission(): Promise<NotificationPermission> {
    // Provisional (quiet) permission is never requested, so granted is the whole answer.
    const status = await Notifications.getPermissionsAsync();
    if (status.granted) return 'granted';
    return status.canAskAgain ? 'undetermined' : 'denied';
  },
  async request() {
    await ensureChannel();
    return (await Notifications.requestPermissionsAsync()).granted;
  },
  async scheduled() {
    return (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  },
  async schedule(id, at, body) {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
};

function loggedToday(): boolean {
  const timeZone = deviceTimeZone();
  const server = homeDataStore.get().server ?? emptyServerSnapshot(new Date(0).toISOString());
  const merged = mergeLocal(server, getOutbox()?.ops() ?? [], timeZone);
  return mealsOnDay(merged.meals.values(), toAppDay(Date.now(), timeZone).date, timeZone).length > 0;
}

function deps(): ReminderDeps {
  return {
    notifier: expoNotifier,
    now: () => Date.now(),
    timeZone: deviceTimeZone,
    enabled: () => profileStore.get()?.reminderEnabled === true,
    loggedToday,
    messages: copy.reminders,
    track: (event, props) => track(event, props),
  };
}

let queue: Promise<unknown> = Promise.resolve();
/** Syncs one at a time, in order. */
export function resyncReminders(): Promise<unknown> {
  queue = queue.then(() => syncReminders(deps())).catch(() => 0);
  return queue;
}

const asked = {
  get: async () => (await AsyncStorage.getItem(ASKED_KEY).catch(() => null)) === '1',
  set: async () => {
    await AsyncStorage.setItem(ASKED_KEY, '1').catch(() => {});
  },
};

/** The Settings switch was turned on: ask if we may, and say if the phone says no. */
export async function turnOnReminders(): Promise<'on' | 'blocked'> {
  let permission = await expoNotifier.permission().catch((): NotificationPermission => 'denied');
  if (permission === 'undetermined') {
    await asked.set();
    permission = (await expoNotifier.request().catch(() => false)) ? 'granted' : 'denied';
  }
  await resyncReminders();
  return permission === 'granted' ? 'on' : 'blocked';
}

export function openPhoneSettings(): void {
  void Linking.openSettings();
}

function handleTap(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const date = reminderDateFromId(response.notification.request.identifier);
  if (!date) return;
  track('reminder_opened', { date });
  if (bootStore.get().hasProfile) router.push('/log');
}

let started = false;

/** Called once from the root layout. Phones only: there are no local reminders on web. */
export function startReminders(): void {
  if (started || Platform.OS === 'web') return;
  started = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  Notifications.addNotificationResponseReceivedListener(handleTap);

  void startBoot().then(async () => {
    // A tap that opened the app from closed.
    const last = await Notifications.getLastNotificationResponseAsync().catch(() => null);
    if (last) {
      await Notifications.clearLastNotificationResponseAsync().catch(() => {});
      handleTap(last);
    }
    void resyncReminders();
  });

  appOpenStore.subscribe(() => void resyncReminders());
  let loads = homeDataStore.get().loads;
  homeDataStore.subscribe(() => {
    const next = homeDataStore.get().loads;
    if (next === loads) return;
    loads = next;
    void resyncReminders();
  });
  onMealLogged(() => {
    void cancelTodaysReminder(deps()).catch(() => {});
    setTimeout(() => {
      void askAfterFirstMeal(deps(), asked)
        .then((granted) => (granted ? resyncReminders() : null))
        .catch(() => {});
    }, ASK_DELAY_MS);
  });
}
