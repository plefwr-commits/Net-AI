// Stage 47: cycle-aware mode. Phases from the days a period started, the cycle
// length learned from the dates, the next two weeks, the symptom check and its
// pattern, foods for each phase, what Coach is told, and the check that keeps
// fertility talk out of Coach's replies.

import { cleanCoachContext, coachReplySpec, coachTopic } from '@core/coachChat.ts';
import {
  canStart,
  cleanCycle,
  cleanStarts,
  cleanSymptomLog,
  CYCLE_DAYS,
  cycleHistory,
  cycleNow,
  FERTILITY_TALK,
  isMonthNoteId,
  learnedCycleDays,
  monthNeed,
  monthNoteId,
  noteDay,
  PERIOD_DAYS,
  phaseDishes,
  phaseFor,
  phaseScore,
  phasesAhead,
  phaseSpans,
  periodSoon,
  readyList,
  signsToAsk,
  STARTS_KEPT,
  symptomIn,
  symptomPattern,
  withFelt,
  withSigns,
  withSymptoms,
} from '@core/cycle.ts';
import { addDays } from '@core/days.ts';
import { recipesFor } from '@core/recipes.ts';

// A Wednesday.
const TODAY = '2026-12-09';
const usual = { cycleDays: CYCLE_DAYS.usual, periodDays: PERIOD_DAYS.usual, today: TODAY };

describe('phases', () => {
  it('splits a 28-day cycle into period, follicular, ovulation and luteal', () => {
    expect(phaseSpans(28, 5)).toEqual([
      { phase: 'period', from: 1, to: 5 },
      { phase: 'follicular', from: 6, to: 12 },
      { phase: 'ovulation', from: 13, to: 15 },
      { phase: 'luteal', from: 16, to: 28 },
    ]);
    expect(phaseFor(1, 28, 5)).toBe('period');
    expect(phaseFor(14, 28, 5)).toBe('ovulation');
    expect(phaseFor(28, 28, 5)).toBe('luteal');
  });

  it('moves ovulation with the cycle length (the luteal phase stays about 14 days)', () => {
    const long = phaseSpans(35, 5);
    expect(long.find((s) => s.phase === 'ovulation')).toEqual({ phase: 'ovulation', from: 20, to: 22 });
    expect(long[long.length - 1]).toEqual({ phase: 'luteal', from: 23, to: 35 });
  });

  it('leaves out a phase too short to have a day', () => {
    expect(phaseSpans(21, 7).map((s) => s.phase)).toEqual(['period', 'ovulation', 'luteal']);
    for (const length of [21, 28, 35, 45]) {
      const spans = phaseSpans(length, 5);
      expect(spans[0].from).toBe(1);
      expect(spans[spans.length - 1].to).toBe(length);
    }
  });
});

describe('the dates', () => {
  it('keeps starts newest first, one a day, about a year of them', () => {
    expect(cleanStarts(['2026-10-01', 'nope', '2026-11-01', '2026-10-01', 4])).toEqual(['2026-11-01', '2026-10-01']);
    const many = Array.from({ length: 20 }, (_, i) => addDays('2025-01-01', i * 28));
    expect(cleanStarts(many)).toHaveLength(STARTS_KEPT);
    expect(cleanStarts(many)[0]).toBe(many[many.length - 1]);
    expect(cleanStarts(null)).toEqual([]);
  });

  it('learns the cycle length from the gaps between starts, skipping a missed log', () => {
    expect(learnedCycleDays(['2026-11-20'])).toBeNull();
    expect(learnedCycleDays(['2026-11-20', '2026-10-20', '2026-09-19'])).toBe(31);
    // A 90-day gap is a missed log, not a cycle.
    expect(learnedCycleDays(['2026-11-20', '2026-08-22'])).toBeNull();
    expect(learnedCycleDays(['2026-11-20', '2026-10-21', '2026-07-23'])).toBe(30);
    // Never outside the usual range.
    expect(learnedCycleDays(['2026-11-20', '2026-10-04'])).toBe(CYCLE_DAYS.max);
  });

  it('lists the past cycles with their lengths', () => {
    expect(cycleHistory(['2026-10-06', '2026-12-01', '2026-11-03'])).toEqual([
      { start: '2026-12-01', days: null },
      { start: '2026-11-03', days: 28 },
      { start: '2026-10-06', days: 28 },
    ]);
  });
});

