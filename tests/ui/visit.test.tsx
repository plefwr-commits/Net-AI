// Better help 4: the page she takes to her doctor. Filled in from the days she
// noted, in her voice, with her own questions; she takes off what she likes,
// hands over her phone or shares a PDF. All of it stays on the phone, none of
// it is sent or tracked, and a man's app doesn't change.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';

import { addDays } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { VISIT_DAYS_AHEAD } from '@core/careReport.ts';
import { cleanVisitPrefs, EMPTY_VISIT_PREFS, QUESTIONS, visitFacts, type VisitPrefs } from '@core/visit.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { babyStore, clearBaby } from '@/baby/baby.ts';
import { clearCalm } from '@/calm/calm.ts';
import { copy } from '@/copy/en-US.ts';
import { visitCopyEs } from '@/copy/es/visitCopy.ts';
import { speakForTests } from '@/copy/languageState.ts';
import { visitCopy } from '@/copy/visitCopy.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import { clearFeelGood, feelGoodStore, type FeelGoodData } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { resyncReminders } from '@/reminders/index.ts';
import { reportMaker } from '@/report/makeReport';
import { clearReportPrefs, reportPrefsStore } from '@/report/reportPrefs.ts';
import { CycleScreen } from '@/screens/cycle/CycleScreen.tsx';
import { VisitPageScreen, VisitScreen } from '@/screens/visit/VisitScreen.tsx';
import { visitHtml } from '@/visit/visitHtml.ts';
import { buildVisitPage } from '@/visit/visitPage.ts';
import { clearVisitPrefs, visitPrefsStore } from '@/visit/visitPrefs.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/reminders/index.ts', () => ({ resyncReminders: jest.fn(async () => 0) }));
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'America/Chicago' }],
  getLocales: () => [{ languageTag: 'en-US', regionCode: 'US' }],
}));
jest.mock('@/report/makeReport', () => ({ reportMaker: { kind: 'file', make: jest.fn(), share: jest.fn(), print: jest.fn(), forget: jest.fn() } }));

