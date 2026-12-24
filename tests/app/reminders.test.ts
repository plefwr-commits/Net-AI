import { localTimeToInstant } from '@core/days.ts';
import { isVisitPageReminderId, isVisitReminderId, VISIT_REMINDER_MINUTES, visitReminderId } from '@core/careReport.ts';
import { COMEBACK_XP, comebackNoteId, isComebackNoteId } from '@core/comeback.ts';
import { monthNoteId, NOTE_MINUTES } from '@core/cycle.ts';
import { type FirstWeekRecord, firstWeekReminderId, guideOn, isFirstWeekReminderId, isTipKey, newFirstWeek } from '@core/firstWeek.ts';
import type { MealSlot } from '@core/mealSlots.ts';
import { isStreakSaverId, reminderIdFor, streakSaverIdFor } from '@core/reminders.ts';

import { copy } from '@/copy/en-US.ts';
import { visitCopyEs } from '@/copy/es/visitCopy.ts';
import { visitCopy } from '@/copy/visitCopy.ts';
import { cycleCopyEs } from '@/copy/es/cycleCopy.ts';
import { speakForTests } from '@/copy/languageState.ts';
import {
  askAfterFirstMeal,
  clearReminders,
  type NotificationPermission,
  type Notifier,
  reminderDateFromId,
  type ReminderDeps,
  syncReminders,
} from '@/reminders/reminders.ts';

const TZ = 'America/Chicago';

/** Keeps a schedule like the phone does. */
class FakeNotifier implements Notifier {
  status: NotificationPermission = 'granted';
  requests = 0;
  grantOnRequest = true;
  items = new Map<string, { at: Date; body: string; title?: string }>();

  async permission() {
    return this.status;
  }
  async request() {
    this.requests += 1;
    this.status = this.grantOnRequest ? 'granted' : 'denied';
    return this.grantOnRequest;
  }
  async scheduled() {
    return [...this.items.keys()];
  }
  async schedule(id: string, at: Date, body: string, title?: string) {
    this.items.set(id, title === undefined ? { at, body } : { at, body, title });
  }
  async cancel(id: string) {
    this.items.delete(id);
  }
}

function memory(initial: MealSlot[] | null = null) {
  let value = initial;
  return { get: async () => value, set: async (slots: MealSlot[]) => void (value = slots), peek: () => value };
}

function setup(nowIso: string, over: Partial<ReminderDeps> = {}) {
  const notifier = new FakeNotifier();
  const events: [string, unknown][] = [];
  let now = Date.parse(nowIso);
  const deps: ReminderDeps = {
    notifier,
    now: () => now,
    timeZone: () => TZ,
    enabled: () => true,
    todayLogMinutes: () => [],
    detectedSlots: () => [],
    slotMemory: memory(),
    slotEnabled: () => true,
    messages: copy.reminders,
    streak: () => null,
    streakMessages: copy.streakSaver,
    track: (event, props) => events.push([event, props]),
    ...over,
  };
  return { deps, notifier, events, setNow: (iso: string) => (now = Date.parse(iso)) };
}

const BREAKFAST: MealSlot = { start: 8 * 60, name: 'breakfast', days: 6, logs: 7 };
const DINNER: MealSlot = { start: 18 * 60, name: 'dinner', days: 5, logs: 5 };
const reminderEvents = (events: [string, unknown][]) => events.filter(([e]) => e === 'reminder_slot_detected');

