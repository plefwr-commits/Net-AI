// Her stage: workouts built around where a woman is (a pregnancy, the first year
// with a baby, perimenopause and after), how today feels, and what she asks to
// go easy on. The phone builds them from its own list of moves, so they work
// without a connection and nothing about her has to be sent anywhere.
//
// What each stage leaves out follows ACOG and the NHS on exercise in pregnancy
// and after a birth, the 2025 Canadian postpartum guideline, and the UK's
// "Strong, Steady and Straight" for thin bones. When they differ, this keeps to
// the more careful one. It never replaces what her own doctor or midwife says.
//
// The AI can build one too. It hears which moves to leave out, never why, and
// everything it suggests is checked here before she sees it.

import type { BabyNow, BabySign } from './baby.ts';
import { contentLanguage } from './contentLanguage.ts';
import type { FeelGoodDay } from './feelGood.ts';
import { MENOPAUSE_DAYS } from './perimenopause.ts';
import { type Amount, type Gear, GEAR, type MoveKind, STAGE_MOVES, type StageMove, type Strain } from './stageMoveList.ts';
import type { WorkoutIdea, WorkoutMove, WorkoutPlace } from './workoutIdeas.ts';
import type { Intensity, WorkoutActivity } from './workouts.ts';

// ---------- where she is

/**
 * `unsure`: her plan says pregnant or breastfeeding and nothing more, or her due
 * date is long past, so it keeps to what suits both a pregnancy and after one. `early` is up to six weeks after a birth (eight after a
 * C-section), `mending` up to twelve weeks, `stronger` for the rest of the year.
 */
export const MOVE_STAGES = ['first', 'second', 'third', 'unsure', 'early', 'mending', 'stronger', 'changing', 'after'] as const;
export type MoveStage = (typeof MOVE_STAGES)[number];

/** Who should hear from a doctor or midwife first, and which warning signs to know. */
export type StageGroup = 'expecting' | 'born' | 'change';

const EARLY_DAYS = 42;
const EARLY_DAYS_CSECTION = 56;
const MENDING_DAYS = 84;
/** The first two weeks are for a few minutes at a time. */
const FIRST_DAYS = 14;

export interface WhereSheIs {
  baby: Exclude<BabyNow, { kind: 'ended' }> | null;
  /** What her plan says. */
  pregnantOrBreastfeeding: boolean;
  /** She follows perimenopause. */
  change: boolean;
  /** Days since her last period began, when she keeps track of it. */
  sincePeriod: number | null;
  csection: boolean;
}

/** Null for everyone else: they get the app's usual workouts. */
export function moveStage(where: WhereSheIs): MoveStage | null {
  const { baby } = where;
  // Weeks past the date with no word from her, nothing is assumed.
  if (baby?.kind === 'expecting') return baby.longPast ? 'unsure' : baby.stage === 'first' || baby.stage === 'second' ? baby.stage : 'third';
  if (baby?.kind === 'born') {
    if (baby.days < (where.csection ? EARLY_DAYS_CSECTION : EARLY_DAYS)) return 'early';
    return baby.days < MENDING_DAYS ? 'mending' : 'stronger';
  }
  if (where.pregnantOrBreastfeeding) return 'unsure';
  if (!where.change) return null;
  return where.sincePeriod !== null && where.sincePeriod >= MENOPAUSE_DAYS ? 'after' : 'changing';
}

export function stageGroup(stage: MoveStage): StageGroup {
  if (stage === 'early' || stage === 'mending' || stage === 'stronger') return 'born';
  return stage === 'changing' || stage === 'after' ? 'change' : 'expecting';
}

/** A doctor's or midwife's yes comes first, all through a pregnancy and for twelve weeks after a birth. */
export const asksFirst = (stage: MoveStage): boolean => stageGroup(stage) === 'expecting' || stage === 'early' || stage === 'mending';

// ---------- what to leave out

/** What she can ask every workout to go easy on. */
export const EASY_ON = ['knees', 'back', 'hips', 'wrists', 'leaks', 'bones', 'csection'] as const;
export type EasyOn = (typeof EASY_ON)[number];

/** Only what fits where she is: a C-section for twelve weeks after a birth, thin bones once her hormones shift. */
export function easyOnFor(stage: MoveStage): EasyOn[] {
  return EASY_ON.filter((e) => (e === 'csection' ? stage === 'early' || stage === 'mending' : e === 'bones' ? stageGroup(stage) === 'change' : true));
}

