// "What should I eat?": one place for now, tonight, the week and eating out.
// Plain data and small functions, no imports. Every function takes plain
// numbers or strings (the copy guard calls them that way). Tonight's own words
// are in dinnerCopy.ts.

export const eatCopy = {
  title: 'What should I eat?',
  tabs: { now: 'Now', tonight: 'Tonight', week: 'This week', out: 'Eating out' },

  /** What the dish is for, when it isn't breakfast, lunch or dinner. */
  bites: {
    morning: 'For this morning',
    afternoon: 'For this afternoon',
    before: 'A bite before dinner',
    evening: 'For this evening',
    late: 'For a late bite',
  },
  start: "A good start on today's protein.",
  lands: (grams: number) => `Gets you to ${grams}g of protein today.`,
  landsDone: "Gets you all of today's protein.",
  speedLabel: 'What kind of dish',
  make: 'Make this',

  libraryLine: 'Every recipe we have, for any meal',
  ideasLine: 'Five new ideas to swipe through',
  bookLine: 'Everything you saved or cooked',
};
