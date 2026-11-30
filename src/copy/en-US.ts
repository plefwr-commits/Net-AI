// Every string the app shows, in US English. Kept in one file so the copy
// rules can be tested (tests/guards/copy.test.ts):
// - Never "left", "remaining", "budget" or "goal".
// - Never "guilt-free", "cheat" or "bad food".
// - No em dashes and no emoji.
// - Never praise eating less.

import type { MilestoneKey } from '@core/milestones.ts';
import type { CalorieState, ProteinState } from '@core/status.ts';

/** 1420 -> "1,420". Written out so it is identical on every JS engine. */
export function formatNumber(n: number): string {
  const rounded = Math.round(n);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatGrams(g: number): string {
  return `${formatNumber(g)}g`;
}

export const copy = {
  calories: {
    maxLabel: 'Your max',
    targetLabel: 'Your target',
    under: (kcal: number) => `${formatNumber(kcal)} under your max`,
    atMax: 'At your max',
    over: (kcal: number) => `${formatNumber(kcal)} over your max. Tomorrow resets.`,
    toTarget: (kcal: number) => `${formatNumber(kcal)} to your target`,
    targetReached: 'Target reached.',
    kcal: (kcal: number) => `${formatNumber(kcal)} cal`,
  },
  protein: {
    toGo: (grams: number) => `${formatGrams(grams)} to go`,
    hit: 'Protein hit',
    winLine: 'Protein hit. Strong day.',
    gainLead: (grams: number) => `+${formatGrams(grams)} protein`,
  },
  streak: {
    days: (n: number) => (n === 1 ? '1 day' : `${formatNumber(n)} days`),
    freezeUsed: 'Freeze used',
    restart: 'Fresh start. Log one meal to light it again.',
    firstLight: 'Log one meal to light your streak.',
  },
  swaps: {
    counter: (n: number) => (n === 1 ? '1 swap made' : `${formatNumber(n)} swaps made`),
  },
  nudge: {
    today: 'Today ran light. A protein-rich snack would help you recover.',
    yesterday: 'Yesterday ran light. A protein-rich breakfast would help you recover.',
  },
  milestones: {
    first_meal: { title: 'First meal logged', body: 'That is the start. Nice work showing up.' },
    first_protein_hit: { title: 'First protein target hit', body: 'You fueled your body well today.' },
    protein_3_in_week: { title: 'Three protein days this week', body: 'That consistency adds up.' },
    first_swap: { title: 'First swap made', body: 'Same craving, more protein.' },
    swaps_10: { title: '10 swaps made', body: 'You know your cravings and how to feed them well.' },
    meals_50: { title: '50 meals logged', body: 'Fifty times you checked in with yourself.' },
    streak_7: { title: '7-day streak', body: 'A full week of logging.' },
    streak_30: { title: '30-day streak', body: 'A month of showing up for yourself.' },
  } satisfies Record<MilestoneKey, { title: string; body: string }>,
  recap: {
    title: 'Your week',
    proteinDays: 'Protein days hit',
    mealsLogged: 'Meals logged',
    swapsMade: 'Swaps made',
    currentStreak: 'Current streak',
  },
  moments: {
    tapToClose: 'Tap to close',
  },
  reminders: [
    'Time to log? Snap your meal.',
    'What are you eating? Snap it.',
    'Protein check: 2 taps to log.',
  ] as const,
  ai: {
    guestLimit: 'Sign up free to keep scanning.',
    dailyLimit: "You've hit today's AI limit. Search and barcode still work.",
  },
  setup: {
    ageBlocked: "Net AI is built for adults. Talk to a doctor or dietitian about what's right for you.",
    pregnancyQuestion: 'Pregnant or breastfeeding?',
    pregnancyDoctorLine: 'Your needs change right now. Check them with your doctor.',
    pregnancyPickAnother: 'Lose is not available while pregnant or breastfeeding. Pick Maintain or Gain.',
    estimatesLine: 'Net AI gives estimates, not medical advice.',
  },
  log: {
    estimate: 'Estimate. Adjust if needed.',
    stillSaving: 'Still saving',
    saveFailed: 'Not saved yet',
    retry: 'Retry',
  },
  whatFits: {
    atMax: "At your max. If you're still hungry, this fits best.",
    tryAgain: 'Try again',
  },
  swap: {
    logOriginal: 'Just log the original',
    tryAnother: 'Try another craving',
  },
  common: {
    tryAgain: 'Try again',
  },
} as const;

export function calorieLine(state: CalorieState): string {
  switch (state.kind) {
    case 'under':
      return copy.calories.under(state.kcal);
    case 'at_max':
      return copy.calories.atMax;
    case 'over':
      return copy.calories.over(state.kcal);
    case 'to_target':
      return copy.calories.toTarget(state.kcal);
    case 'target_reached':
      return copy.calories.targetReached;
  }
}

export function proteinLine(state: ProteinState): string {
  return state.kind === 'hit' ? copy.protein.hit : copy.protein.toGo(state.grams);
}

export function reminderLine(messageIndex: number): string {
  return copy.reminders[messageIndex % copy.reminders.length];
}

export type Copy = typeof copy;