/** How today feels, from what she already told the app. */
export const TODAY_SIGNS = ['tired', 'queasy', 'heartburn', 'sore', 'hot', 'achy'] as const;
export type TodaySign = (typeof TODAY_SIGNS)[number];

/** Low energy or a bad night: a 1 or a 2 out of 5. */
const LOW = 2;

export function todaySigns(input: { answers: Pick<FeelGoodDay, 'sleep' | 'energy'> | null; baby: readonly BabySign[]; hot: boolean; achy: boolean }): TodaySign[] {
  const { answers, baby } = input;
  const says: Record<TodaySign, boolean> = {
    tired: answers !== null && Math.min(answers.sleep, answers.energy) <= LOW,
    queasy: baby.includes('queasy'),
    heartburn: baby.includes('heartburn'),
    sore: baby.includes('sore'),
    hot: input.hot,
    achy: input.achy,
  };
  return TODAY_SIGNS.filter((s) => says[s]);
}

interface Rule {
  strains?: readonly Strain[];
  /** Moves by name, where what they ask of her isn't the reason. */
  moves?: readonly string[];
  level?: 1 | 2;
}

const STAGE_RULE: Record<MoveStage, Rule> = {
  first: { strains: ['belly', 'jump', 'wobble'] },
  second: { strains: ['belly', 'jump', 'wobble', 'back', 'crunch', 'twist'] },
  third: { strains: ['belly', 'jump', 'wobble', 'back', 'crunch', 'twist'], level: 2 },
  // Pregnant or just after a birth, whichever asks for more care.
  unsure: { strains: ['belly', 'jump', 'wobble', 'back', 'crunch', 'twist', 'deep', 'single', 'load'], level: 1 },
  early: { strains: ['belly', 'jump', 'wobble', 'crunch', 'twist', 'deep', 'single', 'load'], level: 1 },
  mending: { strains: ['belly', 'jump', 'crunch', 'twist'], level: 2 },
  stronger: { strains: ['jump', 'crunch'] },
  changing: {},
  // Firm steps keep bones strong too, without the landing.
  after: { moves: ['hop'] },
};

const EASY_RULE: Record<EasyOn, Rule> = {
  knees: { strains: ['deep', 'kneel', 'jump'], moves: ['stepUp', 'hill'] },
  back: { strains: ['lean', 'round', 'twist', 'crunch', 'jump'] },
  hips: { strains: ['single', 'deep', 'jump'], moves: ['hill', 'sideStep', 'punch', 'clam', 'hipSeat', 'kneeLift'] },
  wrists: { strains: ['wrists'] },
  leaks: { strains: ['jump', 'crunch'] },
  bones: { strains: ['round', 'twist', 'crunch', 'jump'] },
  csection: { strains: ['crunch', 'twist', 'load', 'overhead', 'lean', 'belly', 'jump'] },
};

const SIGN_RULE: Record<TodaySign, Rule> = {
  tired: { level: 2 },
  queasy: { strains: ['lean', 'round', 'kneel', 'jump'], level: 2 },
  heartburn: { strains: ['back', 'lean', 'round', 'kneel'], moves: ['clam', 'openBook', 'sideRest'] },
  sore: { strains: ['deep', 'single', 'jump'], level: 1 },
  hot: { level: 2 },
  achy: { strains: ['jump', 'deep'], level: 2 },
};

/** Until she has a yes: loosening up, breathing and an easy walk. */
const SOFT: ReadonlySet<MoveKind> = new Set(['warm', 'stretch', 'breathe', 'floor']);
const SOFT_CARDIO: ReadonlySet<string> = new Set(['easyWalk', 'treadmill', 'bike', 'sideStep', 'heelTap']);

export interface Limits {
  strains: ReadonlySet<Strain>;
  moves: ReadonlySet<string>;
  level: 1 | 2 | 3;
  /** Gentle moves only: she hasn't had a yes yet. */
  soft: boolean;
}

export interface Her {
  stage: MoveStage;
  easyOn: readonly EasyOn[];
  gear: readonly Gear[];
  signs: readonly TodaySign[];
  /** Has her doctor or midwife said yes? Only matters where `asksFirst`. */
  cleared: boolean;
}

