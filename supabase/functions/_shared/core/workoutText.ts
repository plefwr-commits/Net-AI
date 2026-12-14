// Stage 12: a Power Up described in your own words ("ran 5k in 28 min", "45 min
// heavy leg day", "an hour of pickup basketball"). Read on the phone, no AI:
// the activity and how hard it was become a MET from the Compendium of Physical
// Activities, using the real pace for runs, walks and rides when a distance and
// a time are given. The burn then uses the same net formula as every workout.

import { inContentLanguage } from './contentLanguage.ts';
import { EFFORT_WORDS_ES, WORKOUT_KINDS_ES, WORKOUT_WORDS_ES } from './es/workouts.ts';
import { BURN_RANGE, type BurnEstimate, type Intensity, WORKOUT_MINUTES, type WorkoutActivity } from './workouts.ts';

export const NOTE_MAX = 140;

export interface ParsedWorkout {
  activity: WorkoutActivity;
  /** What it was read as, e.g. "Running" or "Weight training". */
  label: string;
  met: number;
  /** Minutes found in the text (null: none, so the user picks). */
  minutes: number | null;
  /** Kilometers found in the text, if any. */
  distanceKm: number | null;
  /** km/h, when a distance and a time give a pace. */
  speedKmh: number | null;
  /** The effort the MET sits at, for the record and the list. */
  intensity: Intensity;
  /** True when a known activity was found (false: a general workout from effort words). */
  known: boolean;
}

type Effort = 'easy' | 'moderate' | 'hard';

interface Kind {
  activity: WorkoutActivity;
  label: string;
  words: RegExp;
  met: Record<Effort, number>;
  /** MET from speed (km/h) when a pace is known. */
  bySpeed?: readonly (readonly [number, number])[];
}

// Compendium of Physical Activities (2011/2024), rounded. Speed tables are [km/h, MET].
const RUN_SPEED = [[6.4, 6.0], [8.0, 8.3], [8.4, 9.0], [9.7, 9.8], [10.8, 10.5], [11.3, 11.0], [12.1, 11.8], [12.9, 11.8], [13.8, 12.3], [14.5, 12.8], [16.1, 14.5], [17.7, 16.0], [19.3, 19.0]] as const;
const WALK_SPEED = [[3.2, 2.8], [4.0, 3.0], [4.8, 3.5], [5.6, 4.3], [6.4, 5.0], [7.2, 7.0], [8.0, 8.3]] as const;
const BIKE_SPEED = [[12.0, 3.5], [16.0, 5.8], [19.0, 6.8], [22.0, 8.0], [25.5, 10.0], [30.0, 12.0], [32.0, 15.8]] as const;