describe('where they are now', () => {
  it('needs a start, and a fresh one', () => {
    expect(cycleNow({ ...usual, starts: [] })).toBeNull();
    expect(cycleNow({ ...usual, starts: [addDays(TODAY, -90)] })).toBeNull();
    expect(cycleNow({ ...usual, starts: [addDays(TODAY, -89)] })).not.toBeNull();
    // A start in the future is not counted.
    expect(cycleNow({ ...usual, starts: ['2026-12-20'] })).toBeNull();
  });

  it('works out the day, the phase and the next period', () => {
    const now = cycleNow({ ...usual, starts: ['2026-12-01'] });
    expect(now).toMatchObject({ day: 9, phase: 'follicular', length: 28, learned: false, periodDays: 5, lastStart: '2026-12-01', nextStart: '2026-12-29', daysToNext: 20, late: false, veryLate: false });
    expect(now?.spans).toEqual(phaseSpans(28, 5));
    expect(cycleNow({ ...usual, starts: [TODAY] })).toMatchObject({ day: 1, phase: 'period' });
  });

  it('uses the learned length over the one they set', () => {
    const now = cycleNow({ ...usual, cycleDays: 28, starts: ['2026-12-01', '2026-10-27'] });
    expect(now).toMatchObject({ length: 35, learned: true, nextStart: '2027-01-05' });
  });

  it('keeps the period inside a short cycle', () => {
    expect(cycleNow({ starts: ['2026-12-01'], cycleDays: 21, periodDays: 10, today: TODAY })?.periodDays).toBe(7);
  });

  it('says late once past the usual length, and very late a week after that (the phase stays luteal)', () => {
    const late = cycleNow({ ...usual, starts: ['2026-11-05'] });
    expect(late).toMatchObject({ day: 35, phase: 'luteal', late: true, veryLate: false, daysToNext: -6 });
    expect(cycleNow({ ...usual, starts: ['2026-11-04'] })).toMatchObject({ day: 36, late: true, veryLate: true });
  });

  it('shows the next two weeks, wrapping into the next cycle', () => {
    const now = cycleNow({ ...usual, starts: ['2026-11-15'] });
    if (!now) throw new Error('expected a cycle');
    const ahead = phasesAhead(now, TODAY);
    expect(ahead).toHaveLength(14);
    expect(ahead[0]).toEqual({ date: TODAY, phase: 'luteal', day: 25 });
    expect(ahead.slice(0, 6).map((a) => a.day)).toEqual([25, 26, 27, 28, 1, 2]);
    expect(ahead[4].phase).toBe('period');
    expect(ahead[13].date).toBe(addDays(TODAY, 13));
  });

  it('shows nothing ahead while a period is late (it cannot be known)', () => {
    const late = cycleNow({ ...usual, starts: ['2026-11-05'] });
    if (!late) throw new Error('expected a cycle');
    expect(phasesAhead(late, TODAY)).toEqual([]);
  });
});