export function limitsFor(her: Her): Limits {
  const rules = [STAGE_RULE[her.stage], ...her.easyOn.filter((e) => easyOnFor(her.stage).includes(e)).map((e) => EASY_RULE[e]), ...her.signs.map((s) => SIGN_RULE[s])];
  const soft = asksFirst(her.stage) && !her.cleared;
  return {
    strains: new Set(rules.flatMap((r) => r.strains ?? [])),
    moves: new Set(rules.flatMap((r) => r.moves ?? [])),
    level: soft ? 1 : (Math.min(3, ...rules.map((r) => r.level ?? 3)) as 1 | 2 | 3),
    soft,
  };
}

export function moveFits(move: StageMove, limits: Limits): boolean {
  if (limits.soft && !SOFT.has(move.kind) && !SOFT_CARDIO.has(move.key)) return false;
  return move.level <= limits.level && !limits.moves.has(move.key) && !move.strains.some((s) => limits.strains.has(s));
}

/** The moves she can have in a place, with what she has at home. A gym has it all. */
function movesFor(her: Her, place: WorkoutPlace, limits: Limits): StageMove[] {
  return STAGE_MOVES.filter((m) => m.places.includes(place) && (!m.gear || place === 'gym' || her.gear.includes(m.gear)) && moveFits(m, limits));
}

// ---------- what a workout is for

export const AIMS = ['strong', 'core', 'steady', 'ease', 'balance'] as const;
export type Aim = (typeof AIMS)[number];

/** Until a yes, only the two soft ones. Getting stronger waits out the first six weeks, and balance and bones is for when hormones shift. */
export function aimsFor(her: Her): Aim[] {
  if (asksFirst(her.stage) && !her.cleared) return ['ease', 'steady'];
  if (her.stage === 'early') return ['ease', 'core', 'steady'];
  return AIMS.filter((a) => a !== 'balance' || stageGroup(her.stage) === 'change');
}

/** Names say nothing about her stage: a finished workout is saved with its name. */
const AIM_NAME: Record<Aim, { en: string; es: string }> = {
  strong: { en: 'Strong all over', es: 'Fuerza de pies a cabeza' },
  core: { en: 'Calm, strong core', es: 'Centro fuerte y en calma' },
  steady: { en: 'Easy cardio', es: 'Cardio suave' },
  ease: { en: 'Loosen up', es: 'Suelta el cuerpo' },
  balance: { en: 'Steady on your feet', es: 'Equilibrio y huesos' },
};
const WALK_NAME = { en: 'A good walk', es: 'Una buena caminata' };

export function workoutName(aim: Aim, place: WorkoutPlace): string {
  const name = aim === 'steady' && place === 'outside' ? WALK_NAME : AIM_NAME[aim];
  return contentLanguage() === 'es' ? name.es : name.en;
}

/** What each one is called where the app's usual workouts are made. */
export const FOCUS_OF = { strong: 'strength', core: 'core', steady: 'cardio', ease: 'mobility', balance: 'full' } as const;

// ---------- a gentle week

/** What she asked of a day herself: to rest, or to move on a day of rest. */
export const WISHES = ['rest', 'move'] as const;
export type Wish = (typeof WISHES)[number];

/** The softer days take turns by the date, so a week seen ahead is the week that comes. */
const BALANCE_TURNS: readonly Aim[] = ['steady', 'balance'];
const CORE_TURNS: readonly Aim[] = ['steady', 'core'];
/** Until her doctor or midwife says yes. A walk is there to pick, and never what the day asks for. */
const SOFT_TURNS: readonly Aim[] = ['ease'];
/** Every one of the three comes by in any week, whichever days are for rest. */
const EARLY_TURNS: readonly Aim[] = ['ease', 'steady', 'ease', 'core', 'steady', 'core', 'steady'];

export interface DayMove {
  /** On a day of rest, the soft one that's there if she feels like it. */
  aim: Aim;
  rest: boolean;
}

/** Two days of moving, then one of rest. In the first two weeks after a birth, every other day. */
const DAYS_IN_A_ROW = 2;
/** Strength twice in any seven days while pregnant or with a baby, three times once hormones shift (the International Menopause Society asks for two or more). */
const STRONG_DAYS: Record<StageGroup, number> = { expecting: 2, born: 2, change: 3 };
const WEEK = 7;
/** After this many days without strength, it comes before a rest: a daily walk doesn't stand in for it. */
const STRONG_AGAIN = 3;

/**
 * What a day is for, from the days before it: strength with a day between, softer
 * days around it, and real rest. It only looks back at what she did, so a day
 * that went another way is never owed; the next strong day comes when it comes.
 */