/** First match wins, so the more specific kinds come first. */
const WRITTEN: readonly Kind[] = [
  { activity: 'run', label: 'Sprints', words: /\b(sprints?|sprinting|track repeats|intervals? run)\b/, met: { easy: 9.0, moderate: 11.0, hard: 13.0 } },
  { activity: 'run', label: 'Running', words: /\b(run|runs|running|ran|jog|jogging|jogged|marathon|5k|10k|treadmill run)\b/, met: { easy: 7.0, moderate: 9.8, hard: 11.5 }, bySpeed: RUN_SPEED },
  { activity: 'hike', label: 'Hiking', words: /\b(hike|hiked|hiking|trail walk|backpacking|rucking|ruck)\b/, met: { easy: 5.3, moderate: 6.0, hard: 7.8 } },
  { activity: 'walk', label: 'Walking', words: /\b(walk|walks|walked|walking|stroll|steps)\b/, met: { easy: 2.8, moderate: 3.5, hard: 5.0 }, bySpeed: WALK_SPEED },
  { activity: 'bike', label: 'Spin class', words: /\b(spin|spinning|peloton|cycle class|indoor cycling)\b/, met: { easy: 5.5, moderate: 8.5, hard: 11.0 } },
  { activity: 'bike', label: 'Cycling', words: /\b(bike|biked|biking|cycle|cycled|cycling|ride|rode|riding)\b/, met: { easy: 4.0, moderate: 6.8, hard: 10.0 }, bySpeed: BIKE_SPEED },
  { activity: 'swim', label: 'Swimming', words: /\b(swim|swam|swimming|laps|freestyle|breaststroke|backstroke|butterfly)\b/, met: { easy: 5.8, moderate: 7.0, hard: 9.8 } },
  { activity: 'hiit', label: 'HIIT', words: /\b(hiit|crossfit|wod|circuit|bootcamp|boot camp|tabata|burpees?|metcon|f45|orangetheory)\b/, met: { easy: 6.0, moderate: 8.0, hard: 9.0 } },
  { activity: 'strength', label: 'Weight training', words: /\b(weights?|lift|lifted|lifting|weightlifting|powerlifting|strength|squats?|deadlifts?|bench|press|leg day|push day|pull day|upper body|lower body|arms|chest|back day|gym|resistance|kettlebells?|dumbbells?|calisthenics|pull ?ups?|push ?ups?)\b/, met: { easy: 3.5, moderate: 5.0, hard: 6.0 } },
  { activity: 'yoga', label: 'Power yoga', words: /\b(power yoga|vinyasa|hot yoga|ashtanga)\b/, met: { easy: 3.5, moderate: 4.0, hard: 5.0 } },
  { activity: 'yoga', label: 'Yoga', words: /\b(yoga)\b/, met: { easy: 2.3, moderate: 2.5, hard: 3.3 } },
  { activity: 'yoga', label: 'Pilates', words: /\b(pilates|barre|reformer)\b/, met: { easy: 2.8, moderate: 3.0, hard: 4.0 } },
  { activity: 'yoga', label: 'Stretching', words: /\b(stretch|stretched|stretching|mobility|foam roll(ing)?)\b/, met: { easy: 2.3, moderate: 2.3, hard: 2.8 } },
  { activity: 'dance', label: 'Zumba', words: /\b(zumba|aerobics?|step class|dance cardio)\b/, met: { easy: 5.5, moderate: 7.3, hard: 8.0 } },
  { activity: 'dance', label: 'Dancing', words: /\b(dance|danced|dancing|salsa|ballet|hip ?hop)\b/, met: { easy: 3.0, moderate: 5.0, hard: 7.3 } },
  { activity: 'sports', label: 'Basketball', words: /\b(basketball|hoops|pickup game)\b/, met: { easy: 4.5, moderate: 6.5, hard: 8.0 } },
  { activity: 'sports', label: 'Soccer', words: /\b(soccer|football match|futsal)\b/, met: { easy: 5.0, moderate: 7.0, hard: 10.0 } },
  { activity: 'sports', label: 'Football', words: /\b(football|flag football|rugby)\b/, met: { easy: 5.0, moderate: 8.0, hard: 8.3 } },
  { activity: 'sports', label: 'Table tennis', words: /\b(table tennis|ping ?pong)\b/, met: { easy: 3.5, moderate: 4.0, hard: 5.5 } },
  { activity: 'sports', label: 'Pickleball', words: /\b(pickleball|badminton|padel)\b/, met: { easy: 3.5, moderate: 4.5, hard: 5.5 } },
  { activity: 'sports', label: 'Tennis', words: /\b(tennis|squash|racquetball)\b/, met: { easy: 5.0, moderate: 7.3, hard: 8.0 } },
  { activity: 'sports', label: 'Volleyball', words: /\b(volleyball)\b/, met: { easy: 3.0, moderate: 4.0, hard: 8.0 } },
  { activity: 'sports', label: 'Golf', words: /\b(golf|golfing)\b/, met: { easy: 3.5, moderate: 4.8, hard: 5.3 } },
  { activity: 'sports', label: 'Baseball', words: /\b(baseball|softball|cricket)\b/, met: { easy: 4.0, moderate: 5.0, hard: 6.0 } },
  { activity: 'sports', label: 'Hockey', words: /\b(hockey|lacrosse)\b/, met: { easy: 6.0, moderate: 8.0, hard: 10.0 } },
  { activity: 'sports', label: 'Boxing', words: /\b(boxing|kickboxing|muay thai|punching bag|heavy bag|sparring)\b/, met: { easy: 5.5, moderate: 7.8, hard: 9.0 } },
  { activity: 'sports', label: 'Martial arts', words: /\b(martial arts?|karate|taekwondo|judo|jiu ?jitsu|bjj|mma|wrestling)\b/, met: { easy: 5.3, moderate: 7.0, hard: 10.3 } },
  { activity: 'other', label: 'Rowing', words: /\b(row|rowed|rowing|erg|rower)\b/, met: { easy: 4.8, moderate: 7.0, hard: 8.5 } },
  { activity: 'other', label: 'Elliptical', words: /\b(elliptical|cross ?trainer)\b/, met: { easy: 4.0, moderate: 5.0, hard: 6.5 } },
  { activity: 'other', label: 'Stair climbing', words: /\b(stairs?|stairmaster|stair climber|stepmill)\b/, met: { easy: 4.0, moderate: 8.8, hard: 9.0 } },
  { activity: 'other', label: 'Jump rope', words: /\b(jump ?rope|skipping rope|skipping)\b/, met: { easy: 8.8, moderate: 11.8, hard: 12.3 } },
  { activity: 'other', label: 'Climbing', words: /\b(climb|climbing|bouldering|rock climbing)\b/, met: { easy: 5.8, moderate: 7.5, hard: 8.0 } },
  { activity: 'other', label: 'Skating', words: /\b(skate|skating|rollerblad(e|ing)|ice skating)\b/, met: { easy: 5.0, moderate: 7.0, hard: 9.0 } },
  { activity: 'other', label: 'Skiing', words: /\b(ski|skiing|snowboard(ing)?)\b/, met: { easy: 4.3, moderate: 5.3, hard: 8.0 } },
  { activity: 'other', label: 'Paddling', words: /\b(kayak(ing)?|canoe(ing)?|paddle ?board(ing)?|sup)\b/, met: { easy: 3.5, moderate: 5.0, hard: 7.0 } },
  { activity: 'other', label: 'Yard work', words: /\b(gardening|yard work|mowing|raking|shoveling)\b/, met: { easy: 3.5, moderate: 4.5, hard: 6.0 } },
  { activity: 'other', label: 'Housework', words: /\b(cleaning|housework|chores|vacuuming)\b/, met: { easy: 2.5, moderate: 3.3, hard: 4.0 } },
];

