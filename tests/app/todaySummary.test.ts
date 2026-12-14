// Stage 52: today as Siri says it and the Apple Watch shows it.

import { appDayRange } from '@core/days.ts';
import type { Usual } from '@core/usuals.ts';

import { siriCopy } from '@/copy/siriCopy.ts';
import { widgetCopy } from '@/copy/widgetCopy.ts';
import { APPLIED_KEEP, SIRI_USUALS, todaySummary, type SummaryInput } from '@/siri/todaySummary.ts';
import type { WidgetDay } from '@/widget/widgetFaces.ts';

const TZ = 'America/Chicago';
const TODAY = '2026-12-10';
// 12:00pm in Chicago.
const NOW = Date.UTC(2026, 11, 10, 18, 0);

function usual(name: string, proteinG: number, over: Partial<Usual> = {}): Usual {
  return {
    key: `${name.toLowerCase()}|1 bowl`,
    foodName: name,
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 400,
    proteinGPerServing: proteinG,
    isEstimate: true,
    count: 3,
    lastLoggedAt: '2026-12-09T18:00:00.000Z',
    ...over,
  };
}

function day(over: Partial<WidgetDay> = {}): WidgetDay {
  return {
    nowMs: NOW,
    timeZone: TZ,
    proteinG: 62,
    targetG: 112,
    loggedDates: ['2026-12-07', '2026-12-08', '2026-12-09', TODAY],
    nextAt: () => ({ name: 'Greek yogurt crunch', proteinG: 26 }),
    ...over,
  };
}

function input(over: Partial<SummaryInput> = {}): SummaryInput {
  return {
    day: day(),
    numbersOff: false,
    mealsToday: [{ foodName: 'Spinach omelet' }, { foodName: 'Chicken rice bowl', plants: ['rice', 'broccoli', 'carrot'] }],
    water: { glasses: 3, target: 8 },
    usuals: [usual('Greek yogurt bowl', 26), usual('Chicken burrito bowl', 42.4)],
    applied: [],
    ...over,
  };
}