export function moveOn(her: Her, input: { /** How many days before this one she moved, and how many of those were strength. */ moved: readonly number[]; strength: readonly number[]; dayNumber: number; daysSinceBirth: number | null; wish: Wish | null }): DayMove {
  const { moved, strength, dayNumber, daysSinceBirth, wish } = input;
  const aims = aimsFor(her);
  if (wish === 'rest') return { aim: 'ease', rest: true };
  // A hard day has a soft workout of its own.
  if (her.signs.some((s) => s !== 'hot')) return { aim: 'ease', rest: false };
  let row = 0;
  while (moved.includes(row + 1)) row++;
  const enough = wish !== 'move' && row >= (daysSinceBirth !== null && daysSinceBirth < FIRST_DAYS ? 1 : DAYS_IN_A_ROW);
  const last = Math.min(Infinity, ...strength);
  if (aims.includes('strong') && strength.filter((d) => d < WEEK).length < STRONG_DAYS[stageGroup(her.stage)] && (last >= STRONG_AGAIN || (last === 2 && !enough))) return { aim: 'strong', rest: false };
  if (enough) return { aim: 'ease', rest: true };
  const turns = aims.includes('balance') ? BALANCE_TURNS : aims.includes('strong') ? CORE_TURNS : aims.includes('core') ? EARLY_TURNS : SOFT_TURNS;
  return { aim: turns[dayNumber % turns.length]!, rest: false };
}

/** The lengths on offer: a few minutes at first, then the app's usual ones. */
export function minutesFor(stage: MoveStage, daysSinceBirth: number | null): readonly number[] {
  if (stage !== 'early') return [10, 20, 30];
  return daysSinceBirth !== null && daysSinceBirth < FIRST_DAYS ? [5, 10] : [5, 10, 15];
}

/** Where it starts: the middle one, or the shortest on a hard day. */
export function minutesToday(options: readonly number[], signs: readonly TodaySign[]): number {
  return signs.length > 0 ? options[0]! : options[Math.floor((options.length - 1) / 2)]!;
}

// ---------- the workout

const SECONDS_PER_REP = 4;
/** Getting from one move to the next, and a breath. */
const BETWEEN_SECONDS = 15;

const text = (move: StageMove) => (contentLanguage() === 'es' ? move.es : move.en);

/** "10 reps", "8 each side", "45 sec". */
export function amountText(amount: Amount): string {
  const es = contentLanguage() === 'es';
  if ('sec' in amount) return amount.sec >= 60 && amount.sec % 60 === 0 ? `${amount.sec / 60} min` : `${amount.sec} ${es ? 'seg' : 'sec'}`;
  return amount.each ? `${amount.reps} ${es ? 'por lado' : 'each side'}` : `${amount.reps} reps`;
}

const secondsOf = (amount: Amount): number => ('sec' in amount ? amount.sec : amount.reps * SECONDS_PER_REP * (amount.each ? 2 : 1)) + BETWEEN_SECONDS;

const asMove = (move: StageMove, amount: Amount = move.amount): WorkoutMove => ({
  name: text(move)[0],
  detail: amountText(amount),
  seconds: 'sec' in amount ? amount.sec : null,
  how: text(move)[1],
  key: move.key,
});

export interface StageWorkout {
  idea: WorkoutIdea;
  warm: WorkoutMove[];
  main: WorkoutMove[];
  /** Times through the main part. */
  rounds: number;
  cool: WorkoutMove[];
}

/** What each part of a workout is made of, in order. The next one that fits takes each place. */
const MAIN: Record<Aim, readonly MoveKind[]> = {
  strong: ['legs', 'pull', 'legs', 'push', 'core', 'legs'],
  core: ['breathe', 'core', 'floor', 'core', 'legs', 'core'],
  steady: ['cardio', 'cardio', 'legs', 'cardio', 'cardio'],
  ease: ['stretch', 'stretch', 'stretch', 'breathe', 'stretch', 'stretch'],
  balance: ['balance', 'legs', 'bone', 'balance', 'legs', 'core'],
};

const FILL: readonly MoveKind[] = ['legs', 'pull', 'stretch', 'stretch', 'warm'];

/** Outside, a walk is a walk: easy, brisk, and a hill when she's up for one. */
const WALK: readonly MoveKind[] = ['cardio', 'cardio', 'cardio'];

