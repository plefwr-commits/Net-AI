// Workouts made for her stage: what each one leaves out, how today changes it,
// and that nothing unsafe gets through, from the app's own list or from the AI.

import { type BabyNow, babyNow } from '@core/baby.ts';
import { setContentLanguage } from '@core/contentLanguage.ts';
import { addDays } from '@core/days.ts';
import { GEAR, STAGE_MOVES, type StageMove, type Strain } from '@core/stageMoveList.ts';
import {
  AIMS,
  aimsFor,
  asksFirst,
  buildStageWorkout,
  checkAiWorkout,
  EASY_ON,
  easyOnFor,
  type Her,
  knownMove,
  limitsFor,
  minutesFor,
  minutesToday,
  moveOn,
  MOVE_STAGES,
  type MoveStage,
  moveFits,
  moveStage,
  noteForAi,
  NOTE_ROOM,
  stageGroup,
  TODAY_SIGNS,
  todaySigns,
  type Wish,
} from '@core/stageMoves.ts';
import { WORKOUT_PLACES, type WorkoutIdea, type WorkoutMove, workoutSteps } from '@core/workoutIdeas.ts';

const TODAY = '2027-01-05';
const her = (stage: MoveStage, over: Partial<Her> = {}): Her => ({ stage, easyOn: [], gear: [], signs: [], cleared: true, ...over });
/** A day in her week, from how many days ago she moved, and which of those were strength. */
const dayOf = (who: Her, over: Partial<Parameters<typeof moveOn>[1]> = {}) => moveOn(who, { moved: [], strength: [], dayNumber: 0, daysSinceBirth: null, wish: null, ...over });
/** The days as they come when each one goes as it looks: S strong, C core, W steady, B balance, E soft, "." rest. */
function weekOf(who: Her, days: number, over: { from?: number; daysSinceBirth?: number; wishes?: Record<number, Wish>; walks?: boolean } = {}): string {
  const { from = 20800, daysSinceBirth, wishes = {}, walks = false } = over;
  const did: { at: number; strong: boolean }[] = [];
  let out = '';
  for (let at = 0; at < days; at++) {
    const ago = (list: typeof did) => list.map((d) => at - d.at);
    const { aim, rest } = moveOn(who, { moved: ago(did), strength: ago(did.filter((d) => d.strong)), dayNumber: from + at, daysSinceBirth: daysSinceBirth === undefined ? null : daysSinceBirth + at, wish: wishes[at] ?? null });
    out += rest ? '.' : { strong: 'S', core: 'C', steady: 'W', ease: 'E', balance: 'B' }[aim];
    if (!rest || walks) did.push({ at, strong: !rest && aim === 'strong' });
  }
  return out;
}
const born = (days: number, csection = false) => ({ baby: babyNow({ kind: 'born', on: addDays(TODAY, -days), feeding: true }, TODAY) as Exclude<BabyNow, { kind: 'ended' }>, pregnantOrBreastfeeding: true, change: false, sincePeriod: null, csection });
const weeks = (n: number) => ({ baby: babyNow({ kind: 'expecting', due: addDays(TODAY, 280 - n * 7) }, TODAY) as Exclude<BabyNow, { kind: 'ended' }>, pregnantOrBreastfeeding: true, change: false, sincePeriod: null, csection: false });

afterEach(() => setContentLanguage('en'));

/** The app's move behind a name, in either language. */
const byName = (name: string): StageMove => {
  const found = STAGE_MOVES.find((m) => m.en[0] === name || m.es[0] === name);
  if (!found) throw new Error(`not one of ours: ${name}`);
  return found;
};

/** Every workout she could be given: each aim, place, length, a few days and "another one"s. */
function everyWorkout(who: Her): WorkoutIdea[] {
  const out: WorkoutIdea[] = [];
  for (const aim of aimsFor(who))
    for (const place of WORKOUT_PLACES)
      for (const minutes of minutesFor(who.stage, null)) for (const day of [TODAY, '2027-01-06']) for (const turn of [0, 1]) out.push(buildStageWorkout(who, { aim, place, minutes, day, turn }).idea);
  return out;
}

