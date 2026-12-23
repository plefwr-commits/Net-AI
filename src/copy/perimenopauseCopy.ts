// Better help 2: hot flashes, night sweats, achy joints and a foggy head, noted
// day by day, and what goes with them. Plain data and small functions, no imports.
// Every function takes plain numbers or strings (the copy guard calls them that way).
//
// What sets off a hot flash is different for everyone, so nothing here says what
// causes one or what to stop eating. It says what went together, says when it
// didn't, and points to a doctor, who has treatments that help.

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const perimenopauseCopy = {
  // ---------- the daily check-in and today's card
  signs: { flashes: 'Hot flashes', sweats: 'Night sweats', achy: 'Achy joints', foggy: 'Foggy head' },
  howMany: 'How many so far today?',
  fewer: 'One less',
  more: 'One more',
  hadTitle: 'Any of these since last night?',
  hadSpotted: 'Marked from the meals you logged. Tap to change it.',
  triggers: { caffeine: 'Caffeine', alcohol: 'Alcohol', spicy: 'Spicy food' },
  hadNone: 'None of these',

  todayCount: (n: number) => (n === 0 ? 'No hot flashes noted today' : `${n} hot ${plural(n, 'flash', 'flashes')} today`),
  weekHot: (n: number) => `Hot flashes or night sweats on ${n} of the last 7 days.`,
  add: 'I had a hot flash',
  undo: 'Take one back',
  /** Said after a tap, in turn. */
  kind: [
    'Noted. Most pass in a few minutes.',
    'Noted. A cool drink or one less layer can feel good right now.',
    'Noted. It is not your fault, and it will pass.',
  ],
  breathe: 'Breathe while it passes',
  openPage: 'Open your perimenopause page',

  // ---------- the page
  signsTitle: 'Anything else today?',
  daysTitle: 'Your last 14 days',
  daysEmpty: 'Each day you check in shows up here, with your hot flashes, night sweats and sleep.',
  rows: { flashes: 'Hot flashes', sweats: 'Night sweats', sleep: 'Sleep' },
  sleepKey: 'A bigger dot is a better night.',
  tapDay: 'Tap a day to see it.',
  dayNone: 'Nothing noted',
  dayFlashes: (n: number) => (n === 0 ? 'No hot flashes' : `${n} hot ${plural(n, 'flash', 'flashes')}`),
  daySweats: 'night sweats',
  daySleep: (word: string) => `sleep: ${word}`,
  dayHad: (list: string) => `Had: ${list}`,
  weekNow: (now: string) => `Hot flashes this week: ${now} a day on average.`,
  weekBoth: (now: string, before: string) => `Hot flashes this week: ${now} a day on average. The week before: ${before}.`,

  linksTitle: 'What goes with them',
  learning: (n: number, of: number) => `${n} of ${of} days`,
  learningLine: 'After 14 days of check-ins, we compare your days with and without caffeine, alcohol and spicy food.',
  quiet: 'No hot flashes or night sweats in these days, so there is nothing to compare.',
  verdicts: {
    goes: {
      caffeine: 'You have more on days with caffeine.',
      alcohol: 'You have more on days with alcohol.',
      spicy: 'You have more on days with spicy food.',
    },
    none: {
      caffeine: 'No clear link so far. Your coffee looks fine here.',
      alcohol: 'No clear link so far.',
      spicy: 'No clear link so far. Enjoy your hot sauce.',
    },
    unclear: 'Nothing clear yet. More days will help.',
    most: 'You have it most days, so there is little to compare.',
    few: 'You rarely have it, so there is little to compare.',
  },
  withIt: 'With it',
  without: 'Without',
  aDay: (n: string) => `${n} a day`,
  chance: 'A night sweat counts as one here. This is what went together in your last 5 weeks, not what caused it. Some of it can be chance.',

  oftenTitle: 'You do not have to just put up with it',
  oftenLine: (n: number) => `Hot flashes or night sweats came on ${n} of the last 7 days. If they wear you down, tell your doctor. There are treatments that help, with hormones and without.`,

  periodsTitle: 'Your periods',
  periodLast: (date: string, days: number) => `Your last one started ${date}, ${days} ${plural(days, 'day', 'days')} ago.`,
  periodToday: 'One started today.',
  periodChanging: 'In these years they can come early or late, or stop for a while. Twelve months in a row without one means menopause.',
  periodYear: 'If you have had none since, that is 12 months or more, which usually means menopause. Any bleeding from here on is a reason to call your doctor.',
  periodUnknown: 'Note the day one starts, and this page keeps count for you. Twelve months in a row without one means menopause.',
  /** On the cycle card and page, once her last date is too old to say where she is in a cycle. */
  periodSince: (days: number) => `${days} days since your last period`,
  /** On the cycle card and page, after a year or more without one. */
  bledAfterYear: 'You had a year or more without a period, and now some bleeding. Call your doctor and tell them, even if it was light.',
  /** A period that is late, for someone who chose this help. */
  late: 'In these years periods often come early or late. If yours come closer than 21 days apart, or get much heavier, tell your doctor.',

  /** On the cycle page, where a late or missing period is no surprise. */
  periodDoctor: [
    'Very heavy bleeding, bleeding between periods, or periods that come closer than 21 days apart.',
    'Any bleeding after 12 months without a period.',
  ],

  /** For someone who opened the page and doesn't have it on their Health tab yet. */
  offerTitle: 'Find out what goes with yours',
  offerLine: 'Note a hot flash with one tap. After two weeks, this page compares your days with and without caffeine, alcohol and spicy food.',
};
