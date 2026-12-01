import { localTimeToInstant } from '@core/days.ts';
import type { MealRecord } from '@core/meals.ts';
import { detectSlots, MAX_SLOTS, sameSlots, slotCoveredBy, slotKeys, slotName, SLOT_MIN_SPACING_MINUTES } from '@core/mealSlots.ts';
import {
  DEFAULT_REMINDER_MINUTES,
  messageIndexFor,
  planReminders,
  planStreakSaver,
  reminderIdFor,
  STREAK_SAVER_MESSAGE_COUNT,
  STREAK_SAVER_MINUTES,
  streakSaverIdFor,
} from '@core/reminders.ts';

import { copy, reminderLine } from '@/copy/en-US.ts';

const TODAY = '2026-11-30';
const TZ = 'America/Chicago';
const clock = (h: number, m = 0) => h * 60 + m;

describe('reminder time', () => {
  it('is 12:30pm until meal slots exist', () => {
    expect(DEFAULT_REMINDER_MINUTES).toBe(750);
  });
});

describe('the 12:30pm default (no slots yet)', () => {
  const base = { enabled: true, today: TODAY, nowMinutes: clock(9), slotStarts: null, todayLogMinutes: [] };

  it('schedules the next 7 days, one per day', () => {
    const plan = planReminders(base);
    expect(plan).toHaveLength(7);
    expect(plan[0]).toMatchObject({ date: TODAY, minutes: 750, id: reminderIdFor(TODAY) });
    expect(new Set(plan.map((p) => p.date)).size).toBe(7);
    expect(plan[6].date).toBe('2026-12-06');
  });

  it('keeps the Stage 1 rule: any meal logged today before it skips it', () => {
    const after = planReminders({ ...base, todayLogMinutes: [clock(8)] });
    expect(after.map((p) => p.date)).not.toContain(TODAY);
    expect(after).toHaveLength(6);
  });

  it('skips today once the time has passed, and schedules nothing when reminders are off', () => {
    expect(planReminders({ ...base, nowMinutes: 800 }).map((p) => p.date)).not.toContain(TODAY);
    expect(planReminders({ ...base, enabled: false })).toEqual([]);
  });

  it('rotates the three lines, none mentioning calories', () => {
    const lines = planReminders(base).map((p) => reminderLine(p.messageIndex));
    expect(new Set(lines).size).toBe(3);
    expect(messageIndexFor('2026-12-01')).toBe((messageIndexFor(TODAY) + 1) % 3);
    for (const line of lines) expect(line).not.toMatch(/cal|kcal|max/i);
  });
});

let n = 0;
function logAt(date: string, h: number, m = 0): MealRecord {
  n += 1;
  return {
    id: `m-${n}`,
    foodName: 'Meal',
    portion: '1 plate',
    servings: 1,
    caloriesPerServing: 400,
    proteinGPerServing: 30,
    proteinGAtLog: 30,
    isEstimate: true,
    source: 'search',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: localTimeToInstant(date, clock(h, m), TZ).toISOString(),
    timezone: TZ,
  };
}
/** The calendar day after (a log at 12:45am on it belongs to the app day before). */
const addDayIso = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const lastWeek = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];