// Stage 53: each kind also reads its Spanish words ("corrí", "pesas", "fútbol").
const KINDS: readonly Kind[] = WRITTEN.map((k) => {
  const es = WORKOUT_WORDS_ES[k.label];
  return es ? { ...k, words: new RegExp(`${k.words.source}|\\b(?:${es})\\b`) } : k;
});

const GENERAL: Record<Effort, number> = { easy: 3.0, moderate: 4.5, hard: 6.5 };

/** Every label a described workout can be read as, for checking each has its Spanish. */
export const WORKOUT_KIND_LABELS: readonly string[] = [...WRITTEN.map((k) => k.label), 'Workout'];

const SPANISH_EFFORT = {
  hard: new RegExp(`\\b(?:${EFFORT_WORDS_ES.hard})\\b`),
  easy: new RegExp(`\\b(?:${EFFORT_WORDS_ES.easy})\\b`),
  moderate: new RegExp(`\\b(?:${EFFORT_WORDS_ES.moderate})\\b`),
};

function effortOf(text: string): Effort | null {
  if (/\b(hard|intense|vigou?rous|heavy|fast|all ?out|max effort|brutal|tough|race|racing|tempo|uphill|incline|competitive|sweaty)\b/.test(text) || SPANISH_EFFORT.hard.test(text)) return 'hard';
  if (/\b(easy|light|gentle|relaxed|slow|leisurely|casual|recovery|beginner)\b/.test(text) || SPANISH_EFFORT.easy.test(text)) return 'easy';
  if (/\b(moderate|steady|medium|normal)\b/.test(text) || SPANISH_EFFORT.moderate.test(text)) return 'moderate';
  return null;
}

/**
 * Minutes from "45 min", "1 hour", "1.5 hrs", "1h30", "an hour and a half",
 * "half an hour", and in Spanish "45 minutos", "una hora y media", "media hora".
 */
export function minutesIn(input: string): number | null {
  let total = 0;
  let found = false;
  let text = input;
  const hm = text.match(/\b(\d+)\s*h(?:ours?|rs?|oras?)?\s*(\d{1,2})\s*(?:m|min|mins|minutes|minutos)?\b/);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  if (/\bhalf (an )?hour\b|\bmedia hora\b/.test(text)) {
    total += 30;
    found = true;
    text = text.replace(/\bhalf (an )?hour\b|\bmedia hora\b/g, ' ');
  }
  if (/\b(an?|one) hour and a half\b|\bhour and a half\b|\bhora y media\b/.test(text)) return 90;
  if (/\b(an?|one) hour\b|\buna hora\b/.test(text) && !/\d\s*(h|hr|hrs|hour|hours|hora|horas)\b/.test(text)) {
    total += 60;
    found = true;
  }
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|hora|horas)\b/g)) {
    total += Number(m[1]) * 60;
    found = true;
  }
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes|minuto|minutos)\b(?!\s*\/)/g)) {
    total += Number(m[1]);
    found = true;
  }
  return found ? Math.round(total) : null;
}