describe('reminders', () => {
  it('schedules the next 7 days at 12:30pm local, rotating the three lines, never about calories', async () => {
    const { deps, notifier, events } = setup('2026-11-30T15:00:00Z'); // 9am in Chicago
    expect(await syncReminders(deps)).toEqual({ scheduled: 7, slots: [], nextNudge: null });
    const items = [...notifier.items.entries()].sort(([a], [b]) => a.localeCompare(b));
    expect(items.map(([id]) => id)).toEqual(
      ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((d) => reminderIdFor(d)),
    );
    expect(items[0][1].at.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(new Set(items.map(([, v]) => v.body))).toEqual(new Set(copy.reminders));
    expect(items.every(([, v]) => !/cal/i.test(v.body))).toBe(true);
    expect(events).toEqual([['reminder_scheduled', { count: 7 }]]);
  });

  it('changes nothing, and tracks nothing, when the plan has not changed', async () => {
    const { deps, events } = setup('2026-11-30T15:00:00Z');
    await syncReminders(deps);
    await syncReminders(deps);
    expect(events).toHaveLength(1);
  });

  it("drops today's reminder once a meal is logged today, or once 12:30pm has passed", async () => {
    const logged = setup('2026-11-30T15:00:00Z', { todayLogMinutes: () => [8 * 60] });
    await syncReminders(logged.deps);
    expect(logged.notifier.items.has(reminderIdFor('2026-11-30'))).toBe(false);
    expect(logged.notifier.items.size).toBe(6);

    const late = setup('2026-11-30T20:00:00Z'); // 2pm
    await syncReminders(late.deps);
    expect(late.notifier.items.has(reminderIdFor('2026-11-30'))).toBe(false);
  });

  it('adds the new seventh day as the days go by', async () => {
    const { deps, notifier, events, setNow } = setup('2026-11-30T15:00:00Z');
    await syncReminders(deps);
    notifier.items.delete(reminderIdFor('2026-11-30')); // it fired
    setNow('2026-12-01T15:00:00Z');
    await syncReminders(deps);
    expect(notifier.items.has(reminderIdFor('2026-12-07'))).toBe(true);
    expect(events.at(-1)).toEqual(['reminder_scheduled', { count: 1 }]);
  });

  it('cancels only its own reminders when switched off or not allowed', async () => {
    const { deps, notifier } = setup('2026-11-30T15:00:00Z');
    await syncReminders(deps);
    notifier.items.set('someone-else', { at: new Date(), body: 'x' });
    await syncReminders({ ...deps, enabled: () => false });
    expect([...notifier.items.keys()]).toEqual(['someone-else']);

    await syncReminders(deps);
    notifier.status = 'denied';
    expect((await syncReminders(deps)).scheduled).toBe(0);
    expect([...notifier.items.keys()]).toEqual(['someone-else']);
  });

  it('keeps 12:30pm local across the daylight saving change', async () => {
    const { deps, notifier } = setup('2027-03-13T15:00:00Z'); // the day before clocks go forward
    await syncReminders(deps);
    expect(notifier.items.get(reminderIdFor('2027-03-13'))?.at.toISOString()).toBe('2027-03-13T18:30:00.000Z');
    expect(notifier.items.get(reminderIdFor('2027-03-14'))?.at.toISOString()).toBe('2027-03-14T17:30:00.000Z');
  });

  it("a log before 2am counts for the app day before (that's still yesterday)", async () => {
    const night = setup('2026-12-01T07:00:00Z', { todayLogMinutes: () => [24 * 60 + 30] }); // 1am Dec 1 in Chicago
    await syncReminders(night.deps);
    expect(night.notifier.items.has(reminderIdFor('2026-11-30'))).toBe(false);
    expect(night.notifier.items.has(reminderIdFor('2026-12-01'))).toBe(true);
  });
});

describe('meal-slot reminders', () => {
  it('moves from 12:30pm to the slots once they are found: up to 2 a day, at the start of each window', async () => {
    let slots: MealSlot[] = [];
    const { deps, notifier } = setup('2026-11-30T12:00:00Z', { detectedSlots: () => slots }); // 6am
    await syncReminders(deps);
    expect(notifier.items.has(reminderIdFor('2026-11-30'))).toBe(true);

    slots = [BREAKFAST, DINNER];
    expect(await syncReminders(deps)).toEqual({ scheduled: 14, slots, nextNudge: null });
    expect(notifier.items.has(reminderIdFor('2026-11-30'))).toBe(false);
    expect(notifier.items.get(reminderIdFor('2026-11-30', 480))?.at.toISOString()).toBe(
      localTimeToInstant('2026-11-30', 480, TZ).toISOString(),
    );
    expect(notifier.items.get(reminderIdFor('2026-11-30', 1080))?.at.toISOString()).toBe('2026-12-01T00:00:00.000Z'); // 6pm
    const perDay = new Map<string, number>();
    for (const id of notifier.items.keys()) {
      const date = reminderDateFromId(id) ?? '';
      perDay.set(date, (perDay.get(date) ?? 0) + 1);
    }
    expect(Math.max(...perDay.values())).toBe(2);
  });

  it('tracks a newly found set of slots once, and remembers it', async () => {
    const slotMemory = memory();
    const { deps, events } = setup('2026-11-30T12:00:00Z', { detectedSlots: () => [BREAKFAST, DINNER], slotMemory });
    await syncReminders(deps);
    await syncReminders(deps);
    expect(reminderEvents(events)).toEqual([['reminder_slot_detected', { count: 2, slots: 'breakfast,dinner', starts: '480,1080' }]]);
    expect(slotMemory.peek()).toEqual([BREAKFAST, DINNER]);
  });

  it("keeps the remembered slots while the logs aren't loaded, so a cold start doesn't flip back to 12:30pm", async () => {
    const { deps, notifier, events } = setup('2026-11-30T12:00:00Z', { detectedSlots: () => null, slotMemory: memory([DINNER]) });
    expect((await syncReminders(deps)).slots).toEqual([DINNER]);
    expect(notifier.items.has(reminderIdFor('2026-11-30', 1080))).toBe(true);
    expect(notifier.items.has(reminderIdFor('2026-11-30'))).toBe(false);
    expect(reminderEvents(events)).toEqual([]);
  });

  it("a meal logged near a slot cancels that slot's reminder today", async () => {
    let logs: number[] = [];
    const { deps, notifier } = setup('2026-11-30T14:00:00Z', { detectedSlots: () => [BREAKFAST, DINNER], todayLogMinutes: () => logs }); // 8am
    await syncReminders(deps);
    expect(notifier.items.has(reminderIdFor('2026-11-30', 1080))).toBe(true);
    logs = [16 * 60 + 30]; // 4:30pm: inside the 2 hours before dinner's window
    await syncReminders(deps);
    expect(notifier.items.has(reminderIdFor('2026-11-30', 1080))).toBe(false);
    expect(notifier.items.has(reminderIdFor('2026-12-01', 1080))).toBe(true);
  });

  it('honors each slot switch, and all slots off means no reminders (not the 12:30pm default)', async () => {
    let off: string[] = ['breakfast'];
    const { deps, notifier } = setup('2026-11-30T12:00:00Z', { detectedSlots: () => [BREAKFAST, DINNER], slotEnabled: (key) => !off.includes(key) });
    await syncReminders(deps);
    expect([...notifier.items.keys()].every((id) => id.endsWith('-1080'))).toBe(true);
    expect(notifier.items.size).toBe(7);
    off = ['breakfast', 'dinner'];
    await syncReminders(deps);
    expect(notifier.items.size).toBe(0);
  });

  it('opens Log food from a tapped slot reminder too', () => {
    expect(reminderDateFromId(reminderIdFor('2026-11-30', 1080))).toBe('2026-11-30');
  });
});

describe('the evening streak saver', () => {
  const BANNED = /\b(left|remaining|budgets?|goals?|cal\w*)\b/i;

  it('sends one kind 8pm reminder when a streak is lit and nothing is logged today', async () => {
    const { deps, notifier, events } = setup('2026-11-30T15:00:00Z', { streak: () => ({ days: 6, loggedToday: false }) }); // 9am
    await syncReminders(deps);
    const saver = notifier.items.get(streakSaverIdFor('2026-11-30', 6));
    expect(saver?.at.toISOString()).toBe('2026-12-01T02:00:00.000Z'); // 8pm in Chicago
    expect(saver?.body).toMatch(/6-day streak is still lit|6 days in a row/);
    expect(saver?.body).not.toMatch(BANNED);
    expect([...notifier.items.keys()].filter(isStreakSaverId)).toHaveLength(1);
    expect(events).toEqual([['reminder_scheduled', { count: 8, streakDays: 6 }]]);
  });

  it("a log cancels tonight's and sets tomorrow's, so it still comes if the app isn't opened tomorrow", async () => {
    let streak = { days: 6, loggedToday: false };
    const { deps, notifier } = setup('2026-11-30T15:00:00Z', { streak: () => streak, todayLogMinutes: () => (streak.loggedToday ? [9 * 60] : []) });
    await syncReminders(deps);
    streak = { days: 7, loggedToday: true };
    await syncReminders(deps);
    expect([...notifier.items.keys()].filter(isStreakSaverId)).toEqual([streakSaverIdFor('2026-12-01', 7)]);
    expect(notifier.items.get(streakSaverIdFor('2026-12-01', 7))?.at.toISOString()).toBe('2026-12-02T02:00:00.000Z');
  });

  it('waits for a streak of 2 days, and never comes after 8pm', async () => {
    const short = setup('2026-11-30T15:00:00Z', { streak: () => ({ days: 1, loggedToday: false }) });
    await syncReminders(short.deps);
    expect([...short.notifier.items.keys()].some(isStreakSaverId)).toBe(false);
    const late = setup('2026-12-01T03:00:00Z', { streak: () => ({ days: 6, loggedToday: false }) }); // 9pm
    await syncReminders(late.deps);
    expect([...late.notifier.items.keys()].some(isStreakSaverId)).toBe(false);
  });

  it('keeps a saver already set while the logs load, and goes with the reminder switch', async () => {
    let streak: { days: number; loggedToday: boolean } | null = { days: 6, loggedToday: false };
    let enabled = true;
    const { deps, notifier } = setup('2026-11-30T15:00:00Z', { streak: () => streak, enabled: () => enabled });
    await syncReminders(deps);
    streak = null;
    await syncReminders(deps);
    expect(notifier.items.has(streakSaverIdFor('2026-11-30', 6))).toBe(true);
    enabled = false;
    await syncReminders(deps);
    expect(notifier.items.size).toBe(0);
  });

  it('opens Log food when tapped, like the other reminders', () => {
    expect(reminderDateFromId(streakSaverIdFor('2026-11-30', 6))).toBe('2026-11-30');
    expect(isStreakSaverId(streakSaverIdFor('2026-11-30', 6))).toBe(true);
    expect(isStreakSaverId(reminderIdFor('2026-11-30', 1080))).toBe(false);
  });
});

describe('asking for notifications', () => {
  function askedFlag(initial = false) {
    let value = initial;
    return { get: async () => value, set: async () => void (value = true) };
  }

  it('asks once, after the first logged meal', async () => {
    const { deps, notifier } = setup('2026-11-30T15:00:00Z');
    notifier.status = 'undetermined';
    const asked = askedFlag();
    expect(await askAfterFirstMeal(deps, asked)).toBe(true);
    notifier.status = 'undetermined';
    expect(await askAfterFirstMeal(deps, asked)).toBe(false);
    expect(notifier.requests).toBe(1);
  });

  it('never asks with reminders off, or once the phone has an answer', async () => {
    const off = setup('2026-11-30T15:00:00Z', { enabled: () => false });
    off.notifier.status = 'undetermined';
    expect(await askAfterFirstMeal(off.deps, askedFlag())).toBe(false);
    const denied = setup('2026-11-30T15:00:00Z');
    denied.notifier.status = 'denied';
    expect(await askAfterFirstMeal(denied.deps, askedFlag())).toBe(false);
    expect(off.notifier.requests + denied.notifier.requests).toBe(0);
  });

  it('knows its own reminders when one is tapped', () => {
    expect(reminderDateFromId(reminderIdFor('2026-11-30'))).toBe('2026-11-30');
    expect(reminderDateFromId('something-else')).toBeNull();
  });
});

describe('coach nudges (Stage 35)', () => {
  /** A nudge for every meal reminder: its words change with the dish. */
  const nudging = (dish: () => string) => (reminder: { id: string; date: string; minutes: number }) => ({
    id: `${reminder.id}-coach-lunch-${dish().length}`,
    title: 'Lunch is up!',
    body: `${dish()}, +42g puts you at 74g of 112g.`,
  });

  it('puts the coach\'s words on meal reminders, never adding one', async () => {
    const plain = setup('2026-12-07T14:00:00Z');
    await syncReminders(plain.deps);
    const dish = 'Chicken burrito bowl';
    const { deps, notifier, events } = setup('2026-12-07T14:00:00Z', { nudge: nudging(() => dish) });
    const result = await syncReminders(deps);
    expect(notifier.items.size).toBe(plain.notifier.items.size);
    const first = [...notifier.items.entries()][0];
    expect(first[0]).toBe(`${reminderIdFor('2026-12-07')}-coach-lunch-${dish.length}`);
    expect(first[1]).toEqual(expect.objectContaining({ title: 'Lunch is up!', body: 'Chicken burrito bowl, +42g puts you at 74g of 112g.' }));
    expect(reminderDateFromId(first[0])).toBe('2026-12-07');
    expect(events).toContainEqual(['coach_nudge_scheduled', { count: 7 }]);
    expect(result.nextNudge).toEqual({ at: localTimeToInstant('2026-12-07', 12 * 60 + 30, TZ), title: 'Lunch is up!', body: 'Chicken burrito bowl, +42g puts you at 74g of 112g.' });
  });

  it('swaps a nudge when its dish changes, and leaves the rest alone', async () => {
    let dish = 'Chicken burrito bowl';
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { nudge: nudging(() => dish) });
    await syncReminders(deps);
    const before = [...notifier.items.keys()];
    dish = 'Greek chicken pita';
    await syncReminders(deps);
    const after = [...notifier.items.keys()];
    expect(after).toHaveLength(before.length);
    expect(after.some((id) => before.includes(id))).toBe(false);
    expect([...notifier.items.values()][0].body).toBe('Greek chicken pita, +42g puts you at 74g of 112g.');
  });

  it('keeps the plain line where the coach has nothing (and never on the streak saver)', async () => {
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', {
      nudge: (reminder) => (reminder.date === '2026-12-07' ? null : { id: `${reminder.id}-coach-lunch-x`, title: 'Lunch is up!', body: 'Turkey hummus wrap, +30g protein.' }),
      streak: () => ({ days: 4, loggedToday: false }),
    });
    await syncReminders(deps);
    const today = [...notifier.items.entries()].filter(([id]) => id.includes('2026-12-07'));
    expect(today.find(([id]) => id === reminderIdFor('2026-12-07'))?.[1].title).toBeUndefined();
    const saver = today.find(([id]) => isStreakSaverId(id))!;
    expect(saver[1].title).toBeUndefined();
    expect(copy.streakSaver.map((line) => line(4))).toContain(saver[1].body);
    expect(notifier.items.get(`${reminderIdFor('2026-12-08')}-coach-lunch-x`)?.title).toBe('Lunch is up!');
  });

  it('says there is no next nudge when nudges are off', async () => {
    const { deps } = setup('2026-12-07T14:00:00Z', { nudge: () => null });
    expect((await syncReminders(deps)).nextNudge).toBeNull();
  });
});

