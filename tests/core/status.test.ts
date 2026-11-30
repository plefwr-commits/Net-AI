import { calorieState, isAtOrOverMax, orbState, proteinRingFill, proteinState } from '@core/status.ts';
import { calorieLine, proteinLine } from '@/copy/en-US.ts';

describe('Lose / Maintain: a daily max', () => {
  it('reads as "under your max"', () => {
    const state = calorieState('max', 1800, 380);
    expect(state).toEqual({ kind: 'under', kcal: 1420 });
    expect(calorieLine(state)).toBe('1,420 under your max');
  });

  it('over the max: neutral copy, full orb, still mint', () => {
    const state = calorieState('max', 1800, 1920);
    expect(state).toEqual({ kind: 'over', kcal: 120 });
    expect(calorieLine(state)).toBe('120 over your max. Tomorrow resets.');
    expect(orbState(1800, 1920)).toEqual({ fill: 1, tone: 'mint' });
    expect(orbState(1800, 5000).tone).toBe('mint');
  });

  it('exactly at the max', () => {
    expect(calorieLine(calorieState('max', 1800, 1800))).toBe('At your max');
    expect(isAtOrOverMax('max', 1800, 1800)).toBe(true);
    expect(isAtOrOverMax('max', 1800, 1700)).toBe(false);
  });

  it('fills the orb toward the max', () => {
    expect(orbState(2000, 500).fill).toBe(0.25);
    expect(orbState(2000, 0).fill).toBe(0);
  });
});

describe('Gain: a daily target', () => {
  it('reads as "to your target", then "Target reached."', () => {
    expect(calorieLine(calorieState('target', 2500, 1080))).toBe('1,420 to your target');
    expect(calorieLine(calorieState('target', 2500, 2500))).toBe('Target reached.');
    expect(calorieLine(calorieState('target', 2500, 3100))).toBe('Target reached.');
  });

  it('never shows "under" or "over" copy to a Gain user', () => {
    for (let eaten = 0; eaten <= 6000; eaten += 37) {
      const state = calorieState('target', 2500, eaten);
      expect(['to_target', 'target_reached']).toContain(state.kind);
      expect(calorieLine(state)).not.toMatch(/under|over|max/i);
    }
    expect(isAtOrOverMax('target', 2500, 4000)).toBe(false);
  });
});

describe('protein', () => {
  it('leads with what is to go, then "Protein hit"', () => {
    expect(proteinLine(proteinState(120, 82))).toBe('38g to go');
    expect(proteinLine(proteinState(120, 119.6))).toBe('1g to go');
    expect(proteinLine(proteinState(120, 120))).toBe('Protein hit');
    expect(proteinRingFill(120, 60)).toBe(0.5);
    expect(proteinRingFill(120, 300)).toBe(1);
  });
});