describe('where she is', () => {
  it('follows the weeks of a pregnancy', () => {
    expect([10, 13, 14, 27, 28, 40].map((w) => moveStage(weeks(w)))).toEqual(['first', 'first', 'second', 'second', 'third', 'third']);
  });

  it('keeps to the most careful pregnancy set without a date, and assumes nothing long past one', () => {
    const none = { ...weeks(20), baby: babyNow({ kind: 'expecting', due: null }, TODAY) as Exclude<BabyNow, { kind: 'ended' }> };
    const past = { ...weeks(20), baby: babyNow({ kind: 'expecting', due: addDays(TODAY, -40) }, TODAY) as Exclude<BabyNow, { kind: 'ended' }> };
    expect([moveStage(none), moveStage(past)]).toEqual(['third', 'unsure']);
  });

  it('goes slowly after a birth, and slower after a C-section', () => {
    expect([0, 41, 42, 83, 84, 300].map((d) => moveStage(born(d)))).toEqual(['early', 'early', 'mending', 'mending', 'stronger', 'stronger']);
    expect([42, 55, 56].map((d) => moveStage(born(d, true)))).toEqual(['early', 'early', 'mending']);
  });

  it('knows perimenopause from after it, and a plan that only says "pregnant or breastfeeding"', () => {
    const who = { baby: null, pregnantOrBreastfeeding: false, change: true, sincePeriod: null, csection: false };
    expect(moveStage(who)).toBe('changing');
    expect(moveStage({ ...who, sincePeriod: 364 })).toBe('changing');
    expect(moveStage({ ...who, sincePeriod: 365 })).toBe('after');
    expect(moveStage({ ...who, change: false, pregnantOrBreastfeeding: true })).toBe('unsure');
    expect(moveStage({ ...who, change: false })).toBeNull();
  });
});

describe('what each stage leaves out', () => {
  const strainsIn = (who: Her) => new Set<Strain>(everyWorkout(who).flatMap((w) => w.moves.flatMap((m) => byName(m.name).strains)));

  it.each<[MoveStage, Strain[]]>([
    ['first', ['belly', 'jump', 'wobble']],
    ['second', ['belly', 'jump', 'wobble', 'back', 'crunch', 'twist']],
    ['third', ['belly', 'jump', 'wobble', 'back', 'crunch', 'twist']],
    ['unsure', ['belly', 'jump', 'wobble', 'back', 'crunch', 'twist', 'deep', 'single', 'load']],
    ['early', ['belly', 'jump', 'wobble', 'crunch', 'twist', 'deep', 'single', 'load']],
    ['mending', ['belly', 'jump', 'crunch', 'twist']],
    ['stronger', ['jump', 'crunch']],
  ])('%s', (stage, never) => {
    for (const gear of [[], [...GEAR]]) {
      const seen = strainsIn(her(stage, { gear }));
      expect(never.filter((s) => seen.has(s))).toEqual([]);
    }
  });

  it('keeps every "go easy on" and every sign of today, at every stage', () => {
    for (const stage of MOVE_STAGES) {
      for (const easy of easyOnFor(stage)) {
        const limits = limitsFor(her(stage, { easyOn: [easy] }));
        for (const w of everyWorkout(her(stage, { easyOn: [easy] }))) expect(w.moves.filter((m) => !moveFits(byName(m.name), limits) && m.name !== 'Easy walk')).toEqual([]);
      }
      for (const sign of TODAY_SIGNS) {
        const limits = limitsFor(her(stage, { signs: [sign] }));
        for (const w of everyWorkout(her(stage, { signs: [sign] }))) expect(w.moves.filter((m) => !moveFits(byName(m.name), limits) && m.name !== 'Easy walk')).toEqual([]);
      }
    }
  });

  it('asks for a yes first in a pregnancy and for twelve weeks after a birth, and until then only loosens up and walks', () => {
    expect(MOVE_STAGES.filter(asksFirst)).toEqual(['first', 'second', 'third', 'unsure', 'early', 'mending']);
    for (const stage of MOVE_STAGES.filter(asksFirst)) {
      const who = her(stage, { cleared: false });
      expect(aimsFor(who)).toEqual(['ease', 'steady']);
      const kinds = new Set(everyWorkout(who).flatMap((w) => w.moves.map((m) => byName(m.name).kind)));
      expect([...kinds].filter((k) => !['warm', 'stretch', 'breathe', 'floor', 'cardio'].includes(k))).toEqual([]);
      expect(everyWorkout(who).every((w) => w.intensity === 'easy')).toBe(true);
    }
  });

  it('keeps getting stronger, and anything heavy, out of the first six weeks', () => {
    expect(aimsFor(her('early'))).toEqual(['ease', 'core', 'steady']);
    expect(weekOf(her('early'), 28, { daysSinceBirth: 14 })).not.toContain('S');
    const withWeights = her('early', { gear: ['band', 'weights'] });
    const names = new Set(everyWorkout(withWeights).flatMap((w) => w.moves.map((m) => byName(m.name))));
    expect([...names].filter((m) => m.gear === 'weights' || m.strains.includes('load')).map((m) => m.key)).toEqual([]);
  });

  it('offers a C-section only while it matters, and thin bones only later in life', () => {
    expect(MOVE_STAGES.filter((s) => easyOnFor(s).includes('csection'))).toEqual(['early', 'mending']);
    expect(MOVE_STAGES.filter((s) => easyOnFor(s).includes('bones'))).toEqual(['changing', 'after']);
    // An old answer that no longer fits changes nothing.
    expect(limitsFor(her('stronger', { easyOn: ['csection'] }))).toEqual(limitsFor(her('stronger')));
  });

  it('has balance and bones for perimenopause and after, without hops once her periods are over', () => {
    expect(MOVE_STAGES.filter((s) => aimsFor(her(s)).includes('balance'))).toEqual(['changing', 'after']);
    const names = (stage: MoveStage) => new Set(everyWorkout(her(stage)).flatMap((w) => w.moves.map((m) => m.name)));
    expect(names('after').has('Small hops')).toBe(false);
    expect([...names('after')].some((n) => ['Heel drops', 'Stomps'].includes(n))).toBe(true);
  });
});