describe('first-week reminders (Stage 54)', () => {
  /** Day 1 was Monday 2026-12-07: something to try on Tuesday and Wednesday, and Quests arrive on Thursday. */
  const week = newFirstWeek('2026-12-07');
  const words = copy.firstWeek;
  const firstWeek = (record: FirstWeekRecord | null) => {
    const days = new Set<string>();
    return (reminder: { id: string; date: string }) => {
      const key = guideOn(record, reminder.date, true);
      if (!key || days.has(reminder.date)) return null;
      days.add(reminder.date);
      return { id: firstWeekReminderId(reminder.id, key), title: (isTipKey(key) ? words.tipTitle : words.reminderTitle)(words.names[key]), body: words.reminderBodies[key] };
    };
  };

  it("says the day's part of the tour on its first meal reminder, ahead of the coach, and never counts it as a nudge", async () => {
    const { deps, notifier, events } = setup('2026-12-07T14:00:00Z', {
      detectedSlots: () => [BREAKFAST, DINNER],
      firstWeek: firstWeek(week),
      nudge: (reminder) => ({ id: `${reminder.id}-coach-lunch-x`, title: 'Lunch is up!', body: 'Turkey hummus wrap, +30g protein.' }),
    });
    const result = await syncReminders(deps);
    const on = (date: string) => [...notifier.items.entries()].filter(([id]) => id.includes(date)).sort(([, a], [, b]) => a.at.getTime() - b.at.getTime());
    const tuesday = on('2026-12-08');
    expect(tuesday).toHaveLength(2);
    expect(tuesday[0][0]).toBe(`${reminderIdFor('2026-12-08', BREAKFAST.start)}-new-dinner`);
    expect(isFirstWeekReminderId(tuesday[0][0])).toBe(true);
    expect(reminderDateFromId(tuesday[0][0])).toBe('2026-12-08');
    // It's been open all along, so it's worth a try, not new.
    expect(tuesday[0][1]).toEqual(expect.objectContaining({ title: 'Worth a try: Dinner is handled', body: 'One tap picks dinner for everyone at your table.' }));
    // The day's later reminder keeps the coach's words.
    expect(tuesday[1][1].title).toBe('Lunch is up!');
    // A game really is new.
    expect(on('2026-12-10')[0][1]).toEqual(expect.objectContaining({ title: 'New today: Quests', body: 'Your first quests are waiting. Log a meal to tick one off.' }));
    // Day 1 says nothing of its own; days 2 to 7 each do.
    const tour = [...notifier.items.keys()].filter(isFirstWeekReminderId).sort();
    expect(tour.map((id) => id.split('-new-')[1])).toEqual(['dinner', 'coach', 'quests', 'power', 'why', 'wrapped']);
    // 13 meal reminders (this morning's breakfast time has come), 6 are the tour's: the other 7 are the coach's.
    expect(events).toContainEqual(['reminder_scheduled', { count: 13 }]);
    expect(events).toContainEqual(['coach_nudge_scheduled', { count: 7 }]);
    expect(result.nextNudge?.title).toBe('Lunch is up!');
  });

  it('keeps quiet about what was already tried or opened early, and says nothing without a first week', async () => {
    const early: FirstWeekRecord = { ...week, early: ['quests'], seen: ['quests'], tried: ['dinner'] };
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { firstWeek: firstWeek(early) });
    await syncReminders(deps);
    expect([...notifier.items.keys()].filter(isFirstWeekReminderId).map((id) => id.split('-new-')[1])).toEqual(['coach', 'power', 'why', 'wrapped']);
    expect(notifier.items.get(reminderIdFor('2026-12-08'))?.title).toBeUndefined();

    const none = setup('2026-12-07T14:00:00Z', { firstWeek: firstWeek(null) });
    await syncReminders(none.deps);
    expect([...none.notifier.items.keys()].some(isFirstWeekReminderId)).toBe(false);
  });
});