describe('meal slots', () => {
  it('finds a 2-hour window used on 4 of the last 7 days', () => {
    const lunches = lastWeek.slice(0, 4).map((d, i) => logAt(d, 12, i * 10));
    expect(detectSlots(lunches, TODAY, TZ)).toEqual([expect.objectContaining({ start: clock(11, 0), name: 'lunch', days: 4, logs: 4 })]);
    expect(detectSlots(lunches.slice(0, 3), TODAY, TZ)).toEqual([]);
  });

  it('keeps the best 2, always 3+ hours apart, ranked by days, then logs, then earliest', () => {
    const meals = [
      ...lastWeek.map((d) => logAt(d, 8)), // 7 days of breakfast
      ...lastWeek.slice(0, 5).map((d) => logAt(d, 9, 30)), // close to breakfast: never a second slot
      ...lastWeek.slice(0, 5).map((d) => logAt(d, 18, 30)), // dinner on 5 days
      ...lastWeek.slice(0, 4).map((d) => logAt(d, 13)), // lunch on 4 days
    ];
    const slots = detectSlots(meals, TODAY, TZ);
    expect(slots).toHaveLength(2);
    expect(slots.map((s) => s.name)).toEqual(['breakfast', 'dinner']);
    expect(Math.abs(slots[1].start - slots[0].start)).toBeGreaterThanOrEqual(180);
    // Windows start on the half hour, at the earliest window holding the most.
    expect(slots[0].start % 30).toBe(0);
  });

  it('ignores today and anything older than a week', () => {
    const meals = ['2026-11-20', '2026-11-21', '2026-11-22', TODAY].map((d) => logAt(d, 12));
    expect(detectSlots(meals, TODAY, TZ)).toEqual([]);
  });

  it('keeps a late snack after midnight in the evening before (the day starts at 2am)', () => {
    const snacks = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'].map((d) => logAt(addDayIso(d), 0, 45));
    expect(detectSlots(snacks, TODAY, TZ)).toEqual([expect.objectContaining({ name: 'snack', days: 4 })]);
    expect(detectSlots(snacks, TODAY, TZ)[0].start).toBeGreaterThanOrEqual(24 * 60 - 120);
  });

  it('never finds more than 2 slots, or 2 closer than 3 hours, whatever the logs', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let run = 0; run < 200; run++) {
      const meals = lastWeek.flatMap((d) => Array.from({ length: 1 + Math.floor(rand() * 5) }, () => logAt(d, 5 + Math.floor(rand() * 18), Math.floor(rand() * 60))));
      const slots = detectSlots(meals, TODAY, TZ);
      expect(slots.length).toBeLessThanOrEqual(MAX_SLOTS);
      if (slots.length === 2) expect(slots[1].start - slots[0].start).toBeGreaterThanOrEqual(SLOT_MIN_SPACING_MINUTES);
      for (const slot of slots) expect(slot.days).toBeGreaterThanOrEqual(4);
    }
  });

  it('keys each switch by slot name, numbering a second slot with the same name', () => {
    const snack = (start: number) => ({ start, name: slotName(start), days: 4, logs: 4 });
    expect(slotKeys([snack(clock(15)), snack(clock(22))])).toEqual(['snack', 'snack-2']);
    expect(slotKeys([snack(clock(8)), snack(clock(18))])).toEqual(['breakfast', 'dinner']);
    expect(sameSlots([snack(clock(8))], [{ ...snack(clock(8)), days: 7 }])).toBe(true);
    expect(sameSlots([snack(clock(8))], [snack(clock(8, 30))])).toBe(false);
  });

  it('names slots by when their window starts', () => {
    expect([clock(7), clock(10, 30), clock(14, 30), clock(15), clock(17), clock(21, 30), clock(22)].map(slotName)).toEqual([
      'breakfast', 'lunch', 'lunch', 'snack', 'dinner', 'dinner', 'snack',
    ]);
  });
});

describe('slot reminders', () => {
  const base = { enabled: true, today: TODAY, nowMinutes: clock(6), slotStarts: [clock(8), clock(18)], todayLogMinutes: [] };

  it('fires at the start of each window, never more than 2 a day', () => {
    const plan = planReminders(base);
    expect(plan).toHaveLength(14);
    expect(plan.filter((p) => p.date === TODAY).map((p) => p.minutes)).toEqual([clock(8), clock(18)]);
    expect(new Set(plan.map((p) => p.id)).size).toBe(14);
  });

  it('is cancelled by a meal logged in the 2 hours before its window, or inside it', () => {
    expect(slotCoveredBy(clock(18), [clock(16)])).toBe(true);
    expect(slotCoveredBy(clock(18), [clock(19, 59)])).toBe(true);
    expect(slotCoveredBy(clock(18), [clock(15, 59)])).toBe(false);
    const today = planReminders({ ...base, todayLogMinutes: [clock(7, 15)] }).filter((p) => p.date === TODAY);
    expect(today.map((p) => p.minutes)).toEqual([clock(18)]);
  });

  it('honors the per-slot switches: all off means none, not the default', () => {
    expect(planReminders({ ...base, slotStarts: [clock(18)] }).filter((p) => p.date === TODAY)).toHaveLength(1);
    expect(planReminders({ ...base, slotStarts: [] })).toEqual([]);
  });
});