describe('a workout', () => {
  it('fills the time she has, warms up first and ends on a stretch or a breath', () => {
    for (const stage of MOVE_STAGES)
      for (const place of WORKOUT_PLACES)
        for (const aim of aimsFor(her(stage)))
          for (const minutes of minutesFor(stage, null)) {
            const w = buildStageWorkout(her(stage), { aim, place, minutes, day: TODAY, turn: 0 });
            const seconds = w.idea.moves.reduce((n, m) => n + 15 + (m.seconds ?? parseInt(m.detail, 10) * 4 * (m.detail.includes('each side') ? 2 : 1)), 0);
            const at = `${stage} ${place} ${aim} ${minutes}: ${Math.round(seconds / 60)} min`;
            expect([at, seconds / 60 >= minutes * 0.6 && seconds / 60 <= minutes * 1.35 + 1]).toEqual([at, true]);
            expect(['stretch', 'breathe']).toContain(byName(w.idea.moves.at(-1)!.name).kind);
            expect(w.main.length).toBeGreaterThan(0);
            expect(w.idea.moves).toHaveLength(w.warm.length + w.main.length * w.rounds + w.cool.length);
            expect(workoutSteps(w.idea)).toHaveLength(w.idea.moves.length);
          }
  });

  it('never repeats a move within a round, and does the floor moves together', () => {
    const floor = new Set(['clam', 'bridge', 'kneePush', 'birdDog', 'heelSlide', 'deadBug', 'sidePlank', 'plank', 'catCow', 'child', 'openBook', 'sideRest']);
    for (const stage of MOVE_STAGES)
      for (const aim of aimsFor(her(stage))) {
        const w = buildStageWorkout(her(stage), { aim, place: 'home', minutes: 20, day: TODAY, turn: 0 });
        const keys = [...w.warm, ...w.main, ...w.cool].map((m) => byName(m.name).key);
        expect(new Set(keys).size).toBe(keys.length);
        const down = w.main.map((m) => floor.has(byName(m.name).key));
        expect(down.lastIndexOf(false)).toBeLessThan(down.indexOf(true) === -1 ? down.length : down.indexOf(true));
      }
  });

  it('stays the same all day, and "another one" is another one', () => {
    const ask = { aim: 'strong', place: 'home', minutes: 20, day: TODAY, turn: 0 } as const;
    expect(buildStageWorkout(her('changing'), ask)).toEqual(buildStageWorkout(her('changing'), ask));
    const main = (turn: number) => buildStageWorkout(her('changing'), { ...ask, turn }).main.map((m) => m.name).join();
    expect(new Set([0, 1, 2, 3, 4].map(main)).size).toBeGreaterThanOrEqual(4);
  });

  it('uses the band and the weights she has, and never ones she does not', () => {
    const gear = (over: Partial<Her>) => new Set(everyWorkout(her('changing', over)).filter((w) => w.place === 'home').flatMap((w) => w.moves.map((m) => byName(m.name).gear)));
    expect([...gear({})]).toEqual([undefined]);
    expect(gear({ gear: ['weights'] }).has('weights')).toBe(true);
    expect(gear({ gear: ['band'] }).has('weights')).toBe(false);
  });

  it('turns nothing but easy walking into one walk', () => {
    const w = buildStageWorkout(her('second', { cleared: false }), { aim: 'steady', place: 'outside', minutes: 20, day: TODAY, turn: 0 });
    expect(w.main).toHaveLength(1);
    expect(w.rounds).toBe(1);
    expect(w.main[0]!.name).toBe('Easy walk');
    expect(w.main[0]!.seconds! / 60).toBeGreaterThanOrEqual(15);
  });

  it('is never hard, and logs under a name that says nothing about her', () => {
    for (const language of ['en', 'es'] as const) {
      setContentLanguage(language);
      for (const stage of MOVE_STAGES)
        for (const w of everyWorkout(her(stage))) {
          expect(w.intensity).not.toBe('hard');
          expect(w.name).not.toMatch(/pregnan|natal|partum|trimester|bump|mom|baby|menopaus|embaraz|parto|beb[eé]|mam[aá]/i);
        }
    }
  });
});