describe('the quiet note before a likely period (Better help 1)', () => {
  const note = { title: copy.cycle.noteTitle, body: copy.cycle.noteBody };

  it('comes at 10am, says nothing about what it is, and is never counted', async () => {
    const { deps, notifier, events } = setup('2026-12-07T14:00:00Z', { enabled: () => false, monthNote: () => ({ date: '2026-12-10', ...note }) });
    await syncReminders(deps);
    // Meal reminders are off, and it still comes: they asked for this one by itself.
    const id = monthNoteId('2026-12-10');
    expect([...notifier.items.keys()]).toEqual([id]);
    expect(notifier.items.get(id)).toEqual({ at: localTimeToInstant('2026-12-10', NOTE_MINUTES, TZ), ...note });
    for (const said of [note.title, note.body, cycleCopyEs.noteTitle, cycleCopyEs.noteBody]) expect(said).not.toMatch(/period|cycle|ciclo|regla|flow/i);
    expect(events).toEqual([]);
  });

  it('moves with the dates, and goes when it is switched off', async () => {
    let date: string | null = '2026-12-10';
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { enabled: () => false, monthNote: () => (date ? { date, ...note } : null) });
    await syncReminders(deps);
    date = '2026-12-12';
    await syncReminders(deps);
    expect([...notifier.items.keys()]).toEqual([monthNoteId('2026-12-12')]);
    date = null;
    await syncReminders(deps);
    expect(notifier.items.size).toBe(0);
  });
});

