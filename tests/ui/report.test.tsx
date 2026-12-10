// Stage 51: the report for a dietitian, doctor or trainer. A sheet of paper up
// top that changes with each choice; who it's for, 2 or 4 weeks, the parts as
// chips, a name and questions, the visit's day. "Make my report" prints it out,
// stamps it and opens the share sheet. Numbers off keeps grams off the screen.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import type { ReportPrefs } from '@core/careReport.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { checkinStore, clearCheckins, type DayCheckin } from '@/checkin/dayCheckin.ts';
import { copy } from '@/copy/en-US.ts';
import { clearFeel } from '@/feel/feel.ts';
import { clearGlp1, glp1Store } from '@/glp1/glp1.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { resyncReminders } from '@/reminders/index.ts';
import { reportMaker } from '@/report/makeReport';
import { clearReportPrefs } from '@/report/reportPrefs.ts';
import { ReportScreen } from '@/screens/report/ReportScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/reminders/index.ts', () => ({ resyncReminders: jest.fn(async () => 0) }));
jest.mock('@/report/makeReport', () => ({ reportMaker: { kind: 'file', make: jest.fn(), share: jest.fn(), print: jest.fn() } }));
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'America/Chicago' }],
  getLocales: () => [{ languageTag: 'en-US', regionCode: 'US' }],
}));

const make = reportMaker.make as jest.Mock;
const share = reportMaker.share as jest.Mock;
const print = reportMaker.print as jest.Mock;
const params = useLocalSearchParams as jest.Mock;
const t = copy.report;

// Icons render as glyphs from the icon font; leave them out.
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[-\u{F0000}-\u{FFFFD}]/gu, '');
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat)\b/i;
const KEY = 'net-ai/report/v1/user-1';

// Thursday 2026-12-10, noon in Chicago (UTC-6 in December). 4 weeks is Nov 12 to Dec 9.
const NOW = new Date('2026-12-10T18:00:00Z');
const at = (date: string, hour: number, protein: number, foodName = 'Greek yogurt bowl'): MealRecord =>
  meal({ foodName, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: new Date(Date.parse(`${date}T00:00:00Z`) + (hour + 6) * 3600_000).toISOString() });
const dates = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
/** Breakfast and lunch on each day: 30g then 40g protein. */
const week = (from: string, n: number) => dates(from, n).flatMap((d) => [at(d, 8, 30), at(d, 13, 40, 'Chicken rice bowl')]);

function serve(meals: MealRecord[]) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-10T17:59:00.000Z'), recentFrom: '2026-11-01T18:00:00.000Z', recentMeals: meals },
    status: 'ready',
    loads: 1,
  });
}

async function sleepOn(days: string[]) {
  const record: Record<string, DayCheckin> = {};
  for (const date of days) record[date] = { date, quality: 4, hours: 7.5, dayType: 'full', wakeMinutes: 7 * 60, stepsDone: false };
  await act(async () => checkinStore.set({ userId: 'user-1', days: record }));
}

async function flush(ms = 0) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function open(who: Profile = profile) {
  await cacheProfile(who);
  const view = await render(<ReportScreen />);
  await flush();
  return view;
}

async function stored(): Promise<ReportPrefs> {
  return JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
}

/** Taps "Make my report" and lets the sheet print out of the slot. */
async function makeIt() {
  await fireEvent.press(screen.getByTestId('report-make'));
  await flush(3000);
}

const chips = () => screen.getAllByTestId(/^report-part-[a-z0-9]+$/).map((n) => String(n.props.testID).replace('report-part-', ''));
const checked = (part: string) => screen.getByTestId(`report-part-${part}`).props.accessibilityState.checked as boolean;
const onPaper = () => screen.queryAllByTestId(/^report-paper-part-/).map((n) => String(n.props.testID).replace('report-paper-part-', ''));

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await clearReportPrefs('user-1', { erase: true });
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCheckins('user-1', { erase: true });
  params.mockReturnValue({});
  await setReduceMotion(false);
  make.mockResolvedValue({ ok: true, uri: 'file:///r.pdf', pages: 2 });
  share.mockResolvedValue('shared');
  print.mockResolvedValue(true);
  serve(week('2026-12-01', 8));
});