describe('today', () => {
  const answers = (sleep: 1 | 2 | 3 | 4 | 5, energy: 1 | 2 | 3 | 4 | 5) => ({ sleep, energy });

  it('hears a bad night, low energy and what her body said', () => {
    expect(todaySigns({ answers: answers(2, 4), baby: [], hot: false, achy: false })).toEqual(['tired']);
    expect(todaySigns({ answers: answers(4, 1), baby: ['queasy', 'heartburn'], hot: false, achy: false })).toEqual(['tired', 'queasy', 'heartburn']);
    expect(todaySigns({ answers: answers(4, 3), baby: [], hot: true, achy: true })).toEqual(['hot', 'achy']);
    expect(todaySigns({ answers: null, baby: [], hot: false, achy: false })).toEqual([]);
  });

  it('goes softer and shorter on a hard day', () => {
    expect(dayOf(her('second', { signs: ['tired'] }), { dayNumber: 3 })).toEqual({ aim: 'ease', rest: false });
    // A hot flash today is no reason to go softer.
    expect(dayOf(her('changing', { signs: ['hot'] })).aim).toBe('strong');
    expect(minutesToday([10, 20, 30], ['tired'])).toBe(10);
    expect(minutesToday([10, 20, 30], [])).toBe(20);
    expect(minutesToday([5, 10], [])).toBe(5);
  });

  it('puts a day between strength days', () => {
    const who = her('changing');
    expect(dayOf(who).aim).toBe('strong');
    expect(dayOf(who, { moved: [2], strength: [2] }).aim).toBe('strong');
    expect([0, 1].map((dayNumber) => dayOf(who, { moved: [1], strength: [1], dayNumber }).aim)).toEqual(['steady', 'balance']);
    expect([0, 1].map((dayNumber) => dayOf(her('second'), { moved: [1], strength: [1], dayNumber }).aim)).toEqual(['steady', 'core']);
  });

  it('is a few minutes at a time right after a birth', () => {
    expect(minutesFor('early', 5)).toEqual([5, 10]);
    expect(minutesFor('early', 20)).toEqual([5, 10, 15]);
    expect(minutesFor('mending', 60)).toEqual([10, 20, 30]);
  });

  it('only suggests what she can do', () => {
    for (const stage of MOVE_STAGES)
      for (const cleared of [true, false])
        for (const signs of [[], ['tired'] as const])
          for (const days of [[], [1], [1, 2], [4]])
            for (let dayNumber = 0; dayNumber < 6; dayNumber++) {
              const who = her(stage, { cleared, signs });
              expect(aimsFor(who)).toContain(dayOf(who, { moved: days, strength: days, dayNumber }).aim);
            }
  });
});