describe('visit reminders (Stage 51)', () => {
  const visitOn = (date: string | null) => () => (date === null ? null : { date, title: copy.report.reminderTitle, body: copy.report.reminderBody });

  it('says the report is one tap away at 7pm the evening before the visit', async () => {
    // Monday 8am in Chicago; the visit is Thursday.
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { visit: visitOn('2026-12-10') });
    await syncReminders(deps);
    const id = visitReminderId('2026-12-09');
    expect(isVisitReminderId(id)).toBe(true);
    expect(isVisitReminderId(reminderIdFor('2026-12-09'))).toBe(false);
    expect(reminderDateFromId(id)).toBe('2026-12-09');
    const item = notifier.items.get(id);
    expect(item).toEqual({ at: localTimeToInstant('2026-12-09', VISIT_REMINDER_MINUTES, TZ), title: 'Your visit is tomorrow', body: copy.report.reminderBody });
    expect(item?.at.toISOString()).toBe('2026-12-10T01:00:00.000Z');
    expect([...notifier.items.keys()].filter(isVisitReminderId)).toEqual([id]);
  });

  it("says the same for the page for her doctor, under an id that opens it (Better help 4)", async () => {
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { visit: () => ({ date: '2026-12-10', title: copy.visit.reminderTitle, body: copy.visit.reminderBody, page: true }) });
    await syncReminders(deps);
    const id = visitReminderId('2026-12-09', true);
    expect([...notifier.items.keys()].filter(isVisitReminderId)).toEqual([id]);
    expect(isVisitPageReminderId(id)).toBe(true);
    expect(reminderDateFromId(id)).toBe('2026-12-09');
    // Anyone can read a lock screen, so it never says what the visit is about.
    for (const words of [visitCopy, visitCopyEs]) expect(`${words.reminderTitle} ${words.reminderBody}`).not.toMatch(/doctor|médic|period|pregnan|embaraz|baby|bebé|cycle|ciclo|gyn|ginec/i);
  });

  it('skips an evening that has passed, and takes the reminder back when the visit is cleared', async () => {
    // Wednesday 8pm in Chicago: 7pm the evening before a Thursday visit has gone by.
    const late = setup('2026-12-10T02:00:00Z', { visit: visitOn('2026-12-10') });
    await syncReminders(late.deps);
    expect([...late.notifier.items.keys()].some(isVisitReminderId)).toBe(false);

    let visit: string | null = '2026-12-20';
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { visit: () => visitOn(visit)() });
    await syncReminders(deps);
    expect(notifier.items.has(visitReminderId('2026-12-19'))).toBe(true);
    visit = null;
    await syncReminders(deps);
    expect([...notifier.items.keys()].some(isVisitReminderId)).toBe(false);
    // The meal reminders stay.
    expect(notifier.items.size).toBeGreaterThan(0);
  });

  it('stays quiet when reminders are off', async () => {
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { enabled: () => false, visit: visitOn('2026-12-10') });
    await syncReminders(deps);
    expect(notifier.items.size).toBe(0);
  });
});

