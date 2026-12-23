// Stage 40: puts Chef mode on the Lock Screen. On iPhone it's a Live Activity
// (Lock Screen and Dynamic Island); on Android, a notification that stays put
// while cooking. It follows cookAlongStore: Chef mode's first step starts it,
// each change (a step, a timer started, paused, given a minute, reset or done,
// the dish plated) updates it, and leaving Chef mode ends it. A running timer
// counts down there by itself, so nothing is sent each second.
//
// In Expo Go, a build from before Stage 40, with Live Activities turned off in
// Settings, or with notifications off on Android, it quietly does nothing and
// Chef mode works as before. One left over from a closed app is ended on start.

import {
  createCustomNotification,
  createLiveActivity,
  type CustomNotification,
  type CustomNotificationComponent,
  type CustomNotificationFactory,
  type LiveActivity,
  type LiveActivityComponent,
  type LiveActivityFactory,
} from 'expo-widgets';
import { Platform } from 'react-native';

import { type CookAlongState, cookAlongLiveStore, cookAlongStore } from '@/cook/cookAlong.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { appLookStore } from '@/theme/appLook.ts';

import { cookLayout } from './cookLayout';
import { COOK_ALONG_LINK, COOK_ALONG_NAME, COOK_ALONG_NOTIFICATION_ID, type CookProps, cookProps, cookStaleAt } from './cookShape.ts';

let factory: LiveActivityFactory<CookProps> | null | undefined;
let notifications: CustomNotificationFactory<CookProps> | null | undefined;
let activity: LiveActivity<CookProps> | null = null;
let notification: CustomNotification<CookProps> | null = null;
let sent = '';
/** Changes run one after another, so a quick start-then-pause can't cross. */
let queue: Promise<void> = Promise.resolve();

function theFactory(): LiveActivityFactory<CookProps> | null {
  if (factory === undefined) {
    try {
      factory = createLiveActivity<CookProps>(COOK_ALONG_NAME, cookLayout as unknown as LiveActivityComponent<CookProps>);
    } catch {
      factory = null;
    }
  }
  return factory;
}

function theNotifications(): CustomNotificationFactory<CookProps> | null {
  if (notifications === undefined) {
    try {
      notifications = createCustomNotification<CookProps>(COOK_ALONG_NAME, cookLayout as unknown as CustomNotificationComponent<CookProps>);
    } catch {
      notifications = null;
    }
  }
  return notifications;
}

function setLive(live: boolean) {
  cookAlongLiveStore.set(live);
}

async function showIos(props: CookProps): Promise<void> {
  const f = theFactory();
  if (!f) return;
  const stale = cookStaleAt(props);
  if (activity) {
    await activity.update(props, stale);
    return;
  }
  activity = f.start(props, COOK_ALONG_LINK, stale);
  setLive(true);
}

async function showAndroid(props: CookProps): Promise<void> {
  const f = theNotifications();
  if (!f) return;
  const plated = props.phase === 'plated';
  const options = { title: props.dish, text: props.stepOf, ongoing: !plated, url: COOK_ALONG_LINK, color: props.look.accentHex, alertOnlyOnce: true };
  if (notification) {
    try {
      await notification.update(props, options);
      return;
    } catch {
      // Swiped away once plated, or gone: post it again.
      notification = null;
    }
  }
  notification = await f.post(props, { ...options, id: COOK_ALONG_NOTIFICATION_ID });
  setLive(true);
}

async function hide(): Promise<void> {
  const ending = activity;
  const posted = notification;
  activity = null;
  notification = null;
  setLive(false);
  if (ending) await ending.end('immediate');
  if (posted) await posted.cancel();
}

async function show(state: CookAlongState | null, nowMs: number): Promise<void> {
  if (!state) {
    if (sent === '') return;
    sent = '';
    await hide();
    return;
  }
  const props = cookProps(state, nowMs, deviceTimeZone());
  // Each running timer's start moves with the clock; only what it shows counts as a change.
  const key = JSON.stringify({ ...props, timerFrom: 0 });
  if (key === sent) return;
  sent = key;
  try {
    if (Platform.OS === 'ios') await showIos(props);
    else if (Platform.OS === 'android') await showAndroid(props);
  } catch {
    // Live Activities off in Settings, notifications off, or an old build: Chef mode carries on without it.
    sent = '';
    activity = null;
    notification = null;
    setLive(false);
  }
}

/** Shows what Chef mode is doing now (tests call it directly; the store calls it on every change). */
export function syncCookAlong(nowMs: number = Date.now()): Promise<void> {
  const state = cookAlongStore.get();
  queue = queue.then(() => show(state, nowMs)).catch(() => undefined);
  return queue;
}

/** Ends any left from a closed app (Chef mode isn't open at launch). */
async function endLeftovers(): Promise<void> {
  try {
    if (Platform.OS === 'ios') {
      const f = theFactory();
      for (const old of f?.getInstances() ?? []) await old.end('immediate');
    } else if (Platform.OS === 'android') {
      await theNotifications()?.cancelAll();
    }
  } catch {
    // Nothing to end.
  }
}

let stop: (() => unknown) | null = null;

/** Called once from the root layout. */
export function startCookAlongSync(): void {
  if (stop) return;
  if (!cookAlongStore.get()) queue = queue.then(endLeftovers);
  const stops = [cookAlongStore, appLookStore].map((store) => store.subscribe(() => void syncCookAlong()));
  stop = () => stops.forEach((end) => end());
}

/** For tests: forget what was shown and the handles. */
export function resetCookAlongSyncForTests(): void {
  stop?.();
  stop = null;
  factory = undefined;
  notifications = undefined;
  activity = null;
  notification = null;
  sent = '';
  queue = Promise.resolve();
  cookAlongLiveStore.set(false);
}
