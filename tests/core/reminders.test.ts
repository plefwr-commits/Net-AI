import { emptyDay } from '@core/homeState.ts';
import {
  DEFAULT_REMINDER_MINUTES,
  median,
  messageIndexFor,
  planReminders,
  reminderIdFor,
  reminderMinutes,
  reminderToCancelOnLog,
} from '@core/reminders.ts';
import { reminderLine } from '@/copy/en-US.ts';

const TODAY = '2026-11-30';
const firstLog = (date: string, minutes: number) => ({ ...emptyDay(date), mealCount: 1, firstLogMinutes: minutes });

describe('reminder time', () => {
  it('defaults to 12:30pm until there is data', () => {
    expect(DEFAULT_REMINDER_MINUTES).toBe(750);
    expect(reminderMinutes([], TODAY)).toBe(750);
  });

  it('is the median first-log time over the last 7 days', () => {
    expect(median([480, 720, 600])).toBe(600);
    expect(median([480, 600])).toBe(540);
    const days = [firstLog('2026-11-27', 480), firstLog('2026-11-28', 720), firstLog('2026-11-29', 600)];
    expect(reminderMinutes(days, TODAY)).toBe(600);
  });

  it('ignores days older than 7 days, and today', () => {
    const days = [firstLog('2026-11-22', 60), firstLog('2026-11-23', 700), firstLog(TODAY, 300)];
    expect(reminderMinutes(days, TODAY)).toBe(700);
  });
});

describe('reminder plan', () => {
  const base = { enabled: true, today: TODAY, nowMinutes: 9 * 60, reminderMinutes: 750, loggedToday: false };

  it('schedules the next 7 days, one per day', () => {
    const plan = planReminders(base);
    expect(plan).toHaveLength(7);
    expect(plan[0]).toMatchObject({ date: TODAY, minutes: 750, id: reminderIdFor(TODAY) });
    expect(new Set(plan.map((p) => p.date)).size).toBe(7);
    expect(plan[6].date).toBe('2026-12-06');
  });

  it("is cancelled for today once the user logs today", () => {
    const before = planReminders(base);
    expect(reminderToCancelOnLog(TODAY)).toBe(before[0].id);
    const after = planReminders({ ...base, loggedToday: true });
    expect(after.map((p) => p.date)).not.toContain(TODAY);
    expect(after).toHaveLength(6);
  });

  it('skips today when the time has already passed', () => {
    expect(planReminders({ ...base, nowMinutes: 800 }).map((p) => p.date)).not.toContain(TODAY);
  });

  it('schedules nothing when reminders are off', () => {
    expect(planReminders({ ...base, enabled: false })).toEqual([]);
  });

  it('rotates the three lines, none mentioning calories', () => {
    const lines = planReminders(base).map((p) => reminderLine(p.messageIndex));
    expect(new Set(lines).size).toBe(3);
    expect(messageIndexFor('2026-12-01')).toBe((messageIndexFor(TODAY) + 1) % 3);
    for (const line of lines) expect(line).not.toMatch(/cal|kcal|max/i);
  });
});
