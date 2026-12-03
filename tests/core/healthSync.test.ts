import { missionFor, missionProgress } from '@core/dayCheckin.ts';
import { asleepMinutes, stepperHours, usableNight } from '@core/healthSync.ts';

const H = 3_600_000;
const M = 60_000;

describe('Steps and sleep from the phone (Stage 26)', () => {
  it('adds up time asleep, counting a watch and a phone on the same night once', () => {
    expect(asleepMinutes([])).toBe(0);
    expect(asleepMinutes([{ start: 0, end: 7 * H }])).toBe(420);
    // Watch 23:00 to 06:00, phone 23:30 to 06:30: 7.5 hours, not 14.
    expect(asleepMinutes([{ start: 0, end: 7 * H }, { start: 0.5 * H, end: 7.5 * H }])).toBe(450);
    // Two stretches with a wake-up between them.
    expect(asleepMinutes([{ start: 4 * H, end: 7 * H }, { start: 0, end: 3 * H + 12 * M }])).toBe(372);
    // One span inside another, and junk.
    expect(asleepMinutes([{ start: 0, end: 8 * H }, { start: H, end: 2 * H }, { start: 5, end: 5 }, { start: Number.NaN, end: 3 }])).toBe(480);
  });

  it('turns minutes into the check-in hours, by the half hour', () => {
    expect(stepperHours(432)).toBe(7); // 7h 12m
    expect(stepperHours(435)).toBe(7.5); // 7h 15m rounds up
    expect(stepperHours(470)).toBe(8);
    expect(stepperHours(20 * 60)).toBe(14);
    expect(stepperHours(0)).toBe(0);
  });

  it('only fills in a real night', () => {
    expect(usableNight(null)).toBe(false);
    expect(usableNight(40)).toBe(false);
    expect(usableNight(60)).toBe(true);
    expect(usableNight(15 * 60)).toBe(false);
  });

  it('fills the mission steps from the count and finishes at the target', () => {
    const mission = missionFor({ dayType: 'full', age: 30, gentle: false, proteinTargetG: 112, wakeMinutes: 420, sleepIdeal: 8 });
    const steps = (stepsToday: number | null, stepsDone = false) =>
      missionProgress({ mission, stepsDone, moveMinutesToday: 0, proteinToday: 0, stepsToday }).find((i) => i.key === 'steps');
    expect(steps(null)).toEqual({ key: 'steps', done: false, progress: 0 });
    expect(steps(2500)).toEqual({ key: 'steps', done: false, progress: 0.25 });
    expect(steps(10_000)).toEqual({ key: 'steps', done: true, progress: 1 });
    expect(steps(14_000)).toEqual({ key: 'steps', done: true, progress: 1 });
    // Tapped done by hand still counts (a walk without the phone).
    expect(steps(1200, true)).toEqual({ key: 'steps', done: true, progress: 1 });
  });
});
