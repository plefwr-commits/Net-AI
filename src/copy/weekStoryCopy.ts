// What Progress opens with: one sentence about the last seven days, and one
// next step. Plain data and small functions, no imports. Every function takes
// plain numbers or strings (the copy guard calls them that way).
//
// The sentence only says things that happened. It never says what a week lacked,
// and it never praises a day for being light.

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);
/** "5 of the last 7 days", or the whole week when it was all of them. */
const ofWeek = (n: number, all: string) => (n >= 7 ? all : `on ${n} of the last 7 days`);

export const weekStoryCopy = {
  kicker: 'How your week went',

  // ---------- the sentence
  /** A feeling that went up. */
  better: {
    sleep: 'You slept better than the week before.',
    energy: 'You had more energy than the week before.',
    mood: 'You were in a better mood than the week before.',
    calm: 'You felt calmer than the week before.',
    gut: 'Your stomach felt better than the week before.',
  },
  /** Under it: the average of the check-ins, out of 5. */
  upFrom: (now: string, before: string) => `${now} out of 5 on your check-ins, up from ${before}.`,
  /** A feeling that was good on most days. */
  good: {
    sleep: (n: number) => (n >= 7 ? 'You slept well every night this week.' : `You slept well on ${n} of the last 7 nights.`),
    energy: (n: number) => `You had good energy ${ofWeek(n, 'all week')}.`,
    mood: (n: number) => `You felt good ${ofWeek(n, 'all week')}.`,
    calm: (n: number) => `You felt calm ${ofWeek(n, 'all week')}.`,
    gut: (n: number) => `Your stomach felt good ${ofWeek(n, 'all week')}.`,
  },
  heavy: (n: number) => `It was a heavy week, and you still took care of yourself ${n >= 7 ? 'every day' : `on ${days(n)}`}.`,
  heavyPlain: 'It was a heavy week, and you got through it.',
  protein: (n: number) => `You hit your protein ${ofWeek(n, 'every day this week')}.`,
  moved: (n: number) => `You moved ${ofWeek(n, 'every day this week')}.`,
  kind: (n: number) => `You took a minute for yourself ${ofWeek(n, 'every day this week')}.`,
  logged: (n: number) => `You showed up ${ofWeek(n, 'every day this week')}.`,
  /** Only a day or two (or three): each one still counts. */
  loggedFew: (n: number) => (n === 1 ? 'You logged one day, and it counts.' : `You logged ${days(n)}, and each one counts.`),
  every: 'You logged every day since you started.',
  first: 'Your story has its first day.',
  back: 'You took a break, and you came back.',
  quiet: 'It was a quiet week, and that is okay.',
  /** Under the sentence, only when it's more. */
  more: (n: number) => `${n} more ${n === 1 ? 'day' : 'days'} than the week before.`,
  /** Under a break or a quiet week. */
  stillHere: 'Everything you logged is still here.',
  /** The days under the sentence, for a screen reader. */
  strip: (list: string) => `The days: ${list}`,

  // ---------- one next step
  stepKicker: 'One next step',
  steps: {
    eat: { title: 'Have something good to eat next.', button: 'What should I eat?' },
    why: { title: 'See what may be behind it, and one small thing that can help.', button: 'Why do I feel like this?' },
    tick: { title: 'Keep going with your 7 days.', button: 'See my 7 days' },
    change: { title: 'Try one small change for 7 days, and see if it helps.', button: 'Pick a small change' },
    rest: { title: 'Take one quiet minute for yourself.', button: 'Open Time for you' },
    protein: { title: 'Put protein first at your next meal.', button: 'What should I eat?' },
    spread: { title: 'Aim for 25g+ protein in your next meal.', button: 'What should I eat?' },
    moving: { title: 'Fit in a 20-minute Power Up.', button: 'Log a Power Up' },
    log: { title: 'Log your next meal.', button: 'Log a meal' },
    story: { title: 'Nothing more to do today. See your week as a story.', button: 'Open Week Wrapped' },
  },
  /** Over "Try one small change", when a feeling was low all week. */
  hard: {
    sleep: 'Sleep was the hard part this week.',
    energy: 'Energy was the hard part this week.',
    mood: 'Your mood had a hard week.',
    calm: 'Stress was the hard part this week.',
    gut: 'Your stomach had a hard week.',
  },
  /** For iron, calcium or fiber. */
  foodsButton: 'See more foods',
  addFood: (food: string, name: string) => `Add ${food} to your day, for ${name}.`,
  addAny: (name: string) => `Add something with ${name} to your day.`,

  // ---------- the numbers under it
  also: 'Also this week',
  /** While no streak is going: the best one, and how easily the next one starts. */
  bestStreak: (n: number) => `Best streak: ${days(n)}`,
  newStreak: 'One meal restarts it.',
  /** While this one is the best one, "Best: 4 days" would only say it twice. */
  longestStreak: 'Your longest so far.',
  youngStreak: 'Any meal you log keeps it going.',
  activeDays: 'Active days',
  kindDays: 'Days for you',
  shareLine: 'A card with the good parts, for friends.',
};