describe('a gentle week', () => {
  const WEEKS = 28;
  const sevens = (days: string) => Array.from({ length: days.length - 6 }, (_, i) => days.slice(i, i + 7));
  const count = (days: string, one: string) => [...days].filter((d) => d === one).length;

  it('has two strong days in any seven while pregnant or with a baby, and two or three after', () => {
    for (const stage of MOVE_STAGES.filter((s) => aimsFor(her(s)).includes('strong'))) {
      const most = stageGroup(stage) === 'change' ? 3 : 2;
      for (let from = 20800; from < 20807; from++)
        for (const week of sevens(weekOf(her(stage), WEEKS, { from }))) expect([stage, week, count(week, 'S') >= 2 && count(week, 'S') <= most]).toEqual([stage, week, true]);
    }
  });

  it('has real days of rest, never two strong days in a row and never more than two days without a rest', () => {
    for (const stage of MOVE_STAGES)
      for (const cleared of [true, false])
        for (let from = 20800; from < 20807; from++) {
          const days = weekOf(her(stage, { cleared }), WEEKS, { from });
          expect([stage, cleared, days, /SS/.test(days), /[^.]{4}/.test(days)]).toEqual([stage, cleared, days, false, false]);
          for (const week of sevens(days)) expect([stage, cleared, week, count(week, '.') >= 2 && count(week, '.') <= 3]).toEqual([stage, cleared, week, true]);
        }
  });

  it('brings every kind of moves by within two weeks', () => {
    for (const stage of MOVE_STAGES) {
      const days = weekOf(her(stage), 14, stage === 'early' ? { daysSinceBirth: 16 } : {});
      const all = { strong: 'S', core: 'C', steady: 'W', ease: 'E', balance: 'B' };
      // The soft one is always there on a day of rest. Once hormones shift, balance takes the turns and core is hers to pick.
      const comes = aimsFor(her(stage)).filter((a) => a !== 'ease' && !(a === 'core' && stageGroup(stage) === 'change'));
      for (const aim of comes) expect([stage, days, aim, days.includes(all[aim])]).toEqual([stage, days, aim, true]);
    }
  });

  it('is every other day at most in the first two weeks after a birth', () => {
    const days = weekOf(her('early'), 14, { daysSinceBirth: 0 });
    expect(days).not.toMatch(/[^.]{2}/);
    expect(days).toContain('.');
  });

  it('stays soft until her doctor or midwife says yes', () => {
    for (const stage of MOVE_STAGES.filter(asksFirst)) expect(weekOf(her(stage, { cleared: false }), WEEKS)).toMatch(/^[E.]+$/);
  });

  it('still brings strength to someone who walks every single day', () => {
    for (const week of sevens(weekOf(her('second'), WEEKS, { walks: true }))) expect([week, count(week, 'S') >= 2]).toEqual([week, true]);
  });

  it('rests when she asks, moves when she would rather, and the days after go on from there', () => {
    const plain = weekOf(her('second'), 7);
    const rested = weekOf(her('second'), 7, { wishes: { 0: 'rest' } });
    expect([plain[0], rested[0], rested[1]]).toEqual(['S', '.', 'S']);
    // The strong day she moved on from comes back by itself: nothing is lost, and nothing is added on.
    expect(count(rested, 'S')).toBe(2);
    const at = plain.indexOf('.');
    expect(weekOf(her('second'), 7, { wishes: { [at]: 'move' } })[at]).not.toBe('.');
    // A rest she asked for wins over everything, and moving never wins over a hard day.
    expect(dayOf(her('second', { signs: ['tired'] }), { wish: 'rest' })).toEqual({ aim: 'ease', rest: true });
    expect(dayOf(her('second', { signs: ['tired'] }), { wish: 'move' })).toEqual({ aim: 'ease', rest: false });
  });

  it('never asks more of a day because of one that went another way', () => {
    // Nothing for ten days: one strong day, a day between, then the week goes on as always.
    const back = weekOf(her('changing'), 7);
    expect(count(back, 'S')).toBeLessThanOrEqual(3);
    expect(dayOf(her('changing'), { moved: [11, 12], strength: [11] })).toEqual({ aim: 'strong', rest: false });
  });
});