afterEach(async () => {
  setReduceMotion(false);
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('Your report (Stage 51)', () => {
  it('opens on a report for a dietitian over 4 weeks, as a sheet of paper that shows what will be in it', async () => {
    await sleepOn(['2026-12-02', '2026-12-03', '2026-12-04']);
    await open();
    expect(track).toHaveBeenCalledWith('report_opened', { from: 'health' });
    expect(words('report-title')).toBe('Your report');
    expect(words('report-paper-for')).toBe('Prepared for my dietitian');
    expect(words('report-paper-range')).toBe('Nov 12 to Dec 9 (28 days)');
    expect(words('report-range-note')).toBe('Nov 12, 2026 to Dec 9, 2026, full days only');
    expect(screen.getByTestId('report-audience-dietitian').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('report-range-28').props.accessibilityState.selected).toBe(true);

    // Every part as a chip; calories only when asked for.
    expect(chips()).toEqual(['grams', 'calories', 'plants', 'rhythm', 'sleep', 'feel', 'moves', 'foods', 'days']);
    expect(checked('grams')).toBe(true);
    expect(checked('calories')).toBe(false);
    expect(words('report-part-grams-line')).toBe('70g protein a day');
    expect(words('report-part-sleep-line')).toBe('3 nights');
    expect(words('report-part-rhythm-line')).toBe('2 meals a day');
    expect(words('report-part-foods-line')).toBe('2 foods');
    expect(words('report-part-feel-line')).toBe('Nothing yet');
    expect(text()).toContain(t.caloriesNote);

    // The paper: days logged first, then protein; the parts with something in them, grams leading for a dietitian.
    expect(words('report-tile-logged-value')).toBe('8 of 28');
    expect(words('report-tile-protein-value')).toContain('70');
    expect(screen.queryByTestId('report-tile-calories')).toBeNull();
    expect(onPaper()[0]).toBe('grams');
    expect(onPaper()).toContain('sleep');
    expect(onPaper()).not.toContain('feel');
    expect(onPaper()[onPaper().length - 1]).toBe('days');

    expect(screen.queryByTestId('report-few-days')).toBeNull();
    expect(screen.queryByTestId('report-done')).toBeNull();
    expect(words('report-make')).toContain('Make my report');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(text()).toContain(t.privacy);
  });

  it('changes with each choice, and keeps the choices for next time', async () => {
    await sleepOn(['2026-12-02', '2026-12-03']);
    const view = await open();
    await fireEvent.press(screen.getByTestId('report-audience-doctor'));
    await flush();
    expect(words('report-paper-for')).toBe('Prepared for my doctor');
    expect(words('report-question-0')).toBe('Is the way I eat working with my medication?');

    await fireEvent.press(screen.getByTestId('report-range-14'));
    await flush();
    expect(words('report-paper-range')).toBe('Nov 26 to Dec 9 (14 days)');

    await fireEvent.press(screen.getByTestId('report-part-sleep'));
    await flush();
    expect(checked('sleep')).toBe(false);
    expect(screen.getByTestId('report-part-sleep').props.accessibilityLabel).toBe('Sleep, not in the report');
    expect(onPaper()).not.toContain('sleep');

    await fireEvent.press(screen.getByTestId('report-part-calories'));
    await flush();
    expect(checked('calories')).toBe(true);
    expect(words('report-tile-calories-value')).toBe('1,000');
    expect(words('report-part-calories-line')).toBe('1,000 a day');
    expect(text()).not.toContain(t.caloriesNote);

    expect(await stored()).toEqual(expect.objectContaining({ audience: 'doctor', range: 14 }));
    expect((await stored()).parts).toContain('calories');
    expect((await stored()).parts).not.toContain('sleep');

    await view.unmount();
    await open();
    expect(words('report-paper-for')).toBe('Prepared for my doctor');
    expect(screen.getByTestId('report-range-14').props.accessibilityState.selected).toBe(true);
    expect(checked('sleep')).toBe(false);
  });

  it('makes the PDF: it prints out of the slot, gets stamped, and the share sheet opens', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('report-name'), 'Sam');
    await fireEvent.press(screen.getByTestId('report-question-0'));
    expect(screen.getByTestId('report-notes-input').props.value).toBe('Is my protein target right for me?');
    expect(words('report-notes-count')).toBe('34 of 600');
    expect(words('report-paper-for')).toBe('Prepared for my dietitian · Sam');
    // A question tapped in leaves the list.
    expect(words('report-question-0')).toBe('How can I get more fiber in?');

    await fireEvent.press(screen.getByTestId('report-make'));
    await flush();
    expect(screen.getByTestId('report-step')).toBeTruthy();
    await flush(3000);

    expect(make).toHaveBeenCalledTimes(1);
    const [html, page, fileName] = make.mock.calls[0] as [string, { width: number; height: number }, string];
    expect(html).toContain('Food and wellbeing report');
    expect(html).toContain('Prepared for my dietitian &middot; Sam');
    expect(html).toContain('Is my protein target right for me?');
    expect(html).toContain('70g');
    expect(page).toEqual({ width: 612, height: 792 });
    expect(fileName).toBe('Net AI report Dec 10');

    expect(words('report-done-title')).toBe('Your first report');
    expect(words('report-done-body')).toBe('28 days on 2 pages. Send it however you like.');
    expect(screen.getByTestId('report-stamp')).toBeTruthy();
    expect(share).toHaveBeenCalledWith('file:///r.pdf', t.shareTitle);
    expect(track).toHaveBeenCalledWith('report_made', { days: 28, for: 'dietitian', parts: expect.any(Number), logged: 8, pages: 2, numbersOff: false });
    expect(track).toHaveBeenCalledWith('report_shared', { for: 'dietitian' });
    expect(await stored()).toEqual(expect.objectContaining({ made: 1, name: 'Sam', notes: 'Is my protein target right for me?' }));
    expect((await stored()).lastMadeAt).toEqual(expect.any(String));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    await fireEvent.press(screen.getByTestId('report-print'));
    await flush();
    expect(print).toHaveBeenCalledWith('file:///r.pdf');
    expect(track).toHaveBeenCalledWith('report_printed', { for: 'dietitian' });

    await fireEvent.press(screen.getByTestId('report-share'));
    await flush();
    expect(share).toHaveBeenCalledTimes(2);

    expect(words('report-make')).toContain('Make it again');
    await makeIt();
    expect(words('report-done-title')).toBe('Report ready');
    expect((await stored()).made).toBe(2);
  });

  it('skips the wait with Reduce Motion on', async () => {
    await setReduceMotion(true);
    await open();
    await fireEvent.press(screen.getByTestId('report-make'));
    await flush();
    expect(words('report-done-title')).toBe('Your first report');
  });

  it('says so when the app is too old to make a PDF, or the share sheet is not there', async () => {
    make.mockResolvedValueOnce({ ok: false, reason: 'update' });
    await open();
    await makeIt();
    expect(words('report-message')).toBe(t.needsUpdate);
    expect(screen.queryByTestId('report-done')).toBeNull();
    expect(track).not.toHaveBeenCalledWith('report_made', expect.anything());
    expect((await stored()).made).toBe(0);

    make.mockResolvedValueOnce({ ok: false, reason: 'error' });
    await makeIt();
    expect(words('report-message')).toBe(t.failed);

    share.mockResolvedValueOnce('unavailable');
    await makeIt();
    expect(words('report-done-title')).toBe('Your first report');
    expect(words('report-message')).toBe(t.shareUnavailable);
    expect(track).not.toHaveBeenCalledWith('report_shared', expect.anything());
  });

  it('keeps numbers off: no calories at all, and grams go only in the file', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await open();
    expect(chips()).not.toContain('calories');
    expect(checked('grams')).toBe(false);
    expect(screen.queryByTestId('report-tile-protein')).toBeNull();
    expect(text()).not.toMatch(/\b\d+g\b|calorie/i);

    await fireEvent.press(screen.getByTestId('report-part-grams'));
    await flush();
    expect(checked('grams')).toBe(true);
    expect(words('report-part-grams-line')).toBe('Only in the file');
    expect(words('report-grams-quiet')).toBe(t.gramsQuietNote);
    // Still nothing in grams on the screen, paper included.
    expect(screen.queryByTestId('report-tile-protein')).toBeNull();
    expect(text()).not.toMatch(/\b\d+g\b|calorie/i);

    await makeIt();
    const [html] = make.mock.calls[0] as [string];
    expect(html).toContain('70g');
    expect(track).toHaveBeenCalledWith('report_made', expect.objectContaining({ numbersOff: true }));
  });

  it('opened from the GLP-1 page, it is for a doctor and leads with the GLP-1 part; the picker still works', async () => {
    params.mockReturnValue({ for: 'doctor', from: 'glp1' });
    await act(async () =>
      glp1Store.set({
        userId: 'user-1',
        on: true,
        form: 'weekly',
        shotDay: 1,
        tummy: [
          { date: '2026-12-02', kinds: ['nausea'] },
          { date: '2026-12-03', kinds: [] },
        ],
        shieldDays: [],
      } as never),
    );
    await open();
    expect(track).toHaveBeenCalledWith('report_opened', { from: 'glp1' });
    expect(words('report-paper-for')).toBe('Prepared for my doctor');
    expect(chips()).toContain('glp1');
    expect(checked('glp1')).toBe(true);
    expect(words('report-part-glp1-line')).toBe('2 tummy checks');
    expect(onPaper()[0]).toBe('glp1');
    expect(text()).toContain(t.glp1Question);
    expect((await stored()).audience).toBe('doctor');

    await fireEvent.press(screen.getByTestId('report-audience-trainer'));
    await flush();
    expect(words('report-paper-for')).toBe('Prepared for my trainer');
    expect((await stored()).audience).toBe('trainer');
    expect(text()).not.toContain(t.glp1Question);
  });

  it('sets the visit day for a reminder the evening before', async () => {
    await open();
    expect(screen.getByTestId('report-visit-none').props.accessibilityState.selected).toBe(true);
    expect(screen.queryByTestId('report-visit-line')).toBeNull();
    expect(screen.getByTestId('report-visit-2026-12-15').props.accessibilityLabel).toBe('Visit on Dec 15, 2026');

    await fireEvent.press(screen.getByTestId('report-visit-2026-12-15'));
    await flush();
    expect(screen.getByTestId('report-visit-2026-12-15').props.accessibilityState.selected).toBe(true);
    expect(words('report-visit-line')).toBe('Visit Dec 15, 2026. A reminder comes the evening before at 7pm.');
    expect(track).toHaveBeenCalledWith('report_visit_set', { days: 5 });
    expect(resyncReminders).toHaveBeenCalled();
    expect((await stored()).visit).toBe('2026-12-15');

    await fireEvent.press(screen.getByTestId('report-visit-2026-12-10'));
    await flush();
    expect(words('report-visit-line')).toBe(t.visitToday);

    await fireEvent.press(screen.getByTestId('report-visit-none'));
    await flush();
    expect(screen.queryByTestId('report-visit-line')).toBeNull();
    expect(track).toHaveBeenCalledWith('report_visit_set', { cleared: true });
    expect((await stored()).visit).toBeNull();
  });

  it('says no reminder will come when reminders are off', async () => {
    await open({ ...profile, reminderEnabled: false });
    await fireEvent.press(screen.getByTestId('report-visit-2026-12-15'));
    await flush();
    expect(words('report-visit-line')).toBe(t.visitRemindersOff);
  });

  it('still makes a report with only a few days, and says what fills it in', async () => {
    serve(week('2026-12-07', 2));
    const view = await open();
    expect(words('report-few-days')).toBe(t.fewDays(2));
    expect(words('report-tile-logged-value')).toBe('2 of 28');
    await view.unmount();

    serve([]);
    await open();
    expect(words('report-no-days')).toBe(t.noDays);
    expect(words('report-part-grams-line')).toBe('Nothing yet');
    expect(text()).not.toMatch(BANNED);
  });

  it('goes back to where it came from', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('report-back'));
    expect(router.back).toHaveBeenCalled();
  });
});
