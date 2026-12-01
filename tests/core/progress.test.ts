import { emptyDay } from '@core/homeState.ts';
import { buildProgress, GRID_WEEKS } from '@core/progress.ts';
import type { DayTotals } from '@core/types.ts';

const TODAY = '2026-12-02'; // a Wednesday
const day = (date: string, over: Partial<DayTotals> = {}): DayTotals => ({ ...emptyDay(date), mealCount: 3, calories: 1500, proteinG: 90, rewardProteinG: 90, ...over });

describe('progress', () => {
  it('covers the last 7 app days ending today, with zeros for days with nothing logged', () => {
    const p = buildProgress({ days: [day('2026-12-01', { proteinG: 120 })], today: TODAY, proteinTargetG: 112 });
    expect(p.days.map((d) => d.date)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(p.days.map((d) => d.weekday)).toEqual([4, 5, 6, 7, 1, 2, 3]);
    expect(p.days[5]).toMatchObject({ proteinG: 120, meals: 3, hit: true });
    expect(p.days[6]).toMatchObject({ proteinG: 0, meals: 0, hit: false });
  });

  it("counts days logged, protein days (the recap's rule), meals and swaps, only inside the 7 days", () => {
    const p = buildProgress({
      days: [
        day('2026-11-20', { proteinG: 200, swapsMade: 5 }), // outside
        day('2026-11-27', { proteinG: 112, swapsMade: 1 }),
        day('2026-11-29', { proteinG: 80, mealCount: 2 }),
        day('2026-12-02', { proteinG: 130, swapsMade: 2 }),
      ],
      today: TODAY,
      proteinTargetG: 112,
    });
    expect(p).toMatchObject({ daysLogged: 3, proteinDaysHit: 2, meals: 8, swaps: 3 });
    expect(p.bestDay).toMatchObject({ date: '2026-12-02', proteinG: 130 });
  });

  it('has no best day until there is protein, and never mentions calories', () => {
    const p = buildProgress({ days: [], today: TODAY, proteinTargetG: 112 });
    expect(p.bestDay).toBeNull();
    expect(JSON.stringify(p)).not.toMatch(/calorie|kcal/i);
  });

  it('fills a 4-week grid ending today: protein hit, logged, or nothing', () => {
    const p = buildProgress({ days: [day('2026-11-05'), day('2026-11-10', { proteinG: 150 }), day('2026-12-02')], today: TODAY, proteinTargetG: 112 });
    expect(p.grid).toHaveLength(GRID_WEEKS * 7);
    expect(p.grid[0].date).toBe('2026-11-05');
    expect(p.grid.at(-1)).toEqual({ date: TODAY, state: 'logged' });
    expect(p.grid.find((c) => c.date === '2026-11-10')?.state).toBe('protein');
    expect(p.grid.filter((c) => c.state === 'none')).toHaveLength(25);
  });
});
