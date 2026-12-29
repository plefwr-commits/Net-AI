// Wires reminders into the app: expo-notifications, the stores they read, and
// the moments that resync them (start, each app open, each Home load, each log,
// the Settings switches). Meal slots and the streak come from Home's meals plus
// the ones still waiting to send, so no new request. Tapping a reminder opens
// Log food. Stage 35: with Coach nudges on, a meal reminder names the next stop
// on the coach's path (the same dish Plan my day shows), and tapping it opens
// that stop. A Reroll, a vibe change or a change to Plan your week plans again.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';

import { toAppDay } from '@core/days.ts';
import { mergeLocal } from '@core/homeSnapshot.ts';
import { detectSlots } from '@core/mealSlots.ts';
import { baseReroll, type NudgeDay, nudgeFor, nudgeIdFor, nudgeSlotFromId } from '@core/coachNudges.ts';
import { firstWeekReminderId, guideOn, isFirstWeekReminderId, isTipKey, tipFromReminderId } from '@core/firstWeek.ts';
import { isVisitPageReminderId, isVisitReminderId, upcomingVisit } from '@core/careReport.ts';
import { COMEBACK_XP, isComebackNoteId } from '@core/comeback.ts';
import { isMonthNoteId, noteDay } from '@core/cycle.ts';
import { isStreakSaverId } from '@core/reminders.ts';
import { computeStreak } from '@core/streak.ts';
import { currentTest, isTestNoteId, testNotes, testNow } from '@core/weekTest.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { bootStore, startBoot } from '@/boot/boot.ts';
import { applyStage, loadBaby } from '@/baby/baby.ts';
import { calmStore } from '@/calm/calm.ts';
import { coachStore, loadCoach, startVibe } from '@/coach/coachChat.ts';
import { loadCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs, fixedStops, nudgeWords, stopDish } from '@/coach/nextStop.ts';
import { loadPlan, planStore } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { onLanguageChange } from '@/copy/languageState.ts';
import { onVoiceChange } from '@/copy/voiceState.ts';
import { cycleStore, followedCycle, loadCycle, setCycle } from '@/cycle/cycle.ts';
import { feelGoodStore, loadFeelGood } from '@/feelGood/feelGood.ts';
import { showsDinner } from '@/dinner/useDinnerAsk.ts';
import { firstWeekStore, loadFirstWeek } from '@/firstWeek/firstWeek.ts';
import { openGuide } from '@/firstWeek/tour.ts';
import { loadHerMeals } from '@/meal/herMeals.ts';
import { currentReportPrefs, loadReportPrefs } from '@/report/reportPrefs.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { currentTasteLikes, loadLearning } from '@/learn/taste.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { onMealLogged } from '@/meals/mealActions.ts';
import { getOutbox } from '@/offline/index.ts';
import { profileStore } from '@/profile/profile.ts';
import { savePreferences } from '@/settings/preferences.ts';
import { loadWeekTests, remindOfTest, weekTestStore } from '@/why/weekTests.ts';

