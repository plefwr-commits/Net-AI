// Stage 37: keeps the home screen widget current. It sends the widget the
// day's faces whenever something it shows could change: a log (or an edit
// waiting to send), Home's data loading, the target, the coach's path
// (a Reroll or Plan your week), the app's look, signing in or out, and each app open. It only
// sends when the faces change. In Expo Go, or a build from before the widget,
// the widget module isn't there and this quietly does nothing.

import { createWidget, type Widget } from 'expo-widgets';
import { Platform } from 'react-native';

import { appOpenStore } from '@/boot/appOpen.ts';
import { languageStore } from '@/copy/languageState.ts';
import { voiceStore } from '@/copy/voiceState.ts';
import { bootStore, startBoot } from '@/boot/boot.ts';
import { coachStore } from '@/coach/coachChat.ts';
import { planStore } from '@/cook/weekPlan.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { onOutboxChange } from '@/offline/index.ts';
import { profileStore } from '@/profile/profile.ts';
import { appLookStore } from '@/theme/appLook.ts';

import { currentWidgetProps } from './widgetDay.ts';
import { todayLayout } from './todayLayout';
import { WIDGET_NAME, type WidgetProps, widgetStart } from './widgetShape.ts';

let widget: Widget<WidgetProps> | null | undefined;

function theWidget(): Widget<WidgetProps> | null {
  if (widget === undefined) {
    try {
      widget = createWidget(WIDGET_NAME, todayLayout, widgetStart());
    } catch {
      widget = null;
    }
  }
  return widget;
}

let sent = '';

/** Sends today's faces if they changed. iPhone gets them as a timeline (each face at its time); Android gets a snapshot. */
export function syncWidget(nowMs: number = Date.now()): void {
  const props = currentWidgetProps(nowMs);
  if (!props) return;
  const key = JSON.stringify(props);
  if (key === sent) return;
  const target = theWidget();
  if (!target) return;
  try {
    if (Platform.OS === 'ios') {
      target.updateTimeline(props.faces.map((face, i) => ({ date: new Date(i === 0 ? nowMs : face.from), props })));
    } else {
      target.updateSnapshot(props);
    }
    sent = key;
  } catch {
    // No widget host (an old build): nothing to update.
  }
}

/** Changes come in bursts (a log touches the outbox, then Home's data), so they settle first. */
const SETTLE_MS = 400;
let stops: (() => unknown)[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function soon() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    syncWidget();
  }, SETTLE_MS);
}

/** Called once from the root layout. */
export function startWidgetSync(): void {
  if (stops.length > 0) return;
  void startBoot().then(() => syncWidget());
  stops = [appOpenStore, bootStore, profileStore, homeDataStore, coachStore, planStore, languageStore, voiceStore, appLookStore].map((store) => store.subscribe(soon));
  stops.push(onOutboxChange(soon));
}

/** For tests: forget what was sent and the widget handle. */
export function resetWidgetSyncForTests(): void {
  for (const stop of stops) stop();
  stops = [];
  if (timer) clearTimeout(timer);
  timer = null;
  widget = undefined;
  sent = '';
}