describe('today summary', () => {
  it('says the day out loud with the streak, and the next stop', () => {
    const s = todaySummary(input());
    expect(s.say.today).toBe("You're at 62 grams of protein. 50 more and you hit 112. 4 day streak and counting.");
    expect(s.say.next).toBe('Next up: Greek yogurt crunch, about 26 grams of protein.');
    expect(s.ring).toEqual({ fill: 62 / 112, big: '62g', of: 'of 112g', hit: false });
    expect(s.line).toBe(widgetCopy.next('Greek yogurt crunch', 26));
    expect(s).toMatchObject({ date: TODAY, proteinG: 62, targetG: 112, meals: 2, streak: 4, lit: true, streakWords: '4 day streak' });
    expect(s.until).toBe(appDayRange(TODAY, TZ).end.getTime());
  });

  it('counts plants once each across the day', () => {
    const s = todaySummary(input());
    // Spinach from the omelet's name, then rice, broccoli and carrot.
    expect(s.plants).toBe(4);
  });

  it('celebrates a hit target and stops suggesting more food', () => {
    const s = todaySummary(input({ day: day({ proteinG: 118 }) }));
    expect(s.say.today).toBe('118 grams of protein today. Target hit, strong day. 4 day streak and counting.');
    expect(s.say.next).toBe(siriCopy.say.nextHit);
    expect(s.next).toBeNull();
    expect(s.ring).toMatchObject({ fill: 1, hit: true });
    expect(widgetCopy.hitLines).toContain(s.line);
  });

  it('starts an empty day with the first bite, and keeps the streak waiting', () => {
    const s = todaySummary(input({ day: day({ proteinG: 0, loggedDates: ['2026-12-08', '2026-12-09'] }), mealsToday: [] }));
    expect(s.say.today).toBe("Nothing logged yet today. Your first bite starts the ring. Your 2 day streak is ready for today's first log.");
    expect(s.lit).toBe(false);
    expect(s.meals).toBe(0);
    expect(s.plants).toBe(0);
  });

  it('never says grams with numbers off', () => {
    const s = todaySummary(input({ numbersOff: true }));
    expect(s.say.today).toBe('2 meals and 4 plants so far today. 4 day streak and counting.');
    expect(s.say.next).toBe('Next up: Greek yogurt crunch.');
    expect(s.ring).toEqual({ fill: 2 / 3, big: '2', of: 'meals', hit: false });
    expect(s.line).toBe('Next up: Greek yogurt crunch.');
    expect(s.proteinG).toBe(0);
    expect(s.targetG).toBe(0);
    expect(s.next).toEqual({ name: 'Greek yogurt crunch', proteinG: 0 });
    expect(s.usuals.map((u) => u.subtitle)).toEqual(['1 bowl', '1 bowl']);
    expect(s.usuals.every((u) => u.proteinG === 0)).toBe(true);
    expect(s.words.freshBig).toBe('0');
    expect(s.say.fresh).toBe(siriCopy.say.freshCalm);
    const everything = JSON.stringify(s);
    expect(everything).not.toMatch(/\d+ ?g\b|grams/);
  });

  it('with numbers off and a hit target still talks in meals', () => {
    const s = todaySummary(input({ numbersOff: true, day: day({ proteinG: 130 }) }));
    expect(s.say.today).toBe('2 meals and 4 plants so far today. 4 day streak and counting.');
    expect(s.ring.hit).toBe(false);
    expect(s.say.next).toBe('Next up: Greek yogurt crunch.');
    expect(JSON.stringify(s)).not.toMatch(/grams|\d+ ?g\b|[Tt]arget hit/);
  });

  it('lists usuals with protein for Siri and the watch', () => {
    const many = Array.from({ length: 12 }, (_, i) => usual(`Dish ${i}`, 20 + i));
    const s = todaySummary(input({ usuals: many }));
    expect(s.usuals).toHaveLength(SIRI_USUALS);
    expect(todaySummary(input()).usuals).toEqual([
      { id: 'greek yogurt bowl|1 bowl', title: 'Greek yogurt bowl', subtitle: '1 bowl, +26g protein', proteinG: 26 },
      { id: 'chicken burrito bowl|1 bowl', title: 'Chicken burrito bowl', subtitle: '1 bowl, +42g protein', proteinG: 42 },
    ]);
  });

  it('has a line for every glass of water, and marks the last one', () => {
    const s = todaySummary(input());
    expect(s.water).toMatchObject({ glasses: 3, target: 8, words: '3 of 8 glasses' });
    expect(s.water.steps[4]).toBe('4 of 8 glasses');
    expect(s.water.steps).toHaveLength(17);
    expect(s.say.water[0]).toBe('Glass 1 of 8. Nice and steady.');
    expect(s.say.water[7]).toBe('Glass 8 of 8. Water done for today!');
    expect(s.say.water[8]).toBe('Glass 9. Extra credit.');
    expect(s.say.water).toHaveLength(16);
  });

  it('gets the 2am face ready: an empty ring and the streak carried over', () => {
    const s = todaySummary(input());
    expect(s.words).toMatchObject({ freshBig: '0g', freshOf: 'of 112g', freshLine: widgetCopy.fresh, freshStreak: '4 day streak' });
    expect(s.say.fresh).toBe(siriCopy.say.fresh);
  });

  it('keeps only the newest handled requests', () => {
    const ids = Array.from({ length: 40 }, (_, i) => `id-${i}`);
    const s = todaySummary(input({ applied: ids }));
    expect(s.applied).toHaveLength(APPLIED_KEEP);
    expect(s.applied.at(-1)).toBe('id-39');
  });

  it('with no next stop points to Plan my day', () => {
    const s = todaySummary(input({ day: day({ nextAt: () => null }) }));
    expect(s.say.next).toBe(siriCopy.say.nextNone);
    expect(s.line).toBe(widgetCopy.toGo(50));
  });
});
