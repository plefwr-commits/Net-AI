import type { BabyDay } from '@core/baby.ts';
import { addDays } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import type { ChangeDay } from '@core/perimenopause.ts';
import {
  asksAboutVisit,
  CARE_MAX_CHARS,
  cleanVisitPrefs,
  EMPTY_VISIT_PREFS,
  MAIN_MAX_CHARS,
  offeredQuestions,
  OWN_QUESTIONS_MAX,
  partsWithData,
  pickedQuestions,
  QUESTION_MAX_CHARS,
  QUESTIONS,
  VISIT_LOOK_DAYS,
  visitFacts,
  visitHasDays,
  type VisitInput,
} from '@core/visit.ts';

const TODAY = '2026-12-22';
const back = (n: number) => addDays(TODAY, -n);
const feel = (n: number, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: back(n), sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${back(n)}T15:00:00.000Z`, ...over });
const change = (n: number, over: Partial<ChangeDay> = {}): ChangeDay => ({ date: back(n), flashes: 0, signs: [], had: [], not: [], ...over });
const babyDay = (n: number, ...signs: BabyDay['signs']): BabyDay => ({ date: back(n), signs });
const list = <T>(count: number, f: (n: number) => T) => Array.from({ length: count }, (_, n) => f(n));

const base: VisitInput = {
  today: TODAY,
  cycle: { on: true, cycleDays: 28, periodDays: 5, starts: [], symptoms: [] },
  gentle: false,
  plan: null,
  baby: null,
  babyDays: [],
  changes: null,
  feels: [],
};
const facts = (over: Partial<VisitInput> = {}) => visitFacts({ ...base, ...over });
const withStarts = (...ago: number[]): VisitInput['cycle'] => ({ ...base.cycle, starts: ago.map(back) });
const row = (f: ReturnType<typeof facts>, key: string) => [...f.signs, ...f.changes, ...f.days].find((r) => r.key === key);

const expecting = (due: string | null, week: number | null, longPast = false) =>
  ({ gentle: true, plan: { kind: 'expecting', due }, baby: { kind: 'expecting', due, week, longPast } }) as unknown as Partial<VisitInput>;
const born = (days: number, feeding = true) => ({ gentle: feeding, plan: { kind: 'born', on: back(days), feeding }, baby: { kind: 'born', on: back(days), days, feeding } }) as unknown as Partial<VisitInput>;

describe('the page for her doctor (Better help 4)', () => {
  it('is empty without days, and says so', () => {
    const f = facts();
    expect(visitHasDays(f)).toBe(false);
    expect(partsWithData(f, '')).toEqual([]);
    expect(partsWithData(f, 'Sam')).toEqual(['name']);
    expect(f.ask).toEqual([]);
    expect(f.from).toBe(back(VISIT_LOOK_DAYS - 1));
  });

  it('lists her last periods, newest first, and how far apart they come', () => {
    const f = facts({ cycle: { ...withStarts(3, 32, 60, 91), periodDays: 6 } });
    expect(f.periods).toEqual({ last: back(3), daysAgo: 3, before: [back(32), back(60), back(91)], apart: { least: 28, most: 31 }, length: 6 });
    expect(f.ask).toEqual([]);
    // The usual five days is where the app starts, not something she told it.
    expect(facts({ cycle: withStarts(3) }).periods).toEqual({ last: back(3), daysAgo: 3, before: [], apart: null, length: null });
    // No more than six, and never one that hasn't come yet.
    expect(facts({ cycle: withStarts(-2, 3, 31, 59, 87, 115, 143, 171) }).periods?.before).toHaveLength(5);
  });

  it('counts the days out of the ones she noted, and leaves out a sign that came once', () => {
    const f = facts({ feels: list(30, (n) => feel(n, { sleep: n < 12 ? 2 : 4, gut: n === 0 ? 1 : 4 })) });
    expect(row(f, 'sleep')).toEqual({ key: 'sleep', days: 12, of: 30, timing: null, most: null });
    expect(row(f, 'gut')).toBeUndefined();
    // Nothing from before the eight weeks.
    expect(facts({ feels: [feel(80, { sleep: 1 }), feel(81, { sleep: 1 })] }).days).toEqual([]);
  });

  it('counts a day she said she was tired or low once, wherever she said it', () => {
    const f = facts({
      cycle: { ...withStarts(3), symptoms: [{ date: back(1), kinds: ['tired', 'low_mood'] }, { date: back(4), kinds: ['tired', 'low_mood'] }, { date: back(6), kinds: ['cramps'] }] },
      feels: [feel(1, { energy: 1, mood: 1 }), feel(2)],
    });
    expect(row(f, 'energy')).toMatchObject({ days: 2, of: 4 });
    expect(row(f, 'mood')).toMatchObject({ days: 2, of: 4 });
  });

  it('keeps even one day of heavy flow, and never as a share', () => {
    const f = facts({ cycle: { ...withStarts(3), symptoms: [{ date: back(2), kinds: ['heavy'] }] } });
    expect(row(f, 'heavy')).toEqual({ key: 'heavy', days: 1, of: null, timing: null, most: null });
    expect(f.ask).toEqual([]);
    expect(facts({ cycle: { ...withStarts(3), symptoms: [{ date: back(2), kinds: ['heavy'] }, { date: back(1), kinds: ['heavy'] }] } }).ask).toEqual(['heavy']);
  });

  describe('when in the month', () => {
    const starts = withStarts(1, 29, 57);
    const before = [2, 3, 5, 30, 32];
    it('says so when most of them fall in the week before a period', () => {
      const f = facts({ cycle: starts, feels: list(50, (n) => feel(n, { mood: before.includes(n) ? 2 : 4 })) });
      expect(row(f, 'mood')?.timing).toBe('before');
      expect(f.ask).toEqual(['moodBefore']);
      const cramps = facts({ cycle: { ...starts, symptoms: list(50, (n) => ({ date: back(n), kinds: [0, 1, 28, 29].includes(n) ? (['cramps', 'headache'] as const).slice() : [] })) } });
      expect(row(cramps, 'cramps')?.timing).toBe('during');
      expect(cramps.ask).toEqual(['headaches']);
    });

    it("doesn't when she only ever checks in then, on too few days, or spread over the month", () => {
      expect(row(facts({ cycle: starts, feels: before.map((n) => feel(n, { mood: 2 })) }), 'mood')?.timing).toBeNull();
      expect(row(facts({ cycle: starts, feels: list(50, (n) => feel(n, { mood: [2, 3].includes(n) ? 2 : 4 })) }), 'mood')?.timing).toBeNull();
      expect(row(facts({ cycle: starts, feels: list(50, (n) => feel(n, { mood: n % 5 === 0 ? 2 : 4 })) }), 'mood')?.timing).toBeNull();
      expect(row(facts({ cycle: withStarts(), feels: list(50, (n) => feel(n, { mood: before.includes(n) ? 2 : 4 })) }), 'mood')?.timing).toBeNull();
    });
  });

  describe('periods to ask about', () => {
    it('knows what is typical, too close, too far, uneven and missing', () => {
      const ask = (...ago: number[]) => facts({ cycle: withStarts(...ago) }).ask;
      expect(ask(3, 31, 59, 87)).toEqual([]);
      expect(ask(3, 21, 40, 60)).toEqual(['close']);
      expect(ask(3, 41, 80, 118)).toEqual(['far']);
      expect(ask(3, 26, 60, 83)).toEqual(['uneven']);
      expect(ask(89, 117)).toEqual([]);
      expect(ask(90, 118)).toEqual(['missing']);
      // A gap this long is as likely a date she didn't note.
      expect(ask(3, 110, 230)).toEqual([]);
    });

    it('is one question about perimenopause for someone who follows it, and none after a year', () => {
      const changes = { days: [], goes: [] };
      expect(facts({ cycle: withStarts(3, 26, 60, 83), changes }).ask).toEqual(['shifting']);
      expect(facts({ cycle: withStarts(120), changes }).ask).toEqual(['shifting']);
      expect(facts({ cycle: withStarts(400), changes }).ask).toEqual([]);
    });

    it('puts bleeding after a year without one first, and says not to wait', () => {
      const f = facts({ cycle: withStarts(3, 400), changes: { days: [], goes: [] } });
      expect(f.call).toBe('bled');
      expect(f.ask).toEqual(['bled']);
    });

    it("asks nothing when she isn't following her cycle anymore", () => {
      expect(facts({ cycle: { ...withStarts(120, 148), on: false } }).ask).toEqual([]);
    });
  });

  describe('hot flashes', () => {
    it('says how many days, the most in one, and what goes with them', () => {
      const f = facts({ changes: { days: list(30, (n) => change(n, { flashes: n % 2 ? n % 6 : 0, signs: n < 4 ? ['sweats'] : [] })), goes: ['caffeine'] } });
      expect(row(f, 'flashes')).toEqual({ key: 'flashes', days: 15, of: 30, timing: null, most: 5 });
      expect(row(f, 'sweats')).toMatchObject({ days: 4, of: 30 });
      expect(f.triggers).toEqual(['caffeine']);
      expect(f.ask).toEqual(['flashes']);
      expect(partsWithData(f, '')).toEqual(['changes', 'triggers']);
    });

    it('never names what goes with them when there are none', () => {
      expect(facts({ changes: { days: [change(1), change(2, { signs: ['achy'] }), change(3, { signs: ['achy'] })], goes: ['alcohol'] } }).triggers).toEqual([]);
    });
  });

  describe('pregnant', () => {
    it('says the week and the due date, and only the last period that fits it', () => {
      const due = addDays(TODAY, 280 - 200);
      const f = facts({ ...expecting(due, 28), cycle: withStarts(200, 228, 256) });
      expect(f.stage).toEqual({ kind: 'expecting', due, week: 28 });
      expect(f.periods).toEqual({ last: back(200), daysAgo: 200, before: [], apart: null, length: null });
      expect(facts({ ...expecting(due, 28), cycle: withStarts(300) }).periods).toBeNull();
      expect(facts({ ...expecting(null, null), cycle: withStarts(60) }).periods?.last).toBe(back(60));
      // Never "your period is late".
      expect(f.ask).toEqual([]);
    });

    it('asks about her blood pressure after headaches or swelling, and says to call while it is new', () => {
      const f = facts({ ...expecting(null, 30), babyDays: [babyDay(1, 'swelling'), babyDay(4, 'swelling'), babyDay(5)] });
      expect(f.call).toBe('head');
      expect(f.ask).toEqual(['pressure']);
      expect(facts({ ...expecting(null, 30), babyDays: [babyDay(5, 'swelling'), babyDay(6, 'swelling')] }).call).toBeNull();
    });

    it('leaves out signs of a cycle, and offers what fits the stage', () => {
      const f = facts({ ...expecting(null, 30), cycle: { ...withStarts(200), symptoms: [{ date: back(1), kinds: ['cramps'] }, { date: back(2), kinds: ['cramps'] }] } });
      expect(f.signs).toEqual([]);
      expect(offeredQuestions(f, EMPTY_VISIT_PREFS)).toEqual(['tests', 'safeMeds', 'nightCall', 'birth', 'screenings', 'results', 'comeBack']);
      expect(offeredQuestions(facts(expecting(null, 12)), EMPTY_VISIT_PREFS)).not.toContain('birth');
    });

    it('assumes nothing weeks past the due date, and says only what her plan says without one', () => {
      expect(facts(expecting(back(30), 44, true)).stage).toBeNull();
      expect(facts({ gentle: true }).stage).toEqual({ kind: 'either' });
    });
  });

  describe('with a new baby', () => {
    it("leaves out earlier periods and signs, and doesn't ask why she sleeps badly", () => {
      const f = facts({ ...born(37), cycle: withStarts(300, 328), babyDays: [babyDay(2, 'sore'), babyDay(3, 'sore'), babyDay(40, 'headache'), babyDay(41, 'headache')], feels: list(30, (n) => feel(n, { sleep: 1 })) });
      expect(f.stage).toEqual({ kind: 'born', on: back(37), days: 37, feeding: true });
      expect(f.periods).toBeNull();
      expect(f.signs.map((r) => r.key)).toEqual(['sore']);
      expect(row(f, 'sleep')?.days).toBe(30);
      expect(f.ask).toEqual([]);
      expect(offeredQuestions(f, EMPTY_VISIT_PREFS)).toEqual(['healing', 'moving', 'feedMeds', 'feelings', 'screenings', 'results', 'comeBack']);
      expect(offeredQuestions(facts(born(200, false)), EMPTY_VISIT_PREFS)).toEqual(['feelings', 'screenings', 'results', 'comeBack']);
    });

    it('puts how she feels first when she has been low, and offers it once', () => {
      const f = facts({ ...born(37), feels: list(20, (n) => feel(n, { mood: n % 2 ? 1 : 4, energy: 1 })) });
      expect(f.ask).toEqual(['feelings', 'tired']);
      const offered = offeredQuestions(f, EMPTY_VISIT_PREFS);
      expect(new Set(offered).size).toBe(offered.length);
    });
  });

  it('shows one date and nothing around it after a pregnancy that ended', () => {
    const f = facts({ plan: { kind: 'ended' } as VisitInput['plan'], cycle: withStarts(5, 150, 178) });
    expect(f.stage).toBeNull();
    expect(f.periods).toEqual({ last: back(5), daysAgo: 5, before: [], apart: null, length: null });
    expect(f.ask).toEqual([]);
    expect(facts({ plan: { kind: 'ended' } as VisitInput['plan'], cycle: withStarts(100, 500) }).ask).toEqual([]);
  });

  it('starts with three questions from her days, and then has exactly what she tapped', () => {
    const f = facts({ cycle: { ...withStarts(3, 21, 40, 60), symptoms: [{ date: back(1), kinds: ['heavy'] }, { date: back(2), kinds: ['heavy'] }] }, feels: list(20, (n) => feel(n, { sleep: 1, energy: 1, calm: 1 })) });
    expect(f.ask).toEqual(['heavy', 'close', 'tired', 'sleep', 'stress']);
    expect(pickedQuestions(f, EMPTY_VISIT_PREFS)).toEqual(['heavy', 'close', 'tired']);
    expect(pickedQuestions(f, { picked: [] })).toEqual([]);
    // One she picked stays in reach when her days no longer suggest it.
    expect(offeredQuestions(f, { picked: ['birth', 'sleep'] }).slice(0, 2)).toEqual(['birth', 'heavy']);
    for (const q of f.ask) expect(QUESTIONS).toContain(q);
  });

  it('reads back what she added, and drops anything odd', () => {
    expect(cleanVisitPrefs(null)).toEqual(EMPTY_VISIT_PREFS);
    expect(cleanVisitPrefs({ main: 4, care: null, own: 'x', picked: 'x', out: 'x', language: 'fr' })).toEqual(EMPTY_VISIT_PREFS);
    const read = cleanVisitPrefs({
      main: 'm'.repeat(MAIN_MAX_CHARS + 5),
      care: 'c'.repeat(CARE_MAX_CHARS + 5),
      own: ['  Is it my iron?  ', 'Is it my iron?', '', 7, 'q'.repeat(QUESTION_MAX_CHARS + 5), ...list(12, (n) => `Question ${n}`)],
      picked: ['sleep', 'nope', 'sleep', 'heavy'],
      out: ['days', 'weight', 'name'],
      language: 'en',
    });
    expect(read.main).toHaveLength(MAIN_MAX_CHARS);
    expect(read.care).toHaveLength(CARE_MAX_CHARS);
    expect(read.own).toHaveLength(OWN_QUESTIONS_MAX);
    expect(read.own.slice(0, 2)).toEqual(['Is it my iron?', 'q'.repeat(QUESTION_MAX_CHARS)]);
    expect(read).toMatchObject({ picked: ['sleep', 'heavy'], out: ['name', 'days'], language: 'en' });
  });
});

describe('Coach hears about a visit', () => {
  it.each([
    "I'm seeing my doctor Friday",
    'I have a gyno appointment tomorrow, what do I say?',
    'got an appointment with my OB next week',
    'what should I ask my doctor',
    'What questions should I ask my midwife?',
    'help me get ready for my doctor',
    'Tengo cita médica el viernes',
    'mañana tengo consulta con mi ginecóloga',
    '¿Qué le pregunto a mi doctora?',
    'voy a ver a mi partera',
  ])('%s', (said) => expect(asksAboutVisit(said)).toBe(true));

  it.each([
    'what should I eat after the dentist',
    'my son has a doctor appointment',
    'my little sister is seeing the doctor',
    "my dog's appointment with the doctor is today",
    'mi hijo tiene cita con el doctor',
    'my doctor said to eat more iron',
    'what is a doctor pepper',
    'mi doctora me dijo que coma más hierro',
    'dinner for my husband',
  ])('not %s', (said) => expect(asksAboutVisit(said)).toBe(false));
});
