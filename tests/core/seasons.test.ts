import { addDays } from '@core/days.ts';
import {
  daysToGo,
  pastSeasons,
  seasonByNumber,
  seasonOf,
  seasonPoints,
  type SeasonInput,
  tierFor,
  trophyFor,
} from '@core/seasons.ts';

const day = (date: string, over: Partial<{ mealCount: number; proteinG: number; swapsMade: number; firstLogMinutes: number | null }> = {}) => ({
  date,
  mealCount: 3,
  proteinG: 100,
  swapsMade: 0,
  firstLogMinutes: 12 * 60,
  ...over,
});
const input = (over: Partial<SeasonInput> = {}): SeasonInput => ({ days: [], workoutDays: [], meals: [], timeZone: 'America/Chicago', proteinTargetG: 112, ...over });

describe('Seasons (Stage 28)', () => {
  it('runs in four-week seasons from the epoch, themes rotating', () => {
    expect(seasonOf('2026-01-05')).toEqual({ number: 1, start: '2026-01-05', end: '2026-02-01', theme: 'protein' });
    expect(seasonOf('2026-02-01').number).toBe(1);
    expect(seasonOf('2026-02-02')).toEqual({ number: 2, start: '2026-02-02', end: '2026-03-01', theme: 'move' });
    expect(seasonOf('2026-12-04')).toEqual({ number: 12, start: '2026-11-09', end: '2026-12-06', theme: 'streak' });
    expect(seasonOf('2026-12-07')).toEqual({ number: 13, start: '2026-12-07', end: '2027-01-03', theme: 'protein' });
    expect(seasonByNumber(7).theme).toBe('protein');
    expect(daysToGo(seasonOf('2026-12-04'), '2026-12-04')).toBe(2);
    expect(daysToGo(seasonOf('2026-12-06'), '2026-12-06')).toBe(0);
  });

  it('counts everyday XP inside the season only, up to today', () => {
    const s = seasonByNumber(13); // protein, from Dec 7
    const days = [day('2026-12-06'), day('2026-12-07'), day('2026-12-08'), day('2026-12-20')];
    // A day: 20 + 3 meals x 10 + 100g / 5 = 70.
    const p = seasonPoints(s, '2026-12-08', input({ days, workoutDays: [{ date: '2026-12-08', count: 3 }], proteinTargetG: 200 }));
    expect(p).toEqual({ total: 140 + 30, base: 170, bonus: 0, bonusCount: 0 });
  });

  it('adds the theme bonus', () => {
    const at = (n: number) => seasonByNumber(n);
    const d = (i: number, over = {}) => day(addDays('2026-12-07', i), over);
    // Protein: 2 target days.
    expect(seasonPoints(at(13), '2027-01-03', input({ days: [d(0, { proteinG: 120 }), d(1, { proteinG: 112 }), d(2)] })).bonus).toBe(60);
    // Move (season 14): Power Ups, two a day at most.
    expect(seasonPoints(at(14), '2027-01-31', input({ workoutDays: [{ date: '2027-01-04', count: 3 }, { date: '2027-01-05', count: 1 }] })).bonusCount).toBe(3);
    // Chef (season 15): recipe meals, two a day at most.
    const chef = at(15);
    const noonZ = (date: string) => `${date}T18:00:00.000Z`;
    const meals = [noonZ(chef.start), noonZ(chef.start), noonZ(chef.start), noonZ(addDays(chef.start, 1))].map((loggedAt) => ({ source: 'idea' as const, loggedAt }));
    expect(seasonPoints(chef, chef.end, input({ meals: [...meals, { source: 'search', loggedAt: noonZ(chef.start) }] })).bonus).toBe(75);
    // Flip (season 16).
    const flip = at(16);
    expect(seasonPoints(flip, flip.end, input({ days: [day(flip.start, { swapsMade: 2 })] })).bonusCount).toBe(2);
    // Early (season 17): first meal before 9am.
    const early = at(17);
    expect(seasonPoints(early, early.end, input({ days: [day(early.start, { firstLogMinutes: 8 * 60 }), day(addDays(early.start, 1), { firstLogMinutes: 9 * 60 })] })).bonusCount).toBe(1);
    // Streak (season 18): logged days after a logged day, inside the season.
    const streak = at(18);
    const run = [0, 1, 2, 4, 5].map((i) => day(addDays(streak.start, i)));
    expect(seasonPoints(streak, streak.end, input({ days: [day(addDays(streak.start, -1)), ...run] })).bonusCount).toBe(3);
  });

  it('a day with nothing logged earns nothing, however little was eaten', () => {
    const s = seasonByNumber(13);
    expect(seasonPoints(s, s.end, input({ days: [day(s.start, { mealCount: 0, proteinG: 0 })] })).total).toBe(0);
  });

  it('climbs twelve tiers of 150 points, with trophies at 4, 8 and 12', () => {
    expect(tierFor(0)).toEqual({ tier: 0, intoTier: 0, forNext: 150, progress: 0 });
    expect(tierFor(225)).toEqual({ tier: 1, intoTier: 75, forNext: 150, progress: 0.5 });
    expect(tierFor(1800)).toEqual({ tier: 12, intoTier: 0, forNext: 0, progress: 1 });
    expect(tierFor(5000).tier).toBe(12);
    expect([3, 4, 7, 8, 11, 12].map(trophyFor)).toEqual([null, 'bronze', 'bronze', 'silver', 'silver', 'gold']);
  });

  it('remembers past seasons from the first logged day', () => {
    // Season 11 (Oct 12 to Nov 8, Early Bird): 9 days of 70 points and 6 flips (6 x 25), no early meals: 780, tier 5.
    const days = Array.from({ length: 9 }, (_, i) => day(addDays('2026-10-12', i), { swapsMade: i < 6 ? 1 : 0 }));
    const past = pastSeasons('2026-12-04', input({ days }));
    expect(past.map((p) => [p.season.number, p.tier, p.trophy])).toEqual([[11, 5, 'bronze']]);
    expect(pastSeasons('2026-12-04', input())).toEqual([]);
  });
});