const make = reportMaker.make as jest.Mock;
const share = reportMaker.share as jest.Mock;
const print = reportMaker.print as jest.Mock;
// Icons render as glyphs from the icon font; leave them out.
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[-\u{F0000}-\u{FFFFD}]/gu, '').replace(/\u00a0/g, ' ');
const text = () => allText(screen.toJSON()).join(' | ').replace(/\u00a0/g, ' ');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|cure|treats|calories?|weight|lbs?|kg)\b/i;
const TODAY = '2026-11-30';
const KEY = 'net-ai/visit/v1/user-1';
const back = (n: number) => addDays(TODAY, -n);
const man = { ...profile, sex: 'male' as const };
const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };
const feel = (n: number, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: back(n), sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${back(n)}T15:00:00.000Z`, ...over });
const rough = Array.from({ length: 20 }, (_, n) => feel(n, { sleep: n < 10 ? 2 : 4 }));

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function put(over: Partial<FeelGoodData> = {}) {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days: rough, ...over }));
}

async function putCycle(starts: string[], more: Partial<ReturnType<typeof cycleStore.get>> = {}) {
  await act(async () => cycleStore.set({ ...cycleStore.get(), userId: 'user-1', on: true, starts, ...more }));
}

async function write(prefs: Partial<VisitPrefs>) {
  await act(async () => visitPrefsStore.set({ userId: 'user-1', ...EMPTY_VISIT_PREFS, ...prefs }));
}

async function open(ui: ReactElement = <VisitScreen />, who: typeof profile = profile) {
  await cacheProfile(who);
  const view = await render(ui);
  await flush();
  return view;
}

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
}

const stored = async (): Promise<VisitPrefs> => JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
const questions = () => screen.queryAllByTestId(/^visit-page-question-/).map((n) => allText(n as never).join(' '));
const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean }).checked;

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z'), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: emptyServerSnapshot('2026-11-30T17:59:00.000Z'), status: 'ready', loads: 1 });
  jest.clearAllMocks();
  make.mockResolvedValue({ ok: true, uri: 'file:///v.pdf', pages: 1 });
  share.mockResolvedValue('shared');
  print.mockResolvedValue(true);
});

afterEach(async () => {
  // Nothing on this page is ever counted, whatever she does on it.
  expect(track).not.toHaveBeenCalled();
  speakForTests('en');
  jest.useRealTimers();
  for (const clear of [clearFeelGood, clearCycle, clearBaby, clearChanges, clearVisitPrefs, clearReportPrefs, clearCalm]) await clear('user-1', { erase: true });
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('the page for her doctor (Better help 4)', () => {
  it('is filled in from the days she noted', async () => {
    await put();
    await putCycle([back(3), back(31), back(60)]);
    await open();
    expect(words('visit-paper-title')).toBe('For my visit');
    expect(words('visit-row-last')).toBe('Last one I noted startedNov 273 days ago');
    expect(words('visit-row-before')).toBe('Before thatOct 30, Oct 1');
    expect(words('visit-row-apart')).toBe('From one to the next28 to 29 days');
    expect(words('visit-row-sleep')).toBe('Slept badly10 of 20 days');
    expect(words('visit-page-felt')).toContain('Oct 6 to Nov 30, out of the days I noted');
    expect(questions()).toEqual(['1. I often sleep badly. What can help?']);
    expect(words('visit-privacy')).toBe('This page stays on your phone. Nobody gets it unless you share it.');
    expect(screen.queryByTestId('visit-empty')).toBeNull();
    expect(screen.queryByTestId('visit-language')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('puts what she wants help with first, saves every letter, and brings it back', async () => {
    await put();
    const view = await open();
    expect(screen.queryByTestId('visit-page-main')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('visit-main'), 'I am worn out.');
    await fireEvent.changeText(screen.getByTestId('visit-care'), 'Vitamin D. Allergic to penicillin.');
    await flush();
    expect(words('visit-page-main')).toBe('What I want help with mostI am worn out.');
    expect(words('visit-page-care')).toBe('What I take, and allergiesVitamin D. Allergic to penicillin.');
    expect(await stored()).toMatchObject({ main: 'I am worn out.', care: 'Vitamin D. Allergic to penicillin.' });
    await view.unmount();
    await act(async () => visitPrefsStore.set({ userId: null, ...EMPTY_VISIT_PREFS }));
    await open();
    expect(screen.getByTestId('visit-main').props.value).toBe('I am worn out.');
    expect(words('visit-page-main')).toContain('I am worn out.');
  });

  it('takes a question off and on, and lets her write her own', async () => {
    await put();
    await open();
    expect(checked('visit-ask-sleep')).toBe(true);
    await press('visit-ask-sleep', 'visit-ask-screenings');
    expect(questions()).toEqual(['1. Am I due for any tests, screenings or vaccines?']);
    expect(screen.queryByTestId('visit-own-add')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('visit-own-input'), '  Is my iron low?  ');
    await press('visit-own-add');
    expect(screen.getByTestId('visit-own-input').props.value).toBe('');
    // Her own come first.
    expect(questions()).toEqual(['1. Is my iron low?', '2. Am I due for any tests, screenings or vaccines?']);
    expect(screen.getByTestId('visit-own-0').props.accessibilityLabel).toBe('Take off: Is my iron low?');
    await press('visit-own-0');
    expect(questions()).toHaveLength(1);
    expect(await stored()).toMatchObject({ own: [], picked: ['screenings'] });
  });

  it('says when that is enough questions of her own', async () => {
    await write({ own: Array.from({ length: 8 }, (_, n) => `Question ${n}?`) });
    await open();
    expect(screen.queryByTestId('visit-own-input')).toBeNull();
    expect(words('visit-own-full')).toContain('Take one off to add another.');
  });

  it('takes any part off, her name too', async () => {
    await put();
    await putCycle([back(3)]);
    await open(<VisitScreen />, { ...profile, displayName: 'Sam' });
    expect(words('visit-paper-name')).toBe('Sam');
    await press('visit-part-name', 'visit-part-periods', 'visit-part-days');
    for (const id of ['visit-paper-name', 'visit-page-periods', 'visit-page-felt']) expect(screen.queryByTestId(id)).toBeNull();
    expect((await stored()).out).toEqual(['name', 'periods', 'days']);
    await press('visit-part-periods');
    expect(screen.getByTestId('visit-page-periods')).toBeTruthy();
  });

  it('shares exactly the page she sees, as a PDF made on the phone', async () => {
    await put();
    await write({ main: 'Is <b>this</b> normal?', out: ['days'] });
    await open();
    await press('visit-share');
    expect(make).toHaveBeenCalledTimes(1);
    const [html, , fileName] = make.mock.calls[0];
    expect(fileName).toBe('My visit Nov 30');
    expect(html).toContain('Is &lt;b&gt;this&lt;/b&gt; normal?');
    expect(html).not.toContain('Slept badly');
    expect(share).toHaveBeenCalledWith('file:///v.pdf', 'Share your page');
    make.mockResolvedValueOnce({ ok: false, reason: 'error' });
    await press('visit-share');
    expect(words('visit-message')).toBe(copy.report.failed);
  });

  it('opens by itself to hand over, with nothing else of hers on the screen', async () => {
    await put();
    await open();
    await press('visit-show');
    expect(router.push).toHaveBeenCalledWith('/visit-page');
    await screen.unmount();
    await open(<VisitPageScreen />);
    expect(words('visit-row-sleep')).toBe('Slept badly10 of 20 days');
    for (const id of ['visit-main', 'visit-questions', 'visit-share', 'visit-parts']) expect(screen.queryByTestId(id)).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    await press('visit-page-close');
    expect((router.back as jest.Mock).mock.calls.length + (router.replace as jest.Mock).mock.calls.length).toBe(1);
  });

  it('starts empty with what to do, and nothing to hand over yet', async () => {
    await put({ days: [] });
    await open();
    expect(words('visit-empty')).toContain('Your page fills in as you go');
    expect(screen.queryByTestId('visit-show')).toBeNull();
    expect(screen.queryByTestId('visit-paper-foot')).toBeNull();
    await press('visit-share');
    expect(make).not.toHaveBeenCalled();
    expect(words('visit-dates')).toContain('Add my last period');
    await press('visit-dates');
    expect(router.push).toHaveBeenCalledWith('/cycle');
    await press('visit-food');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/report', params: { for: 'dietitian' } });
    // The food report notes where it was opened from, so nothing here may say.
    expect(JSON.stringify((router.push as jest.Mock).mock.calls)).not.toContain('from');
    await press('visit-ask-comeBack');
    expect(screen.getByTestId('visit-show')).toBeTruthy();
  });

  it("follows a pregnancy, and says what shouldn't wait for the visit", async () => {
    await put({ topics: ['baby'], days: [] });
    await act(async () => babyStore.set({ userId: 'user-1', plan: { kind: 'expecting', due: '2027-01-25' }, days: [{ date: back(1), signs: ['swelling'] }, { date: TODAY, signs: ['swelling'] }] }));
    await open(<VisitScreen />, pregnant);
    expect(words('visit-row-expecting')).toBe('32 weeks pregnant');
    expect(words('visit-row-due')).toBe('Due aroundJan 25');
    expect(text()).toContain(copy.baby.callLine);
    expect(questions()).toEqual(['1. I have had headaches or swelling. Can we check my blood pressure?']);
    expect(screen.getByTestId('visit-ask-birth')).toBeTruthy();
    // Cycle mode is paused, so there are no dates to fix there.
    expect(screen.queryByTestId('visit-dates')).toBeNull();
  });

  it('puts people before the page when her words are hard', async () => {
    await open();
    expect(screen.queryByTestId('visit-crisis')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('visit-main'), "I don't want to live anymore");
    await flush();
    expect(words('visit-crisis')).toContain('988');
    await press('visit-support');
    expect(router.push).toHaveBeenCalledWith('/support');
  });

  it('keeps the day of the visit, up to three months out, and sets the reminder', async () => {
    await open();
    expect(screen.getAllByTestId(/^visit-day-\d/)).toHaveLength(VISIT_DAYS_AHEAD);
    await press('visit-day-2027-02-10');
    expect(reportPrefsStore.get()).toMatchObject({ visit: '2027-02-10', visitPage: true });
    expect(resyncReminders).toHaveBeenCalled();
    expect(words('visit-day-line')).toBe('Visit Feb 10, 2027. A reminder comes the evening before at 7pm.');
    await press('visit-day-none');
    expect(reportPrefsStore.get()).toMatchObject({ visit: null, visitPage: false });
    expect(screen.queryByTestId('visit-day-line')).toBeNull();
  });

  it('can be in English for the doctor while the app is in Spanish', async () => {
    speakForTests('es');
    await put();
    await open();
    expect(words('visit-paper-title')).toBe('Para mi consulta');
    expect(words('visit-row-sleep')).toBe('Dormí mal10 de 20 días');
    await press('visit-language-en');
    expect(words('visit-paper-title')).toBe('For my visit');
    expect(words('visit-row-sleep')).toBe('Slept badly10 of 20 days');
    // The app around it still speaks Spanish.
    expect(words('visit-title')).toContain('Para tu consulta');
    expect((await stored()).language).toBe('en');
  });

  it("isn't there for a man, unless he turned the help on", async () => {
    await put({ days: [] });
    await open(<VisitScreen />, man);
    expect(text()).not.toContain('For my visit');
    await screen.unmount();
    await put({ on: true });
    await open(<VisitScreen />, man);
    expect(words('visit-paper-title')).toBe('For my visit');
    expect(screen.queryByTestId('visit-dates')).toBeNull();
  });

  it('is one tap from where the app says when to call a doctor', async () => {
    await putCycle([back(3)]);
    await open(<CycleScreen />);
    await press('cycle-visit');
    expect(router.push).toHaveBeenCalledWith('/visit');
    (track as jest.Mock).mockClear();
  });

  it('goes with the account, and stays for the next sign-in otherwise', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('visit-main'), 'Mine');
    await flush();
    await clearVisitPrefs('user-1', { erase: false });
    expect(await stored()).toMatchObject({ main: 'Mine' });
    expect(visitPrefsStore.get().main).toBe('');
    await clearVisitPrefs('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });
});

describe('the page in words', () => {
  const facts = visitFacts({
    today: TODAY,
    cycle: { on: true, cycleDays: 28, periodDays: 6, starts: [back(3), back(31)], symptoms: [] },
    gentle: false,
    plan: null,
    baby: null,
    babyDays: [],
    changes: { days: Array.from({ length: 10 }, (_, n) => ({ date: back(n), flashes: n, signs: [], had: [], not: [] })), goes: ['caffeine', 'alcohol', 'spicy'] },
    feels: rough,
  });
  const page = (language: 'en' | 'es', prefs: Partial<VisitPrefs> = {}) => buildVisitPage({ facts, prefs: { ...EMPTY_VISIT_PREFS, ...prefs }, name: 'Sam', madeOn: TODAY, language });

  it('says what goes with her hot flashes in both languages', () => {
    const row = (language: 'en' | 'es') => page(language).sections.find((s) => s.key === 'felt')!.rows.find((r) => r.key === 'flashes');
    expect(row('en')).toEqual({ key: 'flashes', label: 'Hot flashes', value: '9 of 10 days', notes: ['Up to 9 in one day', 'More hot flashes on days with caffeine, alcohol and spicy food'] });
    expect(row('es')?.notes).toEqual(['Hasta 9 en un día', 'Más bochornos en días con cafeína, alcohol y picante']);
  });

  it('names the year only when a date could be mistaken for another', () => {
    const old = buildVisitPage({ facts: { ...facts, periods: { last: '2025-10-02', daysAgo: 424, before: [], apart: null, length: null } }, prefs: EMPTY_VISIT_PREFS, name: '', madeOn: TODAY, language: 'en' });
    expect(old.sections.find((s) => s.key === 'periods')?.rows[0].value).toBe('Oct\u00a02,\u00a02025');
    expect(old.name).toBeNull();
    expect(page('en').made).toBe('Made Nov\u00a030,\u00a02026');
    expect(page('es').made).toBe('Hecha el 30\u00a0nov\u00a02026');
  });

  it('prints everything that is on the screen, and nothing that could run', () => {
    const p = page('en', { main: '<script>x</script>', own: ['A & B?'], care: 'Iron\nVitamin D' });
    const html = visitHtml(p, { width: 612, height: 792 });
    expect(html).toContain('<html lang="en">');
    expect(html).not.toContain('<script');
    expect(html).toContain('A &amp; B?');
    for (const s of p.sections) for (const r of s.rows) for (const said of [r.label, r.value, ...r.notes]) if (said) expect(html).toContain(said);
    expect(html).toContain(p.foot);
  });

  it('has a question in both languages for every one it can ask, each a question', () => {
    for (const w of [visitCopy, visitCopyEs]) {
      expect(Object.keys(w.page.ask).sort()).toEqual([...QUESTIONS].sort());
      for (const q of Object.values(w.page.ask)) {
        expect(q).toMatch(/\?$/);
        expect(q.length).toBeLessThanOrEqual(110);
      }
    }
    expect(cleanVisitPrefs({ picked: [...QUESTIONS] }).picked).toEqual([...QUESTIONS]);
  });
});