describe('the symptom check', () => {
  it('keeps only known symptoms, one check a day, the last 60 days', () => {
    expect(cleanSymptomLog({ date: TODAY, kinds: ['cramps', 'made_up', 'tired'] })).toEqual({ date: TODAY, kinds: ['cramps', 'tired'] });
    expect(cleanSymptomLog({ date: 'today', kinds: [] })).toBeNull();
    expect(cleanSymptomLog({ date: TODAY })).toBeNull();
    const logs = [{ date: '2026-12-08', kinds: ['cramps' as const] }, { date: '2026-09-01', kinds: ['tired' as const] }];
    const next = withSymptoms(logs, { date: TODAY, kinds: ['bloating'] }, addDays(TODAY, -60));
    expect(next).toEqual([
      { date: TODAY, kinds: ['bloating'] },
      { date: '2026-12-08', kinds: ['cramps'] },
    ]);
    // A new check today replaces the old one, and an empty one is "all good".
    expect(withSymptoms(next, { date: TODAY, kinds: [] }, addDays(TODAY, -60))[0]).toEqual({ date: TODAY, kinds: [] });
  });

  it('finds a pattern once a symptom comes up on 3 days in one phase', () => {
    const starts = ['2026-11-11'];
    const two = [
      { date: '2026-11-11', kinds: ['cramps' as const] },
      { date: '2026-11-12', kinds: ['cramps' as const, 'tired' as const] },
    ];
    expect(symptomPattern(two, starts, 28, 5)).toBeNull();
    const three = [...two, { date: '2026-11-13', kinds: ['cramps' as const] }];
    expect(symptomPattern(three, starts, 28, 5)).toEqual({ kind: 'cramps', phase: 'period', days: 3 });
    // Checks from before any start don't count.
    expect(symptomPattern([{ date: '2026-11-01', kinds: ['cramps'] }, ...two], starts, 28, 5)).toBeNull();
  });

  it('places a check in the cycle it belongs to', () => {
    const starts = ['2026-12-01', '2026-11-03'];
    const logs = ['2026-11-25', '2026-11-26', '2026-11-28'].map((date) => ({ date, kinds: ['cravings' as const] }));
    expect(symptomPattern(logs, starts, 28, 5)).toEqual({ kind: 'cravings', phase: 'luteal', days: 3 });
  });
});

describe('foods for each phase', () => {
  it('scores a dish by the phase foods in it', () => {
    expect(phaseScore({ name: 'Lentil and spinach stew', ingredients: ['lentils', 'spinach', 'tomato'] }, 'period')).toBe(3);
    expect(phaseScore({ name: 'Plain toast', ingredients: ['bread', 'butter'] }, 'luteal')).toBe(0);
  });

  it('finds up to three dishes for every phase, meal and eating style, best match first', () => {
    for (const phase of ['period', 'follicular', 'ovulation', 'luteal'] as const) {
      for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
        for (const diet of ['any', 'vegetarian', 'vegan'] as const) {
          const prefs = { diet, avoid: [], focus: null };
          const dishes = phaseDishes(phase, meal, prefs);
          expect(dishes.length).toBeGreaterThan(0);
          expect(dishes.length).toBeLessThanOrEqual(3);
          const fit = recipesFor(meal, prefs).map((r) => r.key);
          for (const d of dishes) expect(fit).toContain(d.key);
          const scores = dishes.map((d) => phaseScore(d, phase));
          expect([...scores].sort((a, b) => b - a)).toEqual(scores);
        }
      }
    }
  });

  it('keeps out foods they avoid', () => {
    const dishes = phaseDishes('period', 'breakfast', { diet: 'any', avoid: ['eggs'], focus: null }, 10);
    expect(dishes.every((d) => !d.contains.includes('eggs'))).toBe(true);
  });
});

