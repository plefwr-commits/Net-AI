// Stage 37: the faces the widget gets for the rest of the day.

import { appDayRange, localTimeToInstant } from '@core/days.ts';

import { widgetCopy } from '@/copy/widgetCopy.ts';
import { type WidgetDay, widgetFaces } from '@/widget/widgetFaces.ts';

const TZ = 'America/Chicago';
const TODAY = '2026-12-08';
// 9:00am in Chicago.
const NOW = Date.UTC(2026, 11, 8, 15, 0);

const STOPS: [number, string, number][] = [
  [630, 'Chicken burrito bowl', 42],
  [870, 'Greek yogurt crunch', 24],
  [1020, 'Salmon rice bowl', 38],
  [1290, 'Cottage cheese bowl', 26],
];

function day(over: Partial<WidgetDay> = {}): WidgetDay {
  return {
    nowMs: NOW,
    timeZone: TZ,
    proteinG: 40,
    targetG: 120,
    loggedDates: ['2026-12-06', '2026-12-07', TODAY],
    // Breakfast's stop until 10:30am, then each window's own.
    nextAt: (minutes) => {
      const stop = [...STOPS].reverse().find(([start]) => minutes >= start);
      return stop ? { name: stop[1], proteinG: stop[2] } : { name: 'Egg and cheese bagel', proteinG: 30 };
    },
    ...over,
  };
}

describe('widget faces', () => {
  it('shows the ring now, the next stop at each meal window still to come, and a fresh ring at 2am', () => {
    const faces = widgetFaces(day());
    expect(faces.map((f) => f.line)).toEqual([
      'Next +30g: Egg and cheese bagel',
      'Next +42g: Chicken burrito bowl',
      'Next +24g: Greek yogurt crunch',
      'Next +38g: Salmon rice bowl',
      'Next +26g: Cottage cheese bowl',
      widgetCopy.fresh,
    ]);
    expect(faces.map((f) => f.from)).toEqual([
      0,
      localTimeToInstant(TODAY, 630, TZ).getTime(),
      localTimeToInstant(TODAY, 870, TZ).getTime(),
      localTimeToInstant(TODAY, 1020, TZ).getTime(),
      localTimeToInstant(TODAY, 1290, TZ).getTime(),
      appDayRange(TODAY, TZ).end.getTime(),
    ]);
    expect(faces[0]).toMatchObject({ fill: 40 / 120, big: '40g', of: 'of 120g', percent: '33%', inline: '40g of 120g protein', hit: false });
    expect(faces[0]).toMatchObject({ streak: '3', streakWords: '3 day streak', lit: true });
  });

  it('starts the new day empty, with the streak kept and the flame waiting to be lit', () => {
    const fresh = widgetFaces(day()).at(-1);
    expect(fresh).toMatchObject({ fill: 0, big: '0g', of: 'of 120g', percent: '0%', hit: false, streak: '3', lit: false, line: widgetCopy.fresh });
  });

  it('skips windows that have passed and drops a face that would look the same', () => {
    const evening = Date.UTC(2026, 11, 9, 0, 0); // 6pm
    const faces = widgetFaces(day({ nowMs: evening, nextAt: () => ({ name: 'Salmon rice bowl', proteinG: 38 }) }));
    expect(faces.map((f) => f.line)).toEqual(['Next +38g: Salmon rice bowl', widgetCopy.fresh]);
  });

  it('celebrates a hit target all day (a full ring, never more)', () => {
    const faces = widgetFaces(day({ proteinG: 135, targetG: 120 }));
    expect(faces).toHaveLength(2);
    expect(faces[0]).toMatchObject({ fill: 1, big: '135g', percent: '113%', hit: true, inline: widgetCopy.inlineHit(135) });
    expect(widgetCopy.hitLines).toContain(faces[0].line);
  });

  it('says how many grams to go once the path is done, and invites the first bite at zero', () => {
    expect(widgetFaces(day({ nextAt: () => null }))[0].line).toBe(widgetCopy.toGo(80));
    expect(widgetFaces(day({ proteinG: 0, nextAt: () => null, loggedDates: [] }))[0]).toMatchObject({
      line: widgetCopy.start,
      streak: '0',
      streakWords: widgetCopy.noStreak,
      lit: false,
    });
  });

  it('keeps a streak alive but unlit before the first log, and lets it go at 2am if the day stays empty', () => {
    const faces = widgetFaces(day({ proteinG: 0, loggedDates: ['2026-12-07'] }));
    expect(faces[0]).toMatchObject({ streak: '1', lit: false });
    expect(faces.at(-1)).toMatchObject({ streak: '0', streakWords: widgetCopy.noStreak });
  });

  it('never shows calories or weight', () => {
    const words = widgetFaces(day()).flatMap((f) => [f.big, f.of, f.line, f.inline, f.percent, f.streakWords]);
    expect(words.filter((w) => /\b(k?cal|calories?|lbs?|kg|weight)\b/i.test(w))).toEqual([]);
  });
});
