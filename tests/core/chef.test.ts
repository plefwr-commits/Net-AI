import { chefRank, formatTimer, stepTimerSeconds } from '@core/chef.ts';
import { CRAVINGS } from '@core/flips.ts';
import { RECIPES } from '@core/recipes.ts';

describe('Chef mode timers', () => {
  it('reads the time a step asks for, starting a range at its low end', () => {
    expect(stepTimerSeconds('Bake at 425°F (220°C) for 8 minutes.')).toBe(480);
    expect(stepTimerSeconds('Bake 8 to 10 minutes, until bubbling, and slice.')).toBe(480);
    expect(stepTimerSeconds('Air-fry at 400°F (200°C) for 18 minutes, shaking halfway.')).toBe(1080);
    expect(stepTimerSeconds('Microwave 60 to 75 seconds, until just set.')).toBe(60);
    expect(stepTimerSeconds('Cook pancakes in a hot pan, about 2 minutes a side.')).toBe(120);
    expect(stepTimerSeconds('Freeze 2 hours and snap into pieces.')).toBe(7200);
    expect(stepTimerSeconds('Sear 3 minutes a side, then rest 5 minutes.')).toBe(180);
  });

  it('asks for no timer when a step has none, or none worth timing', () => {
    expect(stepTimerSeconds('Spoon the yogurt into a bowl.')).toBeNull();
    expect(stepTimerSeconds('Stir the oats, protein and milk in a jar and chill overnight.')).toBeNull();
    expect(stepTimerSeconds('Pulse in the cookie for 2 seconds.')).toBeNull();
    expect(stepTimerSeconds('Marinate for 12 hours.')).toBeNull();
  });

  it('formats a countdown', () => {
    expect(formatTimer(480)).toBe('8:00');
    expect(formatTimer(65)).toBe('1:05');
    expect(formatTimer(0)).toBe('0:00');
    expect(formatTimer(3900)).toBe('1:05:00');
  });

  it('finds timers in the built-in recipes', () => {
    const steps = [...RECIPES.flatMap((r) => r.steps), ...CRAVINGS.flatMap((c) => c.flips.flatMap((f) => f.recipe.steps))];
    const timed = steps.filter((s) => stepTimerSeconds(s) !== null);
    expect(timed.length).toBeGreaterThan(20);
    expect(timed.every((s) => (stepTimerSeconds(s) ?? 0) >= 10)).toBe(true);
  });
});

describe('chef rank', () => {
  it('grows with dishes cooked', () => {
    expect(chefRank(0)).toEqual({ key: 'rookie', next: { key: 'home_cook', dishesToGo: 3, from: 3 }, progress: 0 });
    expect(chefRank(2).next?.dishesToGo).toBe(1);
    expect(chefRank(3).key).toBe('home_cook');
    expect(chefRank(10).key).toBe('line_cook');
    expect(chefRank(24).key).toBe('line_cook');
    expect(chefRank(25).key).toBe('sous_chef');
    expect(chefRank(60)).toEqual({ key: 'head_chef', next: null, progress: 1 });
  });
});