describe('the note for the AI', () => {
  it('says what to leave out and what she has, never why', () => {
    expect(noteForAi(her('second', { gear: ['band'] }), 'my shoulder is stiff')).toBe('Low impact, no jumping or running, nothing lying on the back, nothing on the belly, no crunches or planks, no twisting, has a band. my shoulder is stiff');
    expect(noteForAi(her('changing'), '')).toBe('');
  });

  it('always fits, with room for her own words, and gives away no stage, date or feeling', () => {
    for (const stage of MOVE_STAGES)
      for (const words of ['', 'x'.repeat(200)]) {
        const note = noteForAi(her(stage, { easyOn: [...EASY_ON], gear: [...GEAR], signs: [...TODAY_SIGNS] }), words);
        expect(note.length).toBeLessThanOrEqual(NOTE_ROOM);
        expect(note).not.toMatch(/pregnan|trimester|week|birth|baby|breast|menopaus|c-section|bone|pelvi|leak|tired|sleep|hot|queasy|heartburn|sore/i);
      }
  });
});

describe('what the AI suggests', () => {
  const m = (name: string, detail = '12 reps', seconds: number | null = null): WorkoutMove => ({ name, detail, seconds });
  const ai = (moves: WorkoutMove[], over: Partial<WorkoutIdea> = {}): WorkoutIdea => ({ key: 'ai-1', name: 'Living room strength', hook: 'Strong legs', place: 'home', focus: 'full', minutes: 20, activity: 'strength', intensity: 'hard', rounds: 5, moves, ...over });
  const RISKY = ['Jump squats', 'Burpees', 'Mountain climbers', 'Plank', 'Bicycle crunches', 'Sit-ups', 'Russian twists', 'Superman holds', 'Lying leg raises', 'Dead bug', 'Glute bridge', 'Bench press', 'High knees', 'Skaters', 'Box jumps', 'V-ups', 'Hollow hold', 'Kettlebell swings', 'Handstand push-ups', 'Prone Y raises'];
  const RIESGO = ['Sentadillas con salto', 'Burpees', 'Escaladores', 'Plancha', 'Abdominales en bicicleta', 'Superman', 'Elevaciones de piernas acostada', 'Puente de glúteo', 'Saltos de tijera', 'Rodillas altas', 'Giros rusos'];

  it.each(['first', 'second', 'third', 'unsure', 'early', 'mending'] as const)('at the careful stages only moves the app knows get through (%s)', (stage) => {
    const limits = limitsFor(her(stage));
    for (const [language, risky] of [['en', RISKY], ['es', RIESGO]] as const) {
      setContentLanguage(language);
      for (const name of risky) {
        const checked = checkAiWorkout(ai([m(name), m('Bodyweight squats'), m('Wall push-ups'), m('Calf raises'), m('Hip circles', '30 sec', 30)]), her(stage), 'strong');
        for (const move of checked!.idea.moves) {
          expect(moveFits(byName(move.name), limits)).toBe(true);
          expect(move.how).toBeTruthy();
        }
      }
    }
  });

  it('says how many it changed, and never hard, long or with a rest she did not get', () => {
    const { idea, swapped } = checkAiWorkout(ai([m('Squats', '3 x 25'), m('Burpees'), m('Wall push-ups', '15 reps'), m('Calf raises', '4 reps'), m('Rest', '30 sec', 30), m('Bird dog', '8 each side')], { activity: 'hiit' }), her('second'), 'strong')!;
    expect(swapped).toBe(1);
    expect(idea.intensity).toBe('moderate');
    expect(idea.activity).toBe('other');
    expect(idea.rounds).toBe(3);
    expect(idea.moves.map((x) => x.name)).toContain('Rest');
    expect(idea.moves.map((x) => x.name)).not.toContain('Burpees');
    const detail = (name: string) => idea.moves.find((x) => x.name === name)?.detail;
    expect([detail('Squats'), detail('Wall push-ups'), detail('Calf raises'), detail('Bird dog')]).toEqual(['12 reps', '12 reps', '6 reps', '8 each side']);
  });

  it('is easy and shorter in the first weeks after a birth', () => {
    const { idea } = checkAiWorkout(ai([m('Squats'), m('Lunges'), m('Glute bridges', '20 reps'), m('Pelvic tilts'), m('Marching', '60 sec', 60)]), her('early'), 'core')!;
    expect(idea.intensity).toBe('easy');
    expect(idea.rounds).toBe(2);
    expect(idea.moves.some((x) => /squat|lunge/i.test(x.name))).toBe(false);
  });

  it('lets new moves through later on, except what she leaves out', () => {
    const workout = ai([m('Lateral lunges'), m('Tricep dips'), m('Squat jumps'), m('Squats'), m('Russian twists')]);
    const free = checkAiWorkout(workout, her('changing'), 'strong')!;
    expect(free.swapped).toBe(0);
    expect(free.idea.moves.map((x) => x.name)).toEqual(['Lateral lunges', 'Tricep dips', 'Squat jumps', 'Squats', 'Russian twists']);
    const bones = checkAiWorkout(workout, her('after', { easyOn: ['bones'] }), 'strong')!;
    expect(bones.swapped).toBe(2);
    expect(bones.idea.moves.map((x) => x.name)).toEqual(expect.not.arrayContaining(['Squat jumps', 'Russian twists']));
    expect(checkAiWorkout(ai([m('Jump rope', '60 sec', 60), m('Squats'), m('Rows'), m('Sprints')]), her('stronger'), 'strong')!.swapped).toBe(2);
  });

  it('gives a name that says why the app\'s own name, since it is saved with the workout', () => {
    const moves = [m('Squats'), m('Wall push-ups'), m('Calf raises')];
    for (const name of ['Prenatal power', 'Bump-friendly strength', 'New mom reset', 'Menopause strong', 'Fuerza en el embarazo', 'Rutina posparto']) {
      expect(checkAiWorkout(ai(moves, { name, hook: name }), her('second'), 'strong')!.idea).toMatchObject({ name: 'Strong all over', hook: '' });
    }
    expect(checkAiWorkout(ai(moves), her('second'), 'strong')!.idea.name).toBe('Living room strength');
  });
});