describe('her cycle and her day, together (Better help 1)', () => {
  /** Where someone is on a day of a 28-day cycle with a 5-day period. */
  const on = (day: number) => {
    const now = cycleNow({ ...usual, starts: [addDays(TODAY, 1 - day)] });
    if (!now) throw new Error('no date');
    return now;
  };

  it('asks about a heavy flow only while bleeding, and nothing the check-in already asks', () => {
    expect(signsToAsk(on(2))).toEqual(['heavy', 'cramps', 'bloating', 'headache', 'tender']);
    expect(signsToAsk(on(10))).toEqual(['cramps', 'bloating', 'headache', 'tender']);
    // They just said it started, a day the dates didn't know about.
    expect(signsToAsk(on(27), true)[0]).toBe('heavy');
    expect([on(2), on(20), on(24), on(28), on(31)].map((n) => canStart(n))).toEqual([false, false, true, true, true]);
  });

  it('gets ready in the last three days and while it is due, and stops once it is very late', () => {
    expect([on(25), on(26), on(28), on(29), on(33), on(40)].map(periodSoon)).toEqual([false, true, true, true, true, false]);
    expect(periodSoon(on(3))).toBe(false);
  });

  it('leans on iron during a period and on filling food the week before', () => {
    expect([on(1), on(5), on(6), on(14), on(21), on(22), on(28), on(40)].map(monthNeed)).toEqual(['period', 'period', null, null, null, 'before', 'before', null]);
  });

  it('puts the note two days before at 10am, and on to the next cycle once that has passed', () => {
    const now = on(20);
    expect(now.daysToNext).toBe(9);
    expect(noteDay(now, TODAY, 600)).toBe(addDays(TODAY, 7));
    expect(noteDay(on(27), TODAY, 9 * 60)).toBe(TODAY);
    expect(noteDay(on(27), TODAY, 10 * 60)).toBe(addDays(TODAY, 28));
    expect(noteDay(on(28), TODAY, 600)).toBe(addDays(TODAY, 27));
    // Its id, which sits in the phone's own list, says nothing about it.
    const id = monthNoteId(TODAY);
    expect(isMonthNoteId(id)).toBe(true);
    expect(id).not.toMatch(/cycle|period|month/i);
  });

  it('keeps what the check-in heard next to what was tapped on the cycle page', () => {
    expect(withSigns(['cramps', 'cravings', 'tired'], ['bloating'])).toEqual(['bloating', 'cravings', 'tired']);
    expect(withSigns(['cramps'], [])).toEqual([]);
  });

  it("learns from the check-in's own answers without asking twice, and never counts a heavy flow as a pattern", () => {
    const start = '2026-11-20';
    const felt = [26, 27, 28].map((day) => ({ date: addDays(start, day - 1), energy: 1, mood: 4, craving: null }));
    expect(symptomPattern([], [start], 28, 5)).toBeNull();
    expect(symptomPattern(withFelt([], felt), [start], 28, 5)).toEqual({ kind: 'tired', phase: 'luteal', days: 3 });
    // Both on one day: one entry, each thing once.
    expect(withFelt([{ date: TODAY, kinds: ['tired', 'cramps'] }], [{ date: TODAY, energy: 2, mood: 2, craving: 'sweet' }])).toEqual([{ date: TODAY, kinds: ['cramps', 'cravings', 'low_mood', 'tired'] }]);
    expect(withFelt([], [{ date: TODAY, energy: 4, mood: 4, craving: 'fresh' }])).toEqual([{ date: TODAY, kinds: [] }]);
    const heavy = [1, 2, 3].map((day) => ({ date: addDays(start, day - 1), kinds: ['heavy' as const] }));
    expect(symptomPattern(heavy, [start], 28, 5)).toBeNull();
  });

  it('lists things worth having at home that suit how they eat, new iron foods each cycle', () => {
    const anyone = { diet: 'any' as const, avoid: [], focus: null };
    const names = (prefs: Parameters<typeof readyList>[0], lastStart = '2026-12-19') => readyList(prefs, { lastStart }).map((i) => i.key);
    expect(names(anyone)).toHaveLength(6);
    expect(names(anyone).slice(2)).toEqual(['oranges', 'bananas', 'dark-chocolate', 'pads']);
    expect(names(anyone, '2026-11-21').slice(0, 2)).not.toEqual(names(anyone).slice(0, 2));
    for (let n = 0; n < 12; n++) {
      const start = addDays('2026-01-05', n * 28);
      expect(names(anyone, start)).not.toEqual(expect.arrayContaining(['liver']));
      expect(names({ ...anyone, diet: 'vegan' }, start).slice(0, 2)).not.toEqual(expect.arrayContaining(['beef']));
      expect(names({ ...anyone, diet: 'vegan' }, start)).not.toContain('dark-chocolate');
      expect(names({ ...anyone, practices: ['keto'] }, start).filter((k) => ['bananas', 'oranges', 'beans', 'lentils', 'quinoa'].includes(k))).toEqual([]);
      expect(names({ ...anyone, leaveOut: ['bananas'] }, start)).not.toContain('bananas');
      expect(names({ ...anyone, avoid: ['nuts', 'soy', 'gluten'] }, start).filter((k) => ['cashews', 'tofu', 'edamame', 'cereal'].includes(k))).toEqual([]);
    }
  });
});