/** The legs that go with core work are the hips, and between cardio moves she stays on her feet. */
const LEGS_FOR: Partial<Record<Aim, ReadonlySet<string>>> = {
  core: new Set(['bridge', 'clam', 'sideLeg', 'backLeg']),
  steady: new Set(['sitStand', 'calfRaise', 'hinge', 'sideLeg', 'backLeg', 'squat']),
};

/** Down on the floor. They go together, so nobody gets up and down more than once a round. */
const FLOOR: ReadonlySet<string> = new Set(['clam', 'bridge', 'kneePush', 'birdDog', 'heelSlide', 'deadBug', 'sidePlank', 'plank', 'catCow', 'child', 'openBook', 'sideRest']);
const onFloor = (m: StageMove) => Number(FLOOR.has(m.key));

/** Moves that are nearly the same: one of each kind is enough for a day. */
const ALIKE: readonly (readonly string[])[] = [['sitStand', 'goblet', 'wideSquat', 'squat'], ['deadlift', 'hinge'], ['counterPlank', 'plank', 'sidePlank'], ['sideLeg', 'backLeg', 'clam'], ['bandRow', 'cableRow', 'row']];

/** A number that stays the same for the same words, so a day keeps its workout. */
function seedOf(words: string): number {
  let h = 2166136261;
  for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mixed<T>(list: readonly T[], seed: number): T[] {
  let s = seed || 1;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((s / 4294967296) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface StageAsk {
  aim: Aim;
  place: WorkoutPlace;
  minutes: number;
  /** The day, and how many times she asked for another one. */
  day: string;
  turn: number;
}

export function buildStageWorkout(her: Her, ask: StageAsk): StageWorkout {
  const limits = limitsFor(her);
  const seed = seedOf(`${ask.day}|${ask.turn}|${ask.aim}|${ask.place}`);
  const can = mixed(movesFor(her, ask.place, limits), seed);
  // Weights and bands come first when she has them, and what suits a gym in a gym.
  const strong = ask.aim === 'strong';
  const wanted = (m: StageMove) => (strong && m.gear ? 2 : 0) + (strong && m.level > 1 ? 1 : 0) + (ask.place === 'gym' && m.places.length === 1 ? 2 : 0);
  const pool = strong || ask.place === 'gym' ? [...can].sort((a, b) => wanted(b) - wanted(a)) : can;
  const used = new Set<string>();
  const take = (kind: MoveKind, ok: (m: StageMove) => boolean = () => true): StageMove | null => {
    const free = pool.filter((m) => m.kind === kind && !used.has(m.key) && ok(m));
    const found = free.find((m) => !ALIKE.some((a) => a.includes(m.key) && a.some((k) => used.has(k)))) ?? null;
    if (found) used.add(found.key);
    return found;
  };
  const taken = (kinds: readonly MoveKind[], ok?: (m: StageMove) => boolean): StageMove[] => kinds.map((k) => take(k, ok)).filter((m): m is StageMove => m !== null);

  const long = ask.minutes >= 20;
  const walk = ask.aim === 'steady' && ask.place === 'outside';
  /** In a gym, easy cardio is one machine at one pace. */
  const machine = ask.aim === 'steady' && ask.place === 'gym';
  const warm = ask.aim === 'ease' ? taken(['warm']) : walk ? taken(['cardio'], (m) => m.key === 'easyWalk') : taken(long ? ['warm', 'warm'] : ['warm']);
  // Ending on a stretch, and on a breath when there's time for it.
  const cool = [
    ...taken(ask.aim === 'core' || ask.aim === 'ease' || !long ? ['stretch'] : ['stretch', 'stretch']).sort((a, b) => onFloor(b) - onFloor(a)),
    ...(long && ask.aim !== 'core' && ask.aim !== 'ease' ? taken(['breathe']) : []),
  ];

  const slots: readonly MoveKind[] = walk ? WALK : machine ? ['cardio'] : MAIN[ask.aim];
  let main = slots.map((kind) => take(kind, (m) => (kind !== 'legs' || (LEGS_FOR[ask.aim]?.has(m.key) ?? true)) && (!machine || m.places.length === 1))).filter((m): m is StageMove => m !== null);
  // Few core moves work on a park bench: calm ones fill in, so no round is two moves long.
  for (const kind of FILL) if (!walk && !machine && main.length < 4) main.push(...taken([kind], (m) => kind !== 'legs' || (LEGS_FOR[ask.aim]?.has(m.key) ?? true)));
  // A walk out and back: easy between the brisk parts, however few moves fit.
  if (walk) main = [...main, ...STAGE_MOVES.filter((m) => m.key === 'easyWalk')];

  const amount = (m: StageMove): Amount => (limits.level === 1 && 'reps' in m.amount ? { ...m.amount, reps: Math.max(6, m.amount.reps - 2) } : m.amount);
  const cost = (list: readonly StageMove[]) => list.reduce((n, m) => n + secondsOf(amount(m)), 0);
  const room = ask.minutes * 60 - cost(warm) - cost(cool);
  // A short one keeps the first few moves; a long one goes through them again.
  const least = Math.min(main.length, walk ? 2 : 3);
  while (main.length > least && cost(main) > room) main = main.slice(0, -1);
  if (!walk) main = [...main].sort((a, b) => onFloor(a) - onFloor(b));
  // Nothing but easy walking is one walk, not six.
  const oneGo = machine || (walk && main.length === 1);
  const rounds = oneGo ? 1 : Math.min(6, Math.max(1, Math.round(room / Math.max(1, cost(main)))));

  const move = (m: StageMove) => asMove(m, amount(m));
  const parts = oneGo
    ? { warm: [], main: [asMove(main[0]!, { sec: Math.max(3, ask.minutes - Math.ceil(cost(cool) / 60)) * 60 })], cool: cool.map(move) }
    : { warm: warm.map(move), main: main.map(move), cool: cool.map(move) };
  const intensity: Intensity = ask.aim === 'ease' || ask.aim === 'core' || ask.aim === 'balance' || limits.level === 1 || her.signs.length > 0 ? 'easy' : 'moderate';
  return {
    ...parts,
    rounds,
    idea: {
      key: `stage-${ask.aim}-${ask.day}-${ask.turn}`,
      name: workoutName(ask.aim, ask.place),
      hook: '',
      place: ask.place,
      focus: FOCUS_OF[ask.aim],
      minutes: ask.minutes,
      activity: activityOf(ask.aim, ask.place),
      intensity,
      // The player goes through one list; the main part is in it as many times as it's done.
      rounds: 1,
      moves: [...parts.warm, ...Array.from({ length: rounds }, () => parts.main).flat(), ...parts.cool],
    },
  };
}

function activityOf(aim: Aim, place: WorkoutPlace): WorkoutActivity {
  if (aim === 'strong') return 'strength';
  if (aim === 'steady') return place === 'home' ? 'other' : 'walk';
  return 'yoga';
}

// ---------- the AI's turn

/** What the AI's note has room for: these words, then hers. */
export const NOTE_ROOM = 200;
export const HER_WORDS = 70;

const NOTE_WORDS: readonly (readonly [Strain | 'low', string])[] = [
  ['low', 'Low impact'],
  ['jump', 'no jumping or running'],
  ['back', 'nothing lying on the back'],
  ['belly', 'nothing on the belly'],
  ['crunch', 'no crunches or planks'],
  ['deep', 'no lunges or deep squats'],
  ['kneel', 'no kneeling'],
  ['wrists', 'no weight on the wrists'],
  ['twist', 'no twisting'],
  ['round', 'no rounded back'],
  ['single', 'no one-leg moves'],
  ['lean', 'no bending over'],
  ['load', 'no heavy weights'],
];

/**
 * The AI's note: which moves to leave out, what she has, then her own words. It
 * never says why, and leaves out her stage, her dates and how she feels.
 */
export function noteForAi(her: Her, words: string): string {
  const limits = limitsFor(her);
  const own = words.replace(/\s+/g, ' ').trim().slice(0, HER_WORDS);
  const room = NOTE_ROOM - (own ? own.length + 2 : 0);
  let note = '';
  const add = (piece: string) => {
    const next = note ? `${note}, ${piece}` : piece;
    if (next.length + 1 <= room) note = next;
  };
  for (const [strain, piece] of NOTE_WORDS) if (strain === 'low' ? limits.strains.has('jump') : limits.strains.has(strain)) add(piece);
  if (her.gear.length > 0) add(`has ${GEAR.filter((g) => her.gear.includes(g)).map((g) => (g === 'band' ? 'a band' : 'dumbbells')).join(' and ')}`);
  return [note ? `${note}.` : '', own].filter(Boolean).join(' ');
}

/** The names and words that give a strain away, in English and Spanish. */
const GIVES_AWAY: Record<Strain, RegExp> = {
  back: /\b(lying|lie|supine|on your back|bridges?|dead ?bugs?|floor press|bench press|leg raises?|flutter|skull ?crushers?)\b|boca arriba|puentes?|acostad[oa]|acu[eé]state|press de banca/i,
  belly: /\b(prone|on your (belly|stomach)|superman\w*|cobras?|locusts?|swimmers?)\b|boca abajo|superm[aá]n|cobra/i,
  jump: /\b(jump\w*|hops?|hopping|burpees?|skaters?|high knees|plyo\w*|sprints?|sprinting|run|runs|running|jog\w*|rope|jacks?|bounds?|tuck)\b|salt(o|os|ar|itos?|a)\b|brinc\w*|burpees?|corre(r)?\b|carrera|trot(e|ar)|cuerda|rodillas altas|patinador/i,
  crunch: /\b(crunch\w*|sit[- ]?ups?|v[- ]?ups?|russian|bicycles?|hollow|leg raises?|toe touch\w*|planks?|mountain climbers?|roll[- ]?ups?|jackknife|ab wheel|flutter)\b|abdominal(es)?|planchas?|escalador(es)?|encogimientos?/i,
  deep: /\b(deep|pistol|lunges?|split squats?|leg press|hack squats?|thrusters?)\b|zancadas?|desplantes?|sentadillas? profundas?|prensa/i,
  single: /\b(single[- ]leg|one[- ]leg(ged)?|pistol|lunges?|step[- ]?ups?|split squats?|skaters?)\b|una pierna|zancadas?|desplantes?/i,
  wobble: /\b(bosu|tree pose|one[- ]leg stand|single[- ]leg balance|balance (board|on))\b|postura del [aá]rbol|equilibrio/i,
  kneel: /\b(kneel\w*|all fours|hands and knees|bird[- ]?dogs?|cat[- ]?cows?|child'?s pose|donkey|fire hydrants?)\b|de rodillas|cuatro puntos|gato|postura del ni[nñ]o/i,
  wrists: /\b(push[- ]?ups?|planks?|bird[- ]?dogs?|cat[- ]?cows?|down(ward)?[- ](facing )?dog|burpees?|mountain climbers?|dips?|bear crawls?)\b|lagartijas?|flexiones|planchas?|perro|fondos/i,
  lean: /\b(deadlifts?|rdls?|good mornings?|bent[- ]over|hinges?|swings?|forward folds?|toe touch\w*|down(ward)?[- ](facing )?dog)\b|peso muerto|bisagra|inclinad[oa]|perro boca abajo/i,
  round: /\b(crunch\w*|sit[- ]?ups?|roll[- ]?(ups?|downs?)|toe touch\w*|forward folds?|cat[- ]?cows?|child'?s pose|hollow)\b|abdominal(es)?|gato|postura del ni[nñ]o/i,
  twist: /\b(twist\w*|russian|wood ?chop\w*|rotation\w*|bicycles?|windmills?)\b|giros?|torsi[oó]n(es)?|rotaci[oó]n(es)?|le[nñ]ador/i,
  load: /\b(deadlifts?|barbell|kettlebell swings?|heavy|carry|carries|farmer\w*|thrusters?|bench press)\b|peso muerto|barra|pesad[oa]s?|granjero/i,
  overhead: /\b(overhead|shoulder press|military press|thrusters?|snatch\w*|push press)\b|press (de hombros?|militar)|sobre la cabeza/i,
};

/** Every stage where the AI may only use moves the app knows. */
const strict = (stage: MoveStage): boolean => asksFirst(stage);

/** A name that says why would be saved with the workout. */
const SAYS_WHY = /pregnan|prenatal|postnatal|postpartum|trimester|\b(bump|mama|mom|mommy|baby|menopaus\w*|perimenopaus\w*|c-section)\b|embaraz|posparto|trimestre|mam[aá]|beb[eé]|menopaus|ces[aá]rea/i;

const REST = /^(rest|recover\w*|descans\w*|water|agua)\b/i;

/** The app's own move for a name, whichever language it's in: its own name first, then the closest one. */
export function knownMove(name: string): StageMove | null {
  const said = name.trim().toLowerCase();
  return STAGE_MOVES.find((m) => m.en[0].toLowerCase() === said || m.es[0].toLowerCase() === said) ?? STAGE_MOVES.find((m) => m.is.test(name)) ?? null;
}

function kindOf(name: string): MoveKind {
  if (/stretch|pose|yoga|estir|postura/i.test(name)) return 'stretch';
  if (/crunch|sit|plank|core|ab\b|abs\b|twist|leg raise|climber|abdom|planch/i.test(name)) return 'core';
  if (/jump|jack|knees|run|sprint|burpee|skater|rope|salt|corr|brinc/i.test(name)) return 'cardio';
  if (/row|pull|curl|superman|remo|jal/i.test(name)) return 'pull';
  if (/push|press|dip|chest|lagartij|flexion|fondos/i.test(name)) return 'push';
  return 'legs';
}

/** Its own number of reps or seconds when that's a sensible one, else ours. */
function amountFrom(ai: WorkoutMove, move: StageMove, gentle: boolean): Amount {
  if ('sec' in move.amount) {
    if (move.amount.sec > 60 || ai.seconds === null) return move.amount;
    return { sec: Math.min(gentle ? 45 : 60, Math.max(20, ai.seconds)) };
  }
  const said = ai.seconds === null ? Number(/(\d+)(?!.*\d)/.exec(ai.detail.replace(/\D*(each|per|por|cada).*$/i, ''))?.[1] ?? NaN) : NaN;
  const reps = Number.isFinite(said) ? Math.min(gentle ? 10 : 12, Math.max(6, said)) : move.amount.reps;
  return move.amount.each ? { reps, each: true } : { reps };
}

export interface CheckedWorkout {
  idea: WorkoutIdea;
  /** Moves the app changed for ones that suit her. */
  swapped: number;
}

/**
 * An AI workout, made safe for her. Where a doctor's yes comes first, only moves
 * the app knows and allows get through, with the app's own words on how to do
 * them. Later on, new moves are fine unless their name gives away something she
 * leaves out. Null when hardly anything of it would be hers anymore.
 */
export function checkAiWorkout(idea: WorkoutIdea, her: Her, aim: Aim): CheckedWorkout | null {
  const limits = limitsFor(her);
  const spare = mixed(movesFor(her, idea.place, limits), seedOf(idea.key));
  const used = new Set<string>();
  const gentle = limits.level === 1;
  let swapped = 0;
  const moves: WorkoutMove[] = [];
  for (const m of idea.moves) {
    if (REST.test(m.name)) {
      moves.push(m);
      continue;
    }
    const known = knownMove(m.name);
    const fits = known !== null && moveFits(known, limits) && known.places.includes(idea.place) && (!known.gear || idea.place === 'gym' || her.gear.includes(known.gear));
    const gives = [...limits.strains].some((s) => GIVES_AWAY[s].test(`${m.name} ${m.detail}`));
    if (strict(her.stage) && known && fits) {
      // In the app's words, whatever it was called: "jump squats" are squats here.
      if (used.has(known.key)) continue;
      used.add(known.key);
      if (GIVES_AWAY.jump.test(m.name)) swapped += 1;
      moves.push(asMove(known, amountFrom(m, known, gentle)));
      continue;
    }
    if (!strict(her.stage) && !gives && (known === null || fits)) {
      const same = known !== null && [known.en[0], known.es[0]].some((n) => n.toLowerCase() === m.name.toLowerCase());
      if (known) used.add(known.key);
      moves.push(same ? { ...m, how: text(known)[1], key: known.key } : m);
      continue;
    }
    swapped += 1;
    const kind = known?.kind ?? kindOf(m.name);
    const instead = spare.find((s) => s.kind === kind && !used.has(s.key)) ?? spare.find((s) => !used.has(s.key) && s.kind !== 'warm' && s.kind !== 'breathe');
    if (!instead) continue;
    used.add(instead.key);
    moves.push(asMove(instead));
  }
  const real = moves.filter((m) => !REST.test(m.name)).length;
  if (real < 3) return null;
  const most: Intensity = gentle || her.signs.length > 0 ? 'easy' : 'moderate';
  const intensity: Intensity = strict(her.stage) || her.signs.length > 0 ? (idea.intensity === 'easy' ? 'easy' : most) : idea.intensity;
  const name = SAYS_WHY.test(idea.name) ? workoutName(aim, idea.place) : idea.name;
  return {
    swapped,
    idea: {
      ...idea,
      name,
      hook: SAYS_WHY.test(idea.hook) ? '' : idea.hook,
      intensity,
      activity: strict(her.stage) && (idea.activity === 'hiit' || idea.activity === 'run' || idea.activity === 'sports') ? 'other' : idea.activity,
      rounds: strict(her.stage) ? Math.min(gentle ? 2 : 3, idea.rounds) : idea.rounds,
      moves,
    },
  };
}
