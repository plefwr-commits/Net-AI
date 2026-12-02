import { burnFromMet, distanceIn, minutesIn, parseWorkoutParts, parseWorkoutText, usableMinutes } from '@core/workoutText.ts';

describe('a Power Up in your own words', () => {
  it('finds the time, however it is written', () => {
    expect(minutesIn('45 min')).toBe(45);
    expect(minutesIn('1 hour 5 min')).toBe(65);
    expect(minutesIn('1h15 crossfit')).toBe(75);
    expect(minutesIn('1.5 hrs')).toBe(90);
    expect(minutesIn('an hour of tennis')).toBe(60);
    expect(minutesIn('swam for half an hour')).toBe(30);
    expect(minutesIn('an hour and a half')).toBe(90);
    expect(minutesIn('ran 5k')).toBeNull();
  });

  it('finds the distance in km or miles', () => {
    expect(distanceIn('ran 5k')).toBe(5);
    expect(distanceIn('10 km')).toBe(10);
    expect(distanceIn('3 miles')).toBe(4.83);
    expect(distanceIn('half marathon')).toBe(21.1);
    expect(distanceIn('leg day')).toBeNull();
  });

  it('uses the real pace for runs, walks and rides', () => {
    expect(parseWorkoutText('Ran 5k in 28 min')).toMatchObject({ label: 'Running', activity: 'run', minutes: 28, speedKmh: 10.7, met: 10.4, known: true });
    expect(parseWorkoutText('walked 3 miles in 1 hour')).toMatchObject({ label: 'Walking', speedKmh: 4.8, met: 3.5 });
    expect(parseWorkoutText('rode 20 miles in 1 hour 5 min')).toMatchObject({ label: 'Cycling', speedKmh: 29.7, intensity: 'hard' });
  });

  it('reads the activity and the effort words', () => {
    expect(parseWorkoutText('45 min heavy leg day')).toMatchObject({ activity: 'strength', label: 'Weight training', met: 6, minutes: 45 });
    expect(parseWorkoutText('easy 45 min leg day').met).toBe(3.5);
    expect(parseWorkoutText('an hour of pickup basketball')).toMatchObject({ label: 'Basketball', met: 6.5, minutes: 60 });
    expect(parseWorkoutText('hot yoga 60 min')).toMatchObject({ label: 'Power yoga', met: 4 });
    expect(parseWorkoutText('swam laps for half an hour')).toMatchObject({ label: 'Swimming', minutes: 30 });
    expect(parseWorkoutText('brisk walk 40 min').met).toBe(4.3);
    expect(parseWorkoutText('jump rope 15 min')).toMatchObject({ label: 'Jump rope', met: 11.8, intensity: 'hard' });
  });

  it('falls back to a general workout from effort words', () => {
    expect(parseWorkoutText('did some stuff for 20 min, pretty hard')).toMatchObject({ activity: 'other', label: 'Workout', met: 6.5, known: false, minutes: 20 });
    expect(parseWorkoutText('moved around a bit').met).toBe(4.5);
  });

  it('burns (MET - 1) x kg x hours, net of rest, with the usual range', () => {
    // 5k in 28 min at 70 kg: (10.4 - 1) x 70 x 28/60 = 307.
    expect(burnFromMet(10.4, 70, 28)).toEqual({ low: 250, high: 370, logged: 310 });
    expect(usableMinutes(4)).toBeNull();
    expect(usableMinutes(301)).toBeNull();
    expect(usableMinutes(45.4)).toBe(45);
  });
});

describe('more than one activity in one description (Stage 14)', () => {
  const read = (text: string) => parseWorkoutParts(text).map((p) => [p.label, p.minutes, p.met]);

  it('splits pieces that each name an activity and a time', () => {
    expect(read('swam laps for half an hour and then 20 min of stretching')).toEqual([
      ['Swimming', 30, 7.0],
      ['Stretching', 20, 2.3],
    ]);
    expect(read('45 min run, 30 min weights')).toEqual([
      ['Running', 45, 9.8],
      ['Weight training', 30, 5.0],
    ]);
    expect(read('an hour of tennis + 15 min stretching')).toEqual([
      ['Tennis', 60, expect.any(Number)],
      ['Stretching', 15, 2.3],
    ]);
  });

  it('keeps the words of each piece, for its note', () => {
    expect(parseWorkoutParts('Ran 5k in 28 min then stretched 10 min').map((p) => p.text)).toEqual(['Ran 5k in 28 min', 'stretched 10 min']);
  });

  it('stays one Power Up when a piece has no activity or no time of its own', () => {
    expect(read('an hour and a half of basketball')).toEqual([['Basketball', 90, expect.any(Number)]]);
    expect(read('1 hour and 15 min of swimming')).toEqual([['Swimming', 75, 7.0]]);
    expect(read('ran 5k and did 30 min of weights')).toHaveLength(1);
    expect(read('45 min heavy leg day')).toHaveLength(1);
  });
});
