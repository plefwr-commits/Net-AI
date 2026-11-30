import { reminderIdFor } from '@core/reminders.ts';

import { copy } from '@/copy/en-US.ts';
import {
  askAfterFirstMeal,
  cancelTodaysReminder,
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
  items = new Map<string, { at: Date; body: string }>();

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
  async schedule(id: string, at: Date, body: string) {
    this.items.set(id, { at, body });
  }
  async cancel(id: string) {
    this.items.delete(id);
  }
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
    loggedToday: () => false,
    messages: copy.reminders,
    track: (event, props) => events.push([event, props]),
    ...over,
  };
  return { deps, notifier, events, setNow: (iso: string) => (now = Date.parse(iso)) };
}

describe('reminders', () => {
  it('schedules the next 7 days at 12:30pm local, rotating the three lines, never about calories', async () => {
    const { deps, notifier, events } = setup('2026-11-30T15:00:00Z'); // 9am in Chicago
    expect(await syncReminders(deps)).toBe(7);
    const items = [...notifier.items.entries()].sort(([a], [b]) => a.localeCompare(b));
    expect(items.map(([id]) => id)).toEqual(
      ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(reminderIdFor),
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
    const logged = setup('2026-11-30T15:00:00Z', { loggedToday: () => true });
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
    expect(await syncReminders(deps)).toBe(0);
    expect([...notifier.items.keys()]).toEqual(['someone-else']);
  });

  it('keeps 12:30pm local across the daylight saving change', async () => {
    const { deps, notifier } = setup('2027-03-13T15:00:00Z'); // the day before clocks go forward
    await syncReminders(deps);
    expect(notifier.items.get(reminderIdFor('2027-03-13'))?.at.toISOString()).toBe('2027-03-13T18:30:00.000Z');
    expect(notifier.items.get(reminderIdFor('2027-03-14'))?.at.toISOString()).toBe('2027-03-14T17:30:00.000Z');
  });

  it("logging cancels the reminder for the app day (before 2am, that's still yesterday)", async () => {
    const { deps, notifier } = setup('2026-11-30T15:00:00Z');
    await syncReminders(deps);
    await cancelTodaysReminder(deps);
    expect(notifier.items.has(reminderIdFor('2026-11-30'))).toBe(false);

    const night = setup('2026-12-01T07:00:00Z'); // 1am on Dec 1 in Chicago: the Nov 30 app day
    await syncReminders(night.deps);
    await cancelTodaysReminder(night.deps);
    expect(night.notifier.items.has(reminderIdFor('2026-12-01'))).toBe(true);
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
