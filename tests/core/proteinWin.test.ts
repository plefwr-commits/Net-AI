import { proteinWinPending, rewardProtein, rewardProteinTotal, type MealProtein } from '@core/proteinWin.ts';

const TARGET = 120;

/** A tiny day ledger: log, edit and delete meals the way the app does. */
class Day {
  meals = new Map<string, MealProtein>();
  constructor(readonly date: string, readonly celebrated: Set<string>) {}

  log(id: string, proteinG: number) {
    this.meals.set(id, { proteinG, proteinGAtLog: proteinG });
    return this.celebrateIfDue();
  }

  /** Editing a portion changes protein now, never protein at log. Never celebrates. */
  editServings(id: string, factor: number) {
    const meal = this.meals.get(id)!;
    this.meals.set(id, { ...meal, proteinG: meal.proteinGAtLog * factor });
  }

  delete(id: string) {
    this.meals.delete(id);
  }

  reward() {
    return rewardProteinTotal(this.meals.values());
  }

  /** What the app does after a log: celebrate if pending, then mark it seen. */
  private celebrateIfDue(): boolean {
    const due = proteinWinPending({ today: this.date, todayRewardProteinG: this.reward(), targetG: TARGET, celebratedDays: this.celebrated });
    if (due) this.celebrated.add(this.date);
    return due;
  }
}

describe('protein win', () => {
  it('fires the first time the target is hit, then never again that day', () => {
    const celebrated = new Set<string>();
    const day = new Day('2026-11-30', celebrated);
    expect(day.log('a', 60)).toBe(false);
    expect(day.log('b', 70)).toBe(true); // 130 >= 120
    expect(day.log('c', 30)).toBe(false); // already celebrated
    day.delete('b'); // back to 90
    expect(day.log('d', 80)).toBe(false); // over again, still once per day
  });

  it('fires again on a new day', () => {
    const celebrated = new Set<string>(['2026-11-30']);
    const tomorrow = new Day('2026-12-01', celebrated);
    expect(tomorrow.log('a', 125)).toBe(true);
  });

  it('is never earned by editing a portion up', () => {
    const day = new Day('2026-11-30', new Set());
    day.log('a', 100);
    day.editServings('a', 2); // ring shows 200g
    expect(day.reward()).toBe(100);
    expect(proteinWinPending({ today: day.date, todayRewardProteinG: day.reward(), targetG: TARGET, celebratedDays: day.celebrated })).toBe(false);
  });

  it('stops counting a deleted meal or a portion edited down', () => {
    const day = new Day('2026-11-30', new Set());
    day.log('a', 50);
    day.log('b', 50);
    day.editServings('b', 0.5);
    expect(day.reward()).toBe(75);
    day.delete('a');
    expect(day.reward()).toBe(25);
  });

  it('reward protein is the lower of now and at log', () => {
    expect(rewardProtein({ proteinG: 40, proteinGAtLog: 30 })).toBe(30);
    expect(rewardProtein({ proteinG: 20, proteinGAtLog: 30 })).toBe(20);
  });
});
