import { addDays } from '@core/days.ts';
import { cycleNow } from '@core/cycle.ts';
import { FEEL_GOOD_DIMS, type FeelGoodDay } from '@core/feelGood.ts';
import type { NutrientWeek } from '@core/nutrients.ts';
import type { ChangeDay } from '@core/perimenopause.ts';
import { asksWhy, type Clue, CLUES, CLUES_SHOWN, cleanVote, feelsOff, gestureFits, OWN_DAYS, ownDays, smallThing, VOTE_KEEP_DAYS, whyFor, type WhyInput, type WhyVote, withVote } from '@core/why.ts';

const TODAY = '2026-12-22';
const NOON = 12 * 60;
const back = (n: number) => addDays(TODAY, -n);
const feel = (n: number, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: back(n), sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${back(n)}T15:00:00.000Z`, ...over });
const change = (n: number, over: Partial<ChangeDay> = {}): ChangeDay => ({ date: back(n), flashes: 0, signs: [], had: [], not: [], ...over });
const ate = (n: number, hour: number, foodName = 'Rice bowl') => ({ date: back(n), minutes: hour * 60, foodName });
const list = <T>(count: number, f: (n: number) => T) => Array.from({ length: count }, (_, n) => f(n));
const week = (over: { iron?: number; fiber?: number | null; logged?: number } = {}): NutrientWeek => ({
  iron: { days: [], daysHad: over.iron ?? 6, foods: [] },
  calcium: { days: [], daysHad: 6, foods: [] },
  fiber: { days: [], averageG: over.fiber === undefined ? 28 : over.fiber },
  loggedDays: over.logged ?? 7,
});

const base: WhyInput = {
  today: TODAY,
  minutes: NOON,
  feels: [feel(0)],
  meals: [ate(0, 9)],
  workouts: [],
  cycle: null,
  changes: null,
  baby: null,
  either: false,
  daysSinceShot: null,
  glasses: 0,
  week: week(),
  fiberTargetG: 28,
};
const why = (dim: Parameters<typeof whyFor>[0], over: Partial<WhyInput> = {}, votes: WhyVote[] = []) => whyFor(dim, { ...base, ...over }, votes, 'window');
const keys = (w: { clues: Clue[] }) => w.clues.map((c) => c.key);
const cycle = (lastAgo: number, more: Partial<NonNullable<WhyInput['cycle']>> = {}): NonNullable<WhyInput['cycle']> => {
  const starts = [lastAgo, lastAgo + 28, lastAgo + 56, lastAgo + 84].map(back);
  return { now: cycleNow({ starts, cycleDays: 28, periodDays: 5, today: TODAY })!, cycleDays: 28, periodDays: 5, starts, symptoms: [], ...more };
};
const expecting = (stage: 'first' | 'second' | 'third' | null, longPast = false) => ({ kind: 'expecting', due: null, week: null, stage, dueNow: false, longPast }) as WhyInput['baby'];
const born = (days: number) => ({ kind: 'born', on: back(days), feeding: true, days, stage: 'newborn', active: true }) as WhyInput['baby'];

describe('why do I feel like this?', () => {
  it('starts from what was lowest today', () => {
    expect(feelsOff(null)).toEqual([]);
    expect(feelsOff(feel(0))).toEqual([]);
    expect(feelsOff(feel(0, { energy: 2, mood: 1, sleep: 2 }))).toEqual(['mood', 'energy', 'sleep']);
  });

  it('has nothing to say when nothing she noted fits, and still offers one small thing', () => {
    for (const dim of FEEL_GOOD_DIMS) {
      const w = why(dim);
      expect(keys(w)).toEqual([]);
      expect(w.putAway).toBe(0);
      expect(w.small).toEqual({ kind: 'gesture', key: 'window' });
    }
  });

  it('points to last night, and says once when there were several', () => {
    expect(keys(why('energy', { feels: [feel(0, { sleep: 2 })] }))).toEqual(['night']);
    const several = why('energy', { feels: [feel(0, { sleep: 2 }), feel(1, { sleep: 1 }), feel(2), feel(3, { sleep: 2 })] });
    expect(several.clues).toEqual([{ key: 'nights', n: 3, of: 4, own: null, yes: false }]);
    // A good night today isn't tired from the ones before it.
    expect(keys(why('energy', { feels: [feel(0), feel(1, { sleep: 1 }), feel(2, { sleep: 1 }), feel(3, { sleep: 1 })] }))).toEqual([]);
  });

  it('never blames a bad night on the bad night, or stress on the stress', () => {
    const rough = { feels: [feel(0, { sleep: 1, calm: 1 })] };
    expect(keys(why('sleep', rough))).toEqual([]);
    expect(keys(why('calm', rough))).toEqual(['night']);
  });

  it('knows the time of the month, a heavy day over the period, and nothing once it is late', () => {
    expect(keys(why('mood', { cycle: cycle(24) }))).toEqual(['before']);
    expect(keys(why('energy', { cycle: cycle(1) }))).toEqual(['period']);
    expect(keys(why('energy', { cycle: cycle(1, { symptoms: [{ date: TODAY, kinds: ['heavy'] }] }) }))).toEqual(['heavy']);
    expect(keys(why('energy', { cycle: cycle(12) }))).toEqual([]);
  });

  it('treats a long wait since a meal as a reason to eat, only for someone who logs', () => {
    const logs = [ate(1, 9), ate(2, 9), ate(3, 9)];
    const none = why('energy', { meals: logs });
    expect(keys(none)).toEqual(['noFood']);
    expect(none.small).toEqual({ kind: 'eat' });
    expect(keys(why('energy', { meals: logs.slice(0, 2) }))).toEqual([]);
    expect(keys(why('energy', { meals: logs, minutes: 9 * 60 }))).toEqual([]);
    const gap = why('mood', { meals: [...logs, ate(0, 8)], minutes: 14 * 60 });
    expect(gap.clues[0]).toMatchObject({ key: 'longGap', n: 6 });
    expect(gap.small).toEqual({ kind: 'eat' });
    // Late at night it's just the night.
    expect(keys(why('mood', { meals: [...logs, ate(0, 16)], minutes: 22 * 60 + 30 }))).toEqual([]);
  });

  it('looks at yesterday for a bad night: late caffeine, a drink, a stressful day', () => {
    expect(keys(why('sleep', { meals: [ate(1, 16, 'Iced latte')] }))).toEqual(['lateCaffeine']);
    expect(keys(why('sleep', { meals: [ate(1, 9, 'Iced latte')] }))).toEqual([]);
    expect(keys(why('sleep', { meals: [ate(0, 16, 'Iced latte')] }))).toEqual([]);
    expect(keys(why('sleep', { meals: [ate(1, 20, 'Glass of red wine')] }))).toEqual(['alcohol']);
    expect(keys(why('sleep', { feels: [feel(0), feel(1, { calm: 1 })] }))).toEqual(['dayBefore']);
  });

  it('counts water only once she counts it, and food groups only with a week of meals', () => {
    expect(keys(why('energy', { minutes: 15 * 60, meals: [ate(0, 13)], glasses: 0 }))).toEqual([]);
    expect(why('energy', { minutes: 15 * 60, meals: [ate(0, 13)], glasses: 2 }).clues[0]).toMatchObject({ key: 'water', n: 2 });
    expect(keys(why('energy', { minutes: 15 * 60, meals: [ate(0, 13)], glasses: 6 }))).toEqual([]);
    expect(why('energy', { week: week({ iron: 1 }) }).clues[0]).toMatchObject({ key: 'iron', n: 1, of: 7 });
    expect(keys(why('energy', { week: week({ iron: 1, logged: 3 }) }))).toEqual([]);
    expect(keys(why('gut', { week: week({ fiber: 10 }) }))).toEqual(['fiber']);
    expect(keys(why('gut', { week: week({ fiber: null }) }))).toEqual([]);
  });

  it('follows a pregnancy and a new baby, and stops when nothing is known anymore', () => {
    expect(keys(why('energy', { baby: expecting('first') }))).toEqual(['first']);
    expect(keys(why('sleep', { baby: expecting('third') }))).toEqual(['third']);
    expect(keys(why('energy', { baby: expecting(null) }))).toEqual(['either']);
    expect(keys(why('energy', { either: true }))).toEqual(['either']);
    expect(keys(why('energy', { baby: expecting('third', true) }))).toEqual([]);
    expect(keys(why('mood', { baby: born(30) }))).toEqual(['newborn']);
    expect(keys(why('mood', { baby: born(500) }))).toEqual([]);
  });

  it('knows hot flashes, a hard workout and the days after a shot', () => {
    expect(keys(why('sleep', { changes: [change(0, { flashes: 3 })] }))).toEqual(['hot']);
    expect(keys(why('energy', { workouts: [{ date: back(1), minutes: 60, intensity: 'easy' }] }))).toEqual(['moved']);
    expect(keys(why('energy', { workouts: [{ date: back(1), minutes: 20, intensity: 'hard' }] }))).toEqual([]);
    expect(keys(why('gut', { daysSinceShot: 1 }))).toEqual(['dose']);
    expect(keys(why('gut', { daysSinceShot: 5 }))).toEqual([]);
  });

  it('shows three at most, and the next one when she puts one away', () => {
    const lots: Partial<WhyInput> = { feels: [feel(0, { sleep: 1, calm: 1 })], meals: [ate(1, 9), ate(2, 9), ate(3, 9)], cycle: cycle(24), week: week({ iron: 0 }) };
    expect(keys(why('energy', lots))).toEqual(['night', 'noFood', 'before']);
    expect(why('energy', lots).clues).toHaveLength(CLUES_SHOWN);
    const no = why('energy', lots, [{ date: TODAY, dim: 'energy', clue: 'night', yes: false }]);
    expect(keys(no)).toEqual(['noFood', 'before', 'stress']);
    expect(no.putAway).toBe(1);
    // It's put away for this feeling, today.
    expect(keys(why('mood', lots, [{ date: TODAY, dim: 'energy', clue: 'night', yes: false }]))).toContain('night');
    expect(keys(why('energy', lots, [{ date: back(1), dim: 'energy', clue: 'night', yes: false }]))).toContain('night');
  });

  it('moves a clue behind the others once she keeps saying no, and lets the one she picks choose the small thing', () => {
    const both: Partial<WhyInput> = { feels: [feel(0, { sleep: 1, calm: 1 })] };
    const no = [1, 2, 3].map((n): WhyVote => ({ date: back(n), dim: 'energy', clue: 'night', yes: false }));
    expect(keys(why('energy', both, no.slice(1)))).toEqual(['night', 'stress']);
    expect(keys(why('energy', both, no))).toEqual(['stress', 'night']);
    expect(why('energy', both).small).toEqual({ kind: 'gesture', key: 'lieDown' });
    const yes = why('energy', both, [{ date: TODAY, dim: 'energy', clue: 'stress', yes: true }]);
    expect(yes.small).toEqual({ kind: 'breathe' });
    expect(yes.clues.find((c) => c.key === 'stress')?.yes).toBe(true);
  });
});

describe('her own days', () => {
  /** Rough nights every third day, with low energy on `low` of them and `other` of the rest. */
  const days = (count: number, low: (n: number) => boolean, rough = (n: number) => n % 3 === 0) => [feel(0, { sleep: 2, energy: 2 }), ...list(count, (i) => feel(i + 1, { sleep: rough(i) ? 2 : 4, energy: low(i) ? 2 : 4 }))];
  const own = (feels: FeelGoodDay[], over: Partial<WhyInput> = {}) => ownDays('night', 'energy', { ...base, ...over, feels });

  it('says nothing before there are enough days', () => {
    expect(own(days(OWN_DAYS - 2, (n) => n % 3 === 0)).verdict).toBeNull();
    // Enough days, but only two rough nights.
    expect(own(days(20, (n) => n < 2, (n) => n < 2)).verdict).toBeNull();
  });

  it('shows the numbers when low days clearly go with it, and puts that clue first', () => {
    const feels = days(24, (n) => n % 3 === 0 && n !== 3);
    expect(own(feels)).toEqual({ verdict: 'goes', days: { low: 7, of: 8, otherLow: 0, others: 16 } });
    const w = why('energy', { feels: [{ ...feels[0], calm: 1 }, ...feels.slice(1)], meals: [ate(1, 9), ate(2, 9), ate(3, 9)] });
    expect(w.clues[0]).toMatchObject({ key: 'night', own: { low: 7, of: 8 } });
    // Several rough nights are held against the same days.
    expect(ownDays('nights', 'energy', { ...base, feels }).verdict).toBe('goes');
  });

  it('never counts today, or anything older than two months', () => {
    const feels = [...days(24, (n) => n % 3 === 0), ...list(20, (i) => feel(i + 70, { sleep: 2 }))];
    expect(own(feels).days).toMatchObject({ of: 8, others: 16 });
  });

  it('leaves a clue out when her own days say it makes no difference, unless she says it does', () => {
    const feels = days(30, (n) => n % 5 === 0);
    expect(own(feels).verdict).toBe('none');
    expect(why('energy', { feels })).toMatchObject({ clues: [], ruledOut: ['night'] });
    expect(keys(why('energy', { feels }, [{ date: TODAY, dim: 'energy', clue: 'night', yes: true }]))).toEqual(['night']);
  });

  it('stays quiet about a small or uncertain difference', () => {
    // 3 of 8 against 3 of 16.
    const rough = (n: number) => n % 3 === 0;
    expect(own(days(24, (n) => [0, 3, 6, 1, 4, 7].includes(n), rough)).verdict).toBeNull();
  });

  it('leaves out days it cannot tell: no meals logged is not the same as no wine', () => {
    const feels = [feel(0), ...list(20, (i) => feel(i + 1, { sleep: i < 5 ? 2 : 4 }))];
    const meals = [...list(5, (i) => ate(i + 2, 20, 'Glass of red wine')), ...list(5, (i) => ate(i + 7, 20))];
    expect(ownDays('alcohol', 'sleep', { ...base, feels, meals }).days).toEqual({ low: 5, of: 5, otherLow: 0, others: 5 });
  });

  it('reads the week before a period from the dates, on past days too', () => {
    const soon = (n: number) => [28 + 1, 28 + 2, 28 + 3, 28 + 4, 28 + 5].some((x) => n === x - 4) || [53, 54, 55, 56].includes(n);
    const feels = [feel(0, { mood: 2 }), ...list(58, (i) => feel(i + 1, { mood: soon(i + 1) ? 2 : 4 }))];
    const { verdict, days: d } = ownDays('before', 'mood', { ...base, feels, cycle: cycle(24) });
    expect(verdict).toBe('goes');
    expect(d!.low / d!.of).toBeGreaterThan(d!.otherLow / d!.others);
  });
});

describe('what she says about a clue', () => {
  it('keeps the last answer, takes it back, and forgets old ones', () => {
    const about = { date: TODAY, dim: 'energy', clue: 'night' } as const;
    const no = withVote([], { ...about, yes: false });
    expect(withVote(no, { ...about, yes: true })).toEqual([{ ...about, yes: true }]);
    expect(withVote(no, { ...about, yes: null })).toEqual([]);
    const old: WhyVote = { ...about, date: back(VOTE_KEEP_DAYS + 1), yes: false };
    expect(withVote([old], { ...about, yes: true })).toHaveLength(1);
  });

  it('only reads back what makes sense', () => {
    expect(cleanVote({ date: TODAY, dim: 'mood', clue: 'before', yes: true, more: 1 })).toEqual({ date: TODAY, dim: 'mood', clue: 'before', yes: true });
    for (const bad of [null, 'x', {}, { date: 'today', dim: 'mood', clue: 'before', yes: true }, { date: TODAY, dim: 'hair', clue: 'before', yes: true }, { date: TODAY, dim: 'mood', clue: 'moon', yes: true }, { date: TODAY, dim: 'mood', clue: 'before' }]) expect(cleanVote(bad)).toBeNull();
  });
});

describe('one small thing', () => {
  it('fits the time of day for every clue, feeling and hour', () => {
    for (const clue of CLUES)
      for (const dim of FEEL_GOOD_DIMS)
        for (let hour = 2; hour < 26; hour++) {
          const small = smallThing(clue, dim, hour * 60);
          if (small.kind === 'gesture') expect({ clue, dim, hour, key: small.key, fits: gestureFits(small.key, hour * 60) }).toEqual({ clue, dim, hour, key: small.key, fits: true });
        }
  });
});

describe('asking Coach why', () => {
  it.each([
    ['Why am I so tired?', 'energy'],
    ['why am i always so exhausted', 'energy'],
    ['Why do I feel so low today?', 'mood'],
    ['why am I so moody this week', 'mood'],
    ['Why am I crying over nothing', 'mood'],
    ["Why can't I sleep?", 'sleep'],
    ['why do I wake up at 3am', 'sleep'],
    ['why am I so bloated', 'gut'],
    ['Why am I so anxious today', 'calm'],
    ['Why do I feel like this?', null],
    ["What's wrong with me", null],
    ['¿Por qué estoy tan cansada?', 'energy'],
    ['por que me siento asi', null],
    ['¿Por qué estoy de malas?', 'mood'],
    ['¿Por qué no puedo dormir?', 'sleep'],
    ['¿Por qué estoy tan hinchada?', 'gut'],
    ['¿Qué me pasa?', null],
    ['¿Por qué ando tan estresada?', 'calm'],
  ])('%s', (text, dim) => {
    expect(asksWhy(text)).toEqual({ dim });
  });

  it.each([
    'Why is protein important?',
    'Why do I need fiber?',
    'I am tired',
    'why is my son so tired',
    'Why is my husband always so moody?',
    'why am I tired of chicken',
    'Why is my protein so low on Sundays?',
    'why should I cut down to two coffees',
    '¿Por qué mi hijo está tan cansado?',
    '¿Por qué es buena la avena?',
    'estoy cansada',
  ])('leaves alone: %s', (text) => {
    expect(asksWhy(text)).toBeNull();
  });
});