describe('the list of moves', () => {
  it('finds every move by its own name, in both languages', () => {
    for (const move of STAGE_MOVES) {
      expect(knownMove(move.en[0])?.key).toBe(move.key);
      expect(knownMove(move.es[0])?.key).toBe(move.key);
    }
  });

  it('has short, plain words in both languages, and never asks anyone to hold a breath or stop at a side', () => {
    const lines = STAGE_MOVES.flatMap((x) => [...x.en, ...x.es]);
    expect(new Set(STAGE_MOVES.map((x) => x.key)).size).toBe(STAGE_MOVES.length);
    for (const x of STAGE_MOVES) {
      expect(x.en[0].length).toBeLessThanOrEqual(28);
      expect(x.es[0].length).toBeLessThanOrEqual(40);
      expect(x.en[1].length).toBeLessThanOrEqual(100);
      expect(x.es[1].length).toBeLessThanOrEqual(120);
      expect(x.places.length).toBeGreaterThan(0);
    }
    expect(lines.filter((l) => /\b(left|hold your breath|burn|calories|flat belly|get rid)\b|aguanta la respiraci|\u2014/i.test(l))).toEqual([]);
    expect(lines.filter((l) => /(?:^|[^a-záéíóúñü])(te quedan?|quedan|restantes?|metas?|patatas?|vosotros)(?![a-záéíóúñü])/i.test(l))).toEqual([]);
  });

  it('gives every aim something to do, at every stage, wherever she is', () => {
    for (const stage of MOVE_STAGES)
      for (const aim of AIMS.filter((a) => aimsFor(her(stage)).includes(a))) for (const place of WORKOUT_PLACES) expect(buildStageWorkout(her(stage, { easyOn: easyOnFor(stage) }), { aim, place, minutes: 10, day: TODAY, turn: 0 }).idea.moves.length).toBeGreaterThanOrEqual(2);
  });

  it('knows whose warning signs to show', () => {
    expect(MOVE_STAGES.map(stageGroup)).toEqual(['expecting', 'expecting', 'expecting', 'expecting', 'born', 'born', 'born', 'change', 'change']);
  });
});