/** Kilometers from "5k", "10 km", "3 miles", "a mile", "half marathon", "5 kilometros", "una milla", "medio maraton". */
export function distanceIn(text: string): number | null {
  if (/\bhalf marathon\b|\bmedio maraton\b/.test(text)) return 21.1;
  if (/\bmarathon\b|\bmaraton\b/.test(text)) return 42.2;
  const km = text.match(/(\d+(?:\.\d+)?)\s*(k|km|kms|kilometers?|kilometres?|kilometros?)\b/);
  if (km) return Number(km[1]);
  const mi = text.match(/(\d+(?:\.\d+)?)\s*(mi|miles?|millas?)\b/);
  if (mi) return Math.round(Number(mi[1]) * 1.609 * 100) / 100;
  if (/\b(a|one) mile\b|\buna milla\b/.test(text)) return 1.61;
  return null;
}

function fromSpeed(table: readonly (readonly [number, number])[], kmh: number): number {
  if (kmh <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [s0, m0] = table[i - 1];
    const [s1, m1] = table[i];
    if (kmh <= s1) return Math.round((m0 + ((kmh - s0) / (s1 - s0)) * (m1 - m0)) * 10) / 10;
  }
  return table[table.length - 1][1];
}

function intensityFor(met: number): Intensity {
  return met < 4 ? 'easy' : met < 7 ? 'moderate' : 'hard';
}

export function parseWorkoutText(raw: string): ParsedWorkout {
  // Accents dropped, so "corrí" and "nadé" read like "corri" and "nade".
  const text = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const minutes = minutesIn(text);
  const distanceKm = distanceIn(text);
  const effort = effortOf(text);
  const kind = KINDS.find((k) => k.words.test(text));
  if (!kind) {
    const met = GENERAL[effort ?? 'moderate'];
    return { activity: 'other', label: inContentLanguage('Workout', WORKOUT_KINDS_ES), met, minutes, distanceKm, speedKmh: null, intensity: intensityFor(met), known: false };
  }
  const speedKmh = kind.bySpeed && distanceKm && minutes ? Math.round((distanceKm / (minutes / 60)) * 10) / 10 : null;
  let met = kind.activity === 'walk' && !effort && /\b(brisk|power walk)/.test(text) ? 4.3 : kind.met[effort ?? 'moderate'];
  if (speedKmh !== null && kind.bySpeed) {
    met = fromSpeed(kind.bySpeed, speedKmh);
    // Walking uphill or with a load works harder at the same pace.
    if (kind.activity === 'walk' && effort === 'hard') met = Math.round((met + 2) * 10) / 10;
  }
  return { activity: kind.activity, label: inContentLanguage(kind.label, WORKOUT_KINDS_ES), met, minutes, distanceKm, speedKmh, intensity: intensityFor(met), known: true };
}

/** Net burn from a MET: (MET - 1) x kg x hours, with the usual range around it. */
export function burnFromMet(met: number, weightKg: number, minutes: number): BurnEstimate {
  const net = Math.max(0, (met - 1) * weightKg * (minutes / 60));
  const round = (n: number) => Math.round(n / 10) * 10;
  return { low: round(net * BURN_RANGE.low), high: round(net * BURN_RANGE.high), logged: round(net) };
}

/** Minutes the database accepts (5 to 300), or null. */
export function usableMinutes(minutes: number | null): number | null {
  if (minutes === null || !Number.isFinite(minutes)) return null;
  const m = Math.round(minutes);
  return m >= WORKOUT_MINUTES.min && m <= WORKOUT_MINUTES.max ? m : null;
}

/** Stage 14: one part of a description that holds more than one activity, with its own words. */
export interface WorkoutPart extends ParsedWorkout {
  text: string;
}

/** Where a description may hold a second activity: "then", "and", "plus", "+", a comma or a semicolon (and "y", "luego", "después"). */
const PART_BREAK = /\s*(?:[,;+&]|\band then\b|\bthen\b|\bfollowed by\b|\bplus\b|\band\b|\by luego\b|\by despu[eé]s\b|\bluego\b|\bdespu[eé]s\b|\by\b)\s*/i;
const MAX_PARTS = 4;

/**
 * "swam laps for half an hour and then 20 min of stretching" is two Power Ups,
 * each with its own MET, not 50 minutes of swimming. A description splits only
 * when every piece names a known activity and its own time, so "an hour and a
 * half of basketball" or "1 hour and 15 min of swimming" stay one.
 */
export function parseWorkoutParts(raw: string): WorkoutPart[] {
  const clean = raw.replace(/\s+/g, ' ').trim();
  const whole: WorkoutPart = { ...parseWorkoutText(clean), text: clean };
  const pieces = clean
    .split(PART_BREAK)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (pieces.length < 2 || pieces.length > MAX_PARTS) return [whole];
  const parts = pieces.map((t) => ({ ...parseWorkoutText(t), text: t }));
  return parts.every((p) => p.known && usableMinutes(p.minutes) !== null) ? parts : [whole];
}