describe('come-back notes (Stage 55)', () => {
  const words = [
    { title: copy.comeback.noteTitles[0], body: copy.comeback.noteFirst(COMEBACK_XP) },
    { title: copy.comeback.noteTitles[1], body: copy.comeback.noteSecond(6) },
  ];
  const notesOn = (hasLogged = true) => () => ({ hasLogged, words });
  const notes = (items: Map<string, { at: Date; body: string; title?: string }>) => [...items.entries()].filter(([id]) => isComebackNoteId(id)).sort(([a], [b]) => a.localeCompare(b));

  it('sets two notes 9 and 20 days out, after the meal reminders run out, at the first slot with its reminder on', async () => {
    // Monday 8am in Chicago.
    const { deps, notifier, events } = setup('2026-12-07T14:00:00Z', { detectedSlots: () => [BREAKFAST, DINNER], comeback: notesOn() });
    await syncReminders(deps);
    const set = notes(notifier.items);
    expect(set.map(([id]) => id)).toEqual([comebackNoteId('2026-12-16', 1), comebackNoteId('2026-12-27', 2)]);
    expect(set[0][1]).toEqual({ at: localTimeToInstant('2026-12-16', 8 * 60, TZ), title: 'Your flame is ready when you are', body: copy.comeback.noteFirst(50) });
    expect(set[1][1]).toEqual({ at: localTimeToInstant('2026-12-27', 8 * 60, TZ), title: 'Everything you earned is still here', body: copy.comeback.noteSecond(6) });
    expect(set[1][1].body).toContain('6-day best streak');
    // Every meal reminder comes before the first note.
    const meals = [...notifier.items.entries()].filter(([id]) => !isComebackNoteId(id));
    expect(Math.max(...meals.map(([, i]) => i.at.getTime()))).toBeLessThan(set[0][1].at.getTime());
    expect(events.filter(([e]) => e === 'reminder_scheduled')).toEqual([['reminder_scheduled', { count: meals.length + 2 }]]);

    const dinnerOnly = setup('2026-12-07T14:00:00Z', { detectedSlots: () => [BREAKFAST, DINNER], slotEnabled: (key) => key !== 'breakfast', comeback: notesOn() });
    await syncReminders(dinnerOnly.deps);
    expect(notes(dinnerOnly.notifier.items).map(([, i]) => i.at)).toEqual([localTimeToInstant('2026-12-16', 18 * 60, TZ), localTimeToInstant('2026-12-27', 18 * 60, TZ)]);
  });

  it('moves both notes out on the next day the app is opened', async () => {
    const { deps, notifier, setNow } = setup('2026-12-07T14:00:00Z', { comeback: notesOn() });
    await syncReminders(deps);
    setNow('2026-12-08T14:00:00Z');
    await syncReminders(deps);
    expect(notes(notifier.items).map(([id]) => id)).toEqual([comebackNoteId('2026-12-17', 1), comebackNoteId('2026-12-28', 2)]);
  });

  it('takes them back when the switch goes off, and keeps them while the logs load', async () => {
    let on = true;
    let streak: { days: number; loggedToday: boolean } | null = { days: 0, loggedToday: false };
    const { deps, notifier, setNow } = setup('2026-12-07T14:00:00Z', { comeback: () => (on ? notesOn()() : null), streak: () => streak });
    await syncReminders(deps);
    expect(notes(notifier.items)).toHaveLength(2);
    // A cold start the next day: nothing known yet, so the notes stay where they were.
    setNow('2026-12-08T14:00:00Z');
    on = false;
    streak = null;
    await syncReminders(deps);
    expect(notes(notifier.items).map(([id]) => id)).toEqual([comebackNoteId('2026-12-16', 1), comebackNoteId('2026-12-27', 2)]);
    streak = { days: 0, loggedToday: false };
    await syncReminders(deps);
    expect(notes(notifier.items)).toEqual([]);
    expect(notifier.items.size).toBeGreaterThan(0);
  });

  it('says nothing to someone who never logged, or with reminders off', async () => {
    const fresh = setup('2026-12-07T14:00:00Z', { comeback: notesOn(false) });
    await syncReminders(fresh.deps);
    expect(notes(fresh.notifier.items)).toEqual([]);

    const off = setup('2026-12-07T14:00:00Z', { enabled: () => false, comeback: notesOn() });
    await syncReminders(off.deps);
    expect(off.notifier.items.size).toBe(0);
  });

  it('knows the date of a tapped note', () => {
    expect(reminderDateFromId(comebackNoteId('2026-12-16', 2))).toBe('2026-12-16');
  });
});

describe('a new language (Stage 53)', () => {
  afterEach(() => speakForTests('en'));

  it('clears only our reminders, and the next sync writes them in the new words', async () => {
    const { deps, notifier } = setup('2026-12-07T14:00:00Z', { detectedSlots: () => [BREAKFAST, DINNER] });
    await syncReminders(deps);
    const english = [...notifier.items.values()].map((i) => i.body);
    expect(english.length).toBeGreaterThan(0);
    notifier.items.set('someone-elses', { at: new Date(), body: 'kept' });

    speakForTests('es');
    expect(await clearReminders(notifier)).toBe(english.length);
    expect([...notifier.items.keys()]).toEqual(['someone-elses']);

    await syncReminders(deps);
    const spanish = [...notifier.items.entries()].filter(([id]) => id !== 'someone-elses').map(([, i]) => i.body);
    expect(spanish).toHaveLength(english.length);
    expect(spanish.some((body) => !english.includes(body))).toBe(true);
  });
});
