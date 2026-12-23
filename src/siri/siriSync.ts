// Stage 52: keeps Siri, the Apple Watch and the app icon current. Whenever
// something they show could change (a log, Home's data, numbers off, water,
// the coach's path, a request carried out, the app coming back), today's
// summary is built again and, if it changed, handed to the phone's native side
// (NetWrist: Siri reads it, and it goes on to the watch), the usuals go to Siri
// as the list it can pick from, and the app icon's quick actions are set.
// Without the native parts (web, Android, Expo Go) the missing pieces are
// skipped; quick actions work on Android too.

import { requireOptionalNativeModule } from 'expo';
import * as AppIntents from 'expo-app-intents';
import * as QuickActions from 'expo-quick-actions';
import { AppState, Platform } from 'react-native';

import { toAppDay } from '@core/days.ts';
import { usualKey } from '@core/usuals.ts';

import { currentUserId } from '@/auth/session.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { languageStore } from '@/copy/languageState.ts';
import { voiceStore } from '@/copy/voiceState.ts';
import { bootStore, startBoot } from '@/boot/boot.ts';
import { calmStore, loadCalm } from '@/calm/calm.ts';
import { coachStore } from '@/coach/coachChat.ts';
import { planStore } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { loadWater, waterStore } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { onMealLogged } from '@/meals/mealActions.ts';
import { onOutboxChange } from '@/offline/index.ts';
import { profileStore } from '@/profile/profile.ts';

import { handledStore, loadHandled } from './handled.ts';
import { currentSummary } from './siriSummary.ts';
import type { SummaryUsual, TodaySummary } from './todaySummary.ts';

/** The phone's link to Siri's answers and the watch (native/NetWrist.swift). iPhone only. */
export interface WatchState {
  /** This phone can talk to a watch at all. */
  supported: boolean;
  paired: boolean;
  /** The Net AI watch app is on the paired watch. */
  installed: boolean;
  /** The watch app is open and in reach right now. */
  reachable: boolean;
  /** Net AI is on the current watch face. */
  complication: boolean;
}

interface NetWristModule {
  setToday(json: string): void;
  clearToday(): void;
  watchState(): WatchState;
  addListener(event: 'onWatchState', listener: (state: WatchState) => void): { remove: () => void };
}

let wristModule: NetWristModule | null | undefined;

export function netWrist(): NetWristModule | null {
  if (wristModule === undefined) {
    try {
      wristModule = Platform.OS === 'ios' ? requireOptionalNativeModule<NetWristModule>('NetWrist') : null;
    } catch {
      wristModule = null;
    }
  }
  return wristModule;
}

export const NO_WATCH: WatchState = { supported: false, paired: false, installed: false, reachable: false, complication: false };

export function watchState(): WatchState {
  try {
    return netWrist()?.watchState() ?? NO_WATCH;
  } catch {
    return NO_WATCH;
  }
}

/** Siri's list of usuals to pick from ("Log a usual in Net AI"). */
export const USUAL_KIND = 'usual';

export function quickItems(summary: Pick<TodaySummary, 'usuals'> | null): QuickActions.Action[] {
  const q = copy.siri.quick;
  const ios = Platform.OS === 'ios';
  const icon = (symbol: string) => (ios ? `symbol:${symbol}` : null);
  const top: SummaryUsual | undefined = summary?.usuals[0];
  return [
    top
      ? { id: 'usual', title: q.usual(top.title), subtitle: top.subtitle, icon: icon('arrow.counterclockwise'), params: { usual: top.id } }
      : { id: 'report', title: q.report, icon: icon('doc.text'), params: { to: 'report' } },
    { id: 'log', title: q.log, icon: icon('plus.circle'), params: { to: 'log' } },
    { id: 'say', title: q.say, icon: icon('mic'), params: { to: 'say' } },
    { id: 'water', title: q.water, icon: icon('drop'), params: { water: true } },
  ];
}

let sentSummary = '';
let sentCatalog = '';
let sentQuick = '';

function send<T>(what: string, last: string, value: T, apply: (v: T) => unknown): string {
  if (what === last) return last;
  try {
    const done = apply(value);
    if (done instanceof Promise) done.catch(() => {});
  } catch {
    // The native side isn't in this build: nothing to update.
  }
  return what;
}

/** Signed out: Siri, the watch and the app icon forget the last person's day. */
function clearAll(): void {
  if (sentSummary === 'cleared') return;
  sentSummary = 'cleared';
  sentCatalog = '';
  sentQuick = '';
  try {
    netWrist()?.clearToday();
  } catch {
    // nothing to clear
  }
  if (AppIntents.isAvailable()) {
    AppIntents.setEntityCatalogAsync(USUAL_KIND, []).catch(() => {});
    AppIntents.deleteDonationsAsync({ intent: 'logUsual' }).catch(() => {});
  }
  QuickActions.setItems([]).catch(() => {});
}

/** Sends today's summary, Siri's usuals and the quick actions, each only when it changed. */
export function syncSiri(nowMs: number = Date.now()): void {
  const boot = bootStore.get();
  if (boot.ready && (!boot.hasProfile || !currentUserId())) {
    clearAll();
    return;
  }
  const today = toAppDay(nowMs, deviceTimeZone()).date;
  if (waterStore.get().date !== today) void loadWater(today);
  const summary = currentSummary(nowMs);
  if (!summary) return;
  const wrist = netWrist();
  sentSummary = send(JSON.stringify(summary), sentSummary, summary, (s) => wrist?.setToday(JSON.stringify(s)));
  if (AppIntents.isAvailable()) {
    const entities = summary.usuals.map((u) => ({ id: u.id, title: u.title, subtitle: u.subtitle }));
    sentCatalog = send(JSON.stringify(entities), sentCatalog, entities, (e) => AppIntents.setEntityCatalogAsync(USUAL_KIND, e));
  }
  const items = quickItems(summary);
  sentQuick = send(JSON.stringify(items), sentQuick, items, (i) => QuickActions.setItems(i));
}

/** Changes come in bursts (a log touches the outbox, then Home's data), so they settle first. */
const SETTLE_MS = 400;
let stops: (() => unknown)[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function soon() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    syncSiri();
  }, SETTLE_MS);
}

/** Called once from the root layout. */
export function startSiriSync(): void {
  if (stops.length > 0) return;
  void startBoot().then(async () => {
    if (calmStore.get().userId !== currentUserId()) await loadCalm().catch(() => {});
    await loadHandled();
    syncSiri();
  });
  stops = [appOpenStore, bootStore, profileStore, homeDataStore, coachStore, planStore, calmStore, waterStore, handledStore, languageStore, voiceStore].map((store) =>
    store.subscribe(soon),
  );
  stops.push(onOutboxChange(soon));
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') soon();
  });
  stops.push(() => appState.remove());
  // A usual logged in the app teaches Siri to suggest it ("Log a usual in Net AI").
  stops.push(
    onMealLogged((meal) => {
      if (meal.source !== 'recent' || !AppIntents.isAvailable()) return;
      AppIntents.donateIntentAsync('logUsual', { usual: usualKey(meal) }).catch(() => {});
    }),
  );
}

/** For tests: forget what was sent. */
export function resetSiriSyncForTests(): void {
  for (const stop of stops) stop();
  stops = [];
  if (timer) clearTimeout(timer);
  timer = null;
  sentSummary = '';
  sentCatalog = '';
  sentQuick = '';
  wristModule = undefined;
}
