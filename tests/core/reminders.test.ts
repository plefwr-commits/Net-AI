import { DEFAULT_REMINDER_MINUTES, messageIndexFor, planReminders, reminderIdFor, reminderToCancelOnLog } from '@core/reminders.ts';
import { reminderLine } from '@/copy/en-US.ts';

const TODAY = '2026-11-30';
describe('reminder time', () => {
  it('is 12:30pm until meal slots exist (Stage 2)', () => {
    expect(DEFAULT_REMINDER_MINUTES).toBe(750);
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