import {
  askAfterFirstMeal,
  clearReminders,
  type NotificationPermission,
  type Notifier,
  reminderDateFromId,
  type ReminderDeps,
  syncReminders,
} from './reminders.ts';
import { coachNudgesStore, loadCoachNudgePrefs, nextNudgeStore, setCoachNudgesOn } from './coachNudgePrefs.ts';
import { comebackNotesStore, loadComebackNotePrefs, setComebackNotesOn } from './comebackNotePrefs.ts';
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
  async schedule(id, at, body, title) {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: title ? { title, body } : { body },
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

/**
 * What the coach's path needs for today, worked out once per sync; null while
 * nudges are off or Home's data and the profile aren't loaded (plain lines then).
 */
function nudgeDay(userId: string | null, timeZone: string): NudgeDay | null {
  const profile = profileStore.get();
  const server = homeDataStore.get().server;
  // Stage 45: with numbers off, plain lines (the coach's nudges talk grams).
  const calm = calmStore.get();
  if (calm.userId === userId && calm.numbersOff) return null;
  if (!coachNudgesStore.get().on || !profile || !server) return null;
  const nowMs = Date.now();
  const at = toAppDay(nowMs, timeZone);
  const { merged, state } = homeNow(profile, server, getOutbox()?.ops() ?? [], timeZone, nowMs);
  const coach = coachStore.get();
  const plan = planStore.get();
  const dishes = plan.userId === userId ? plan.dishes : [];
  return {
    today: at.date,
    nowMinutes: at.minutes,
    todayLogMinutes: [...merged.meals.values()].map((m) => toAppDay(m.loggedAt, timeZone)).filter((m) => m.date === at.date).map((m) => m.minutes),
    todayProteinG: state.today.proteinG,
    targetG: state.targets.proteinG,
    prefs: coachPrefs(profile, currentTasteLikes()),
    todayReroll: coach.userId === userId && coach.date === at.date ? coach.pathReroll : baseReroll(at.date),
    fixed: (date) => fixedStops(dishes, date),
  };
}

function deps(): ReminderDeps {
  const userId = currentUserId();
  const timeZone = deviceTimeZone();
  let day: NudgeDay | null | undefined;
  // Stage 54: the first week's day (something to try, or a game that arrives), once a day, on its first meal reminder.
  const firstWeek = firstWeekStore.get();
  const record = firstWeek.userId === userId ? firstWeek.record : null;
  const toured = new Set<string>();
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
    nudge: (reminder) => {
      if (day === undefined) day = nudgeDay(userId, timeZone);
      const nudge = day ? nudgeFor(reminder, day) : null;
      const plan = planStore.get();
      const dish = nudge ? stopDish(nudge.stop, plan.userId === userId ? plan.dishes : []) : null;
      const profile = profileStore.get();
      if (!nudge || !dish || !profile) return null;
      const coach = coachStore.get();
      const words = nudgeWords(nudge, dish.name, coach.userId === userId ? coach.vibe : startVibe(), profile.displayName, profile.pregnantOrBreastfeeding === true);
      return { id: nudgeIdFor(reminder.id, nudge.slot, `${words.title}|${words.body}`), ...words };
    },
    firstWeek: (reminder) => {
      const profile = profileStore.get();
      const key = profile ? guideOn(record, reminder.date, showsDinner(profile)) : null;
      if (!key || toured.has(reminder.date)) return null;
      toured.add(reminder.date);
      const words = copy.firstWeek;
      return { id: firstWeekReminderId(reminder.id, key), title: (isTipKey(key) ? words.tipTitle : words.reminderTitle)(words.names[key]), body: words.reminderBodies[key] };
    },
    visit: () => {
      const prefs = currentReportPrefs();
      const date = upcomingVisit(prefs, toAppDay(Date.now(), timeZone).date);
      const words = prefs.visitPage ? copy.visit : copy.report;
      return date ? { date, title: words.reminderTitle, body: words.reminderBody, page: prefs.visitPage } : null;
    },
    // Stage 55: with the switch on, two notes for someone who has logged before; null until Home's data loads.
    comeback: () => {
      const notes = comebackNotesStore.get();
      if (notes.userId !== userId || !notes.on) return null;
      const home = knownHome(timeZone);
      if (!home) return null;
      const logged = home.days.filter((d) => d.mealCount > 0).map((d) => d.date);
      const best = computeStreak(logged, toAppDay(Date.now(), timeZone).date).best;
      return {
        hasLogged: logged.length > 0,
        words: [
          { title: copy.comeback.noteTitles[0], body: copy.comeback.noteFirst(COMEBACK_XP) },
          { title: copy.comeback.noteTitles[1], body: copy.comeback.noteSecond(best) },
        ],
      };
    },
    // Better help 1: the quiet note, worked out from dates that never leave the phone. A late period has no likely day.
    monthNote: () => {
      const cycle = cycleStore.get();
      const profile = profileStore.get();
      if (cycle.userId !== userId || !cycle.note || !profile) return null;
      const at = toAppDay(Date.now(), timeZone);
      const now = followedCycle(cycle, at.date, profile.pregnantOrBreastfeeding === true);
      return now && !now.late ? { date: noteDay(now, at.date, at.minutes), title: copy.cycle.noteTitle, body: copy.cycle.noteBody } : null;
    },
    // "Test this for 7 days": what she's testing isn't named, and never leaves the phone.
    testNotes: () => {
      const { tests, userId: whose } = weekTestStore.get();
      const test = whose === userId ? currentTest(tests) : null;
      const feels = feelGoodStore.get();
      if (!test || feels.userId !== userId) return [];
      const at = toAppDay(Date.now(), timeZone);
      const now = testNow(test, { today: at.date, feels: feels.days, days: [], breaths: new Set(), cycle: null });
      const words = copy.weekTest;
      return testNotes(now, at.date, at.minutes).map((n) => ({ date: n.date, minutes: n.minutes, title: n.say === 'answer' ? words.ready : words.noteTitle, body: words.notes[n.say] }));
    },
    track: (event, props) => track(event, props),
  };
}