describe('the evening streak saver', () => {
  const lit = (days: number, loggedToday = false) => ({ days, loggedToday });
  const base = { enabled: true, today: TODAY, nowMinutes: clock(9), slotStarts: null, todayLogMinutes: [] };
  const perDay = (plan: ReturnType<typeof planReminders>, date: string) => plan.filter((p) => p.date === date).map((p) => p.minutes);

  it('is at 8pm, today while today is empty, for a streak of 2 days or more', () => {
    expect(STREAK_SAVER_MINUTES).toBe(clock(20));
    expect(planStreakSaver({ today: TODAY, nowMinutes: clock(9), streak: lit(5) })).toEqual({
      id: streakSaverIdFor(TODAY, 5),
      date: TODAY,
      minutes: clock(20),
      messageIndex: expect.any(Number),
      streakDays: 5,
    });
    expect(planStreakSaver({ today: TODAY, nowMinutes: clock(9), streak: lit(1) })).toBeNull();
    expect(planStreakSaver({ today: TODAY, nowMinutes: clock(9), streak: lit(0) })).toBeNull();
  });

  it("moves to tomorrow once today is logged, and doesn't come after 8pm on an empty day", () => {
    expect(planStreakSaver({ today: TODAY, nowMinutes: clock(9), streak: lit(6, true) })?.date).toBe('2026-12-01');
    expect(planStreakSaver({ today: TODAY, nowMinutes: clock(20), streak: lit(6) })).toBeNull();
    expect(planStreakSaver({ today: TODAY, nowMinutes: clock(25), streak: lit(6) })).toBeNull(); // 1am, still this app day
  });

  it('never makes more than 2 a day: on its day, only the first meal reminder before 6pm stays', () => {
    const slots = planReminders({ ...base, nowMinutes: clock(6), slotStarts: [clock(8), clock(18)], streak: lit(4) });
    expect(perDay(slots, TODAY)).toEqual([clock(8), clock(20)]);
    expect(perDay(slots, '2026-12-01')).toEqual([clock(8), clock(18)]);
    const twoEarly = planReminders({ ...base, nowMinutes: clock(6), slotStarts: [clock(8), clock(12)], streak: lit(4) });
    expect(perDay(twoEarly, TODAY)).toEqual([clock(8), clock(20)]);
    expect(perDay(planReminders({ ...base, streak: lit(4) }), TODAY)).toEqual([clock(12, 30), clock(20)]);
  });

  it('changes nothing without a streak, and is off with reminders off', () => {
    expect(planReminders({ ...base, streak: null })).toEqual(planReminders(base));
    expect(planReminders({ ...base, streak: lit(1) })).toEqual(planReminders(base));
    expect(planReminders({ ...base, enabled: false, streak: lit(9) })).toEqual([]);
  });

  it('has a kind line for each message index that names the streak, never calories or the banned words', () => {
    expect(copy.streakSaver).toHaveLength(STREAK_SAVER_MESSAGE_COUNT);
    for (const line of copy.streakSaver) {
      expect(line(6)).toMatch(/6/);
      expect(line(6)).not.toMatch(/\b(left|remaining|budgets?|goals?|cal\w*|lose|lost)\b/i);
    }
  });
});