describe('Coach and cycle-aware mode', () => {
  it('is told the phase, the day and today\'s check, never the dates', () => {
    expect(cleanCycle({ phase: 'luteal', day: 24, late: false, symptoms: ['cravings', 'x'], starts: ['2026-11-15'] })).toEqual({ phase: 'luteal', day: 24, late: false, symptoms: ['cravings'] });
    expect(cleanCycle({ phase: 'luteal', day: 40, late: true })).toEqual({ phase: 'luteal', day: 40, late: true, symptoms: [] });
    expect(cleanCycle({ phase: 'fertile', day: 12 })).toBeNull();
    expect(cleanCycle({ phase: 'period', day: 0 })).toBeNull();
    expect(cleanCycle({ phase: 'period', day: 2.5 })).toBeNull();
    expect(cleanCycle({ phase: 'period', day: 91 })).toBeNull();
    expect(cleanCycle(null)).toBeNull();
    expect(cleanCoachContext({ cycle: { phase: 'period', day: 2 } }, TODAY).cycle).toEqual({ phase: 'period', day: 2, late: false, symptoms: [] });
    expect(cleanCoachContext({}, TODAY).cycle).toBeNull();
  });

  it('spots a period symptom in a message', () => {
    expect(symptomIn('I have awful cramps today')).toBe('cramps');
    expect(symptomIn('So bloated right now')).toBe('bloating');
    expect(symptomIn('migraine again')).toBe('headache');
    expect(symptomIn('PMS is rough this week')).toBe('low_mood');
    expect(symptomIn('sore breasts this week')).toBe('tender');
    expect(symptomIn("what's for dinner")).toBeNull();
  });

  it('keeps symptom questions out of the medical topic unless they name a medicine', () => {
    expect(coachTopic('I have cramps, what should I eat?')).not.toBe('medical');
    expect(coachTopic('can I take meds for cramps')).toBe('medical');
  });

  it('spots fertility talk in a reply', () => {
    for (const bad of ['This is your fertile window.', 'You are fertile today.', 'These are your safe days.', "You can't get pregnant this week.", 'Your chances of getting pregnant are low now.', 'You’re fertile today.']) {
      expect(FERTILITY_TALK.test(bad)).toBe(true);
    }
    for (const fine of ['For birth control or planning a pregnancy, talk with your doctor.', 'Energy often peaks around ovulation.', 'Iron foods help on your period.']) {
      expect(FERTILITY_TALK.test(fine)).toBe(false);
    }
  });

  it('rejects a reply with fertility talk only while the mode is on', () => {
    const reply = { reply: 'You are in your fertile window, so eat well.', actions: [], suggestions: [], dish: [], remember: [] };
    expect(coachReplySpec({ cycle: true }).check?.(reply)).toBe('gives fertility advice');
    expect(coachReplySpec().check?.(reply)).toBeNull();
    expect(coachReplySpec({ cycle: true }).check?.({ ...reply, reply: 'Luteal days run hungrier. Oats with yogurt and berries hold you well.' })).toBeNull();
  });
});