let queue: Promise<unknown> = Promise.resolve();
/** Syncs one at a time, in order. */
export function resyncReminders(): Promise<unknown> {
  queue = queue
    .then(async () => {
      const userId = currentUserId();
      const today = toAppDay(Date.now(), deviceTimeZone()).date;
      // The nudges name the coach's dishes, so the coach's day, the week plan and what's been learned load first.
      await Promise.all([loadSlotPrefs(userId), loadCoachNudgePrefs(userId), loadLearning(), loadPlan(today), loadCoach(today), loadCoachMemory(), loadFeelGood(), loadBaby(), loadFirstWeek(), loadCycle(), loadHerMeals(), loadReportPrefs(), loadComebackNotePrefs(userId), loadWeekTests()]);
      applyStage(today);
      const result = await syncReminders(deps());
      nextNudgeStore.set(result.nextNudge);
      return result;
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

/** The cycle page's switch for the quiet note. 'blocked': the phone says no to notes. */
export async function setMonthNote(on: boolean): Promise<'on' | 'blocked'> {
  await setCycle({ note: on });
  if (on) return turnOnReminders();
  await resyncReminders();
  return 'on';
}

/** The 7-day page's switch for one quiet note a day. 'blocked': the phone says no to notes. */
export async function setTestNote(on: boolean): Promise<'on' | 'blocked'> {
  await remindOfTest(on);
  if (on) return turnOnReminders();
  await resyncReminders();
  return 'on';
}

/** The Settings switch for Coach nudges. */
export async function setCoachNudges(on: boolean): Promise<void> {
  await setCoachNudgesOn(currentUserId(), on);
  track('coach_nudges_set', { on, from: 'settings' });
  await resyncReminders();
}

/** The Settings switch for Welcome-back notes (Stage 55). */
export async function setComebackNotes(on: boolean): Promise<void> {
  await setComebackNotesOn(currentUserId(), on);
  track('comeback_notes_set', { on });
  await resyncReminders();
}

/**
 * Plan my day's "Nudge me at each stop": Coach nudges on, and meal reminders
 * with them (asking the phone if it hasn't been asked). 'blocked': the phone
 * says no; 'failed': the reminder switch couldn't be saved.
 */
export async function turnOnCoachNudges(): Promise<'on' | 'blocked' | 'failed'> {
  await setCoachNudgesOn(currentUserId(), true);
  track('coach_nudges_set', { on: true, from: 'coach' });
  if (profileStore.get()?.reminderEnabled !== true && !(await savePreferences({ reminderEnabled: true }))) return 'failed';
  return turnOnReminders();
}

export function openPhoneSettings(): void {
  void Linking.openSettings();
}

function handleTap(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const id = response.notification.request.identifier;
  // The quiet note opens Today and is never counted, not even as a tap.
  if (isMonthNoteId(id)) {
    if (bootStore.get().hasProfile) router.navigate('/home');
    return;
  }
  // Neither is the 7-day test's: it opens the test.
  if (isTestNoteId(id)) {
    if (bootStore.get().hasProfile) router.push('/seven-days');
    return;
  }
  // Neither is the one for her doctor's visit: it opens her page.
  if (isVisitPageReminderId(id)) {
    if (bootStore.get().hasProfile) router.push('/visit');
    return;
  }
  const date = reminderDateFromId(id);
  if (!date) return;
  const slot = nudgeSlotFromId(id);
  const firstWeek = isFirstWeekReminderId(id);
  const visit = isVisitReminderId(id);
  const back = isComebackNoteId(id);
  track(
    'reminder_opened',
    slot
      ? { date, kind: 'coach' }
      : isStreakSaverId(id)
        ? { date, kind: 'streak' }
        : firstWeek
          ? { date, kind: 'first_week' }
          : visit
            ? { date, kind: 'visit' }
            : back
              ? { date, kind: 'comeback' }
              : { date },
  );
  if (!bootStore.get().hasProfile) return;
  // A nudge opens its stop; the first week's day opens what it says to try, and a game or a come-back note opens Home (where it's celebrated); a visit opens the report; any other reminder opens Log food.
  if (slot) router.push({ pathname: '/stop', params: { slot, from: 'nudge' } });
  else if (firstWeek && tipFromReminderId(id)) openGuide(tipFromReminderId(id)!);
  else if (firstWeek || back) router.navigate('/home');
  else if (visit) router.push({ pathname: '/report', params: { from: 'reminder' } });
  else router.push('/log');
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
  // A new language, or a new way of talking: every reminder again, in its words.
  const sayAgain = () => {
    queue = queue.then(() => clearReminders(expoNotifier)).catch(() => null);
    void resyncReminders();
  };
  onLanguageChange(sayAgain);
  onVoiceChange(sayAgain);
  // A Reroll or a new vibe changes the nudges' words; a change to Plan your week changes their dishes.
  let coachKey = '';
  coachStore.subscribe(() => {
    const c = coachStore.get();
    const next = `${c.userId}|${c.date}|${c.vibe}|${c.pathReroll}`;
    if (next === coachKey) return;
    const first = coachKey === '';
    coachKey = next;
    if (!first) void resyncReminders();
  });
  let dishes = planStore.get().dishes;
  planStore.subscribe(() => {
    if (planStore.get().dishes === dishes) return;
    dishes = planStore.get().dishes;
    void resyncReminders();
  });
  // Stage 45: turning numbers off or on swaps the coach's nudges for plain lines and back.
  let numbersOff = calmStore.get().numbersOff;
  calmStore.subscribe(() => {
    if (calmStore.get().numbersOff === numbersOff) return;
    numbersOff = calmStore.get().numbersOff;
    void resyncReminders();
  });
  // Better help 1: a period logged, or the note switched on or off, moves the quiet note.
  let month = '';
  cycleStore.subscribe(() => {
    const c = cycleStore.get();
    const next = `${c.userId}|${c.on}|${c.note}|${c.cycleDays}|${c.periodDays}|${c.starts.join()}`;
    if (next === month) return;
    const first = month === '';
    month = next;
    if (!first) void resyncReminders();
  });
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
