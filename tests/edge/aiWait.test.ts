import { MAX_ATTEMPTS } from '../../supabase/functions/_shared/claude.ts';
import { AI_CALL_LIMITS } from '../../supabase/functions/_shared/prompts.ts';
import { AI_WAIT_MS } from '../../src/lib/aiWait.ts';

// The phone must outwait the server's own tries, or an answer that was paid for
// arrives to nobody. And no request may wait without a limit.

const CALL: Record<keyof typeof AI_WAIT_MS, keyof typeof AI_CALL_LIMITS> = {
  'scan-photo': 'photo_scan',
  'what-fits': 'what_fits',
  swap: 'swap',
  'swap-recipe': 'swap_recipe',
  'meal-ideas': 'meal_ideas',
  'workout-ideas': 'workout_ideas',
  'coach-chat': 'coach_chat',
  'voice-log': 'voice_log',
  'eating-out': 'eating_out',
  'menu-scan': 'menu_scan',
  'recipe-link': 'recipe_link',
};

describe('how long the phone waits for AI', () => {
  it('is past the server’s own tries, and under a minute', () => {
    for (const [fn, call] of Object.entries(CALL) as [keyof typeof AI_WAIT_MS, keyof typeof AI_CALL_LIMITS][]) {
      const limits: { timeoutMs: number; budgetMs?: number } = AI_CALL_LIMITS[call];
      expect(AI_WAIT_MS[fn]).toBeGreaterThan(limits.budgetMs ?? limits.timeoutMs * MAX_ATTEMPTS);
      expect(AI_WAIT_MS[fn]).toBeLessThan(60_000);
    }
  });

  it('covers every AI call the server makes', () => {
    expect(Object.values(CALL).sort()).toEqual(Object.keys(AI_CALL_LIMITS).sort());
  });
});
