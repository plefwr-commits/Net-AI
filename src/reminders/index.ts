// Wires reminders into the app: expo-notifications, the stores they read, and
// the moments that resync them (start, each app open, each Home load, each log,
// the Settings switches). Meal slots and the streak come from Home's meals plus
// the ones still waiting to send, so no new request. Tapping a reminder opens
// Log food.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';

import { toAppDay } from '@core/days.ts';
import { mergeLocal } from '@core/homeSnapshot.ts';
import { detectSlots } from '@core/mealSlots.ts';
import { isStreakSaverId } from '@core/reminders.ts';
import { computeStreak } from '@core/streak.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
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
  type NotificationPermission,
  type Notifier,
  reminderDateFromId,
  type ReminderDeps,
  syncReminders,
} from './reminders.ts';
import { loadSlotPrefs, rememberedSlots, rememberSlots, slotsOffStore } from './slotPrefs.ts';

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

/** Home's data with what's still waiting to send; null before any snapshot (cached or fresh) is loaded. */
function knownHome(timeZone: string) {
  const server = homeDataStore.get().server;
  return server ? mergeLocal(server, getOutbox()?.ops() ?? [], timeZone) : null;
}

function knownMeals(timeZone: string) {
  const home = knownHome(timeZone);
  return home ? [...home.meals.values()] : null;
}

function deps(): ReminderDeps {
  const userId = currentUserId();
  const timeZone = deviceTimeZone();
  return {
    notifier: expoNotifier,
    now: () => Date.now(),
    timeZone: () => timeZone,
    enabled: () => profileStore.get()?.reminderEnabled === true,
    todayLogMinutes: () => {
      const today = toAppDay(Date.now(), timeZone).date;
      return (knownMeals(timeZone) ?? [])
        .map((m) => toAppDay(m.loggedAt, timeZone))
        .filter((at) => at.date === today)
        .map((at) => at.minutes);
    },
    detectedSlots: () => {
      const meals = knownMeals(timeZone);
      return meals ? detectSlots(meals, toAppDay(Date.now(), timeZone).date, timeZone) : null;
    },
    slotMemory: { get: () => rememberedSlots(userId), set: (slots) => rememberSlots(userId, slots) },
    slotEnabled: (key) => !slotsOffStore.get().includes(key),
    messages: copy.reminders,
    streak: () => {
      const home = knownHome(timeZone);
      if (!home) return null;
      const streak = computeStreak(
        home.days.filter((d) => d.mealCount > 0).map((d) => d.date),
        toAppDay(Date.now(), timeZone).date,
      );
      return { days: streak.current, loggedToday: streak.loggedToday };
    },
    streakMessages: copy.streakSaver,
    track: (event, props) => track(event, props),
  };
}

let queue: Promise<unknown> = Promise.resolve();
/** Syncs one at a time, in order. */
export function resyncReminders(): Promise<unknown> {
  queue = queue
    .then(async () => {
      await loadSlotPrefs(currentUserId());
      return syncReminders(deps());
    })
    .catch(() => null);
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
  track('reminder_opened', isStreakSaverId(response.notification.request.identifier) ? { date, kind: 'streak' } : { date });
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
    // The log covers today's reminder for its slot (or the 12:30pm one).
    void resyncReminders();
    setTimeout(() => {
      void askAfterFirstMeal(deps(), asked)
        .then((granted) => (granted ? resyncReminders() : null))
        .catch(() => {});
    }, ASK_DELAY_MS);
  });
}
